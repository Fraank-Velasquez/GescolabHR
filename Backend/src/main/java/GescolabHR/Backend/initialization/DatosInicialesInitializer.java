package GescolabHR.Backend.initialization;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.model.Asistencia;
import GescolabHR.Backend.model.Cargo;
import GescolabHR.Backend.model.Departamento;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.EstadoSolicitud;
import GescolabHR.Backend.model.MetodoMarcacion;
import GescolabHR.Backend.model.NivelCargo;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudAusencia;
import GescolabHR.Backend.model.SubtipoSolicitud;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.model.TipoSolicitud;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.CargoRepository;
import GescolabHR.Backend.repository.DepartamentoRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.repository.SubtipoSolicitudRepository;
import GescolabHR.Backend.repository.TurnoRepository;

// Siembra los datos visibles en las pantallas solo si la base está vacía
@Component
public class DatosInicialesInitializer implements CommandLineRunner {

	private static final Logger LOGGER = LoggerFactory.getLogger(DatosInicialesInitializer.class);

	private final DepartamentoRepository departamentoRepository;
	private final CargoRepository cargoRepository;
	private final TurnoRepository turnoRepository;
	private final EmpleadoRepository empleadoRepository;
	private final AsistenciaRepository asistenciaRepository;
	private final SolicitudAusenciaRepository solicitudRepository;
	private final SubtipoSolicitudRepository subtipoRepository;
	private final PasswordEncoder passwordEncoder;
	private final GescolabHR.Backend.service.VacacionesServicio vacacionesServicio;
	@Value("${app.datos-demo.enabled:false}")
	private boolean datosDemoHabilitados;
	@Value("${app.usuarios.ti.correo:admin.ti@gescolab.corp}")
	private String correoTi;
	@Value("${app.usuarios.ti.password-inicial:}")
	private String contrasenaInicialTi;
	@Value("${app.usuarios.admin.correo:admin.rrhh@gescolab.corp}")
	private String correoAdminInicial;
	@Value("${app.usuarios.admin.password-inicial:}")
	private String contrasenaInicialAdmin;

	public DatosInicialesInitializer(DepartamentoRepository departamentoRepository,
			CargoRepository cargoRepository,
			TurnoRepository turnoRepository,
			EmpleadoRepository empleadoRepository,
			AsistenciaRepository asistenciaRepository,
			SolicitudAusenciaRepository solicitudRepository,
			SubtipoSolicitudRepository subtipoRepository,
			PasswordEncoder passwordEncoder,
			GescolabHR.Backend.service.VacacionesServicio vacacionesServicio) {
		this.departamentoRepository = departamentoRepository;
		this.cargoRepository = cargoRepository;
		this.turnoRepository = turnoRepository;
		this.empleadoRepository = empleadoRepository;
		this.asistenciaRepository = asistenciaRepository;
		this.solicitudRepository = solicitudRepository;
		this.subtipoRepository = subtipoRepository;
		this.passwordEncoder = passwordEncoder;
		this.vacacionesServicio = vacacionesServicio;
	}

	@Override
	@Transactional
	public void run(String... args) {
		solicitudRepository.deleteByMotivoStartingWith("Descanso vacacional aprobado N° ");

		// turnos previos que no cumplan la jornada de 9 h dentro de 08:00–22:00
		ajustarTurnosExistentes();
		sincronizarDiasDescansoTurnos();

		// Catálogo de subtipos
		sembrarSubtipos();

		habilitarCuentasAnteriores();

		if (empleadoRepository.count() > 0) {
			// Sincroniza el saldo vacacional persistido con el motor al iniciar
			vacacionesServicio.sincronizarSaldosMensuales();
			sembrarUsuarioTi();
			recalcularPlazasOcupadas();
			return;
		}

		if (!datosDemoHabilitados) {
			asegurarCargoInicialTi();
			sembrarUsuarioTi();
			sembrarUsuarioAdminInicial();
			LOGGER.info("Se omitieron los datos de demostración");
			return;
		}

		List<Departamento> departamentos = crearDepartamentos();
		List<Turno> turnos = crearTurnos();
		crearCargos(departamentos);
		List<Empleado> empleados = crearEmpleados(turnos);
		crearAsistenciasEjemplo(empleados);
		crearSolicitudesEjemplo(empleados);
		vacacionesServicio.sincronizarSaldosMensuales();
		sembrarUsuarioTi();
		recalcularPlazasOcupadas();
	}

	// Refleja en cada cargo la cantidad real de colaboradores que ocupa una plaza
	private void recalcularPlazasOcupadas() {
		List<Cargo> cargos = cargoRepository.findAll();
		for (Cargo cargo : cargos) {
			cargo.setPlazasOcupadas((int) empleadoRepository.contarNoInactivosPorCargo(cargo.getId()));
		}
		cargoRepository.saveAll(cargos);
	}

	private void habilitarCuentasAnteriores() {
		List<Empleado> empleados = empleadoRepository.findAll().stream()
				.filter(empleado -> empleado.getUsuarioHabilitado() == null)
				.toList();
		if (empleados.isEmpty()) {
			return;
		}
		empleados.forEach(empleado -> empleado.setUsuarioHabilitado(true));
		empleadoRepository.saveAll(empleados);
	}

	private void sembrarUsuarioTi() {
		// Migra el usuario TI antiguo al correo estándar si aún existe
		empleadoRepository.findByCorreo("ti.gescolab@gescolab.corp").ifPresent(antiguo -> {
			if (!empleadoRepository.existsByCorreo(correoTi)) {
				antiguo.setContrasena(passwordEncoder.encode(obtenerContrasenaInicialTi()));
				antiguo.setDebeCambiarContrasena(true);
				antiguo.setCorreo(correoTi);
				empleadoRepository.save(antiguo);
			}
		});
		if (empleadoRepository.existsByCorreo(correoTi)) {
			return;
		}
		List<Cargo> cargos = cargoRepository.findAll();
		if (cargos.isEmpty()) {
			LOGGER.warn("No se creó el usuario TI porque aún no existe un cargo");
			return;
		}
		Empleado ti = new Empleado();
		String dni = generarDniInicial();
		ti.setDni(dni);
		ti.setNombres("Administración");
		ti.setApellidos("TI");
		ti.setCorreo(correoTi);
		ti.setContrasena(passwordEncoder.encode(obtenerContrasenaInicialTi()));
		ti.setFechaIngreso(LocalDate.now());
		ti.setEstado(EstadoEmpleado.ACTIVO);
		ti.setRol(RolUsuario.ROLE_TI);
		ti.setCargo(cargos.get(0));
		ti.setUsuarioHabilitado(true);
		ti.setDebeCambiarContrasena(true);
		empleadoRepository.save(ti);
	}

	private void sembrarUsuarioAdminInicial() {
		if (empleadoRepository.existsByCorreo(correoAdminInicial)) {
			return;
		}
		List<Cargo> cargos = cargoRepository.findAll();
		if (cargos.isEmpty()) {
			throw new IllegalStateException("No se pudo crear el administrador inicial: falta un cargo");
		}
		Empleado admin = new Empleado();
		admin.setDni(generarDniInicial());
		admin.setNombres("Administración");
		admin.setApellidos("Recursos Humanos");
		admin.setCorreo(correoAdminInicial);
		admin.setContrasena(passwordEncoder.encode(obtenerContrasenaInicialAdmin()));
		admin.setFechaIngreso(LocalDate.now());
		admin.setEstado(EstadoEmpleado.ACTIVO);
		admin.setRol(RolUsuario.ROLE_ADMIN_RRHH);
		admin.setCargo(cargos.get(0));
		admin.setUsuarioHabilitado(true);
		admin.setDebeCambiarContrasena(true);
		empleadoRepository.save(admin);
	}

	private String obtenerContrasenaInicialTi() {
		return validarContrasenaInicial(contrasenaInicialTi, "TI_SEED_PASSWORD");
	}

	private String obtenerContrasenaInicialAdmin() {
		return validarContrasenaInicial(contrasenaInicialAdmin, "ADMIN_SEED_PASSWORD");
	}

	private String validarContrasenaInicial(String contrasena, String variable) {
		if (contrasena == null
				|| contrasena.getBytes(StandardCharsets.UTF_8).length > 72
				|| !contrasena.matches("^(?=.*[A-Z])(?=.*\\d).{8,72}$")) {
			throw new IllegalStateException(
					"Configure " + variable + " con 8–72 bytes, una mayúscula y un número");
		}
		return contrasena;
	}

	private String generarDniInicial() {
		String dni;
		do {
			dni = String.valueOf(ThreadLocalRandom.current().nextInt(10_000_000, 100_000_000));
		} while (empleadoRepository.existsByDni(dni));
		return dni;
	}

	private void asegurarCargoInicialTi() {
		if (!cargoRepository.findAll().isEmpty()) {
			return;
		}
		List<Departamento> departamentos = departamentoRepository.findAll();
		Departamento departamento;
		if (departamentos.isEmpty()) {
			departamento = nuevoDepartamento("DEP-001", "Administración",
					"Departamento inicial para habilitar la administración del sistema", "Administración TI");
			departamento = departamentoRepository.save(departamento);
		} else {
			departamento = departamentos.get(0);
		}
		cargoRepository.save(nuevoCargo("Administrador del sistema", NivelCargo.JUNIOR,
				"0.00", 1, 0, departamento));
	}

	// Completa la jerarquía sin duplicar subtipos ya configurados
	private void sembrarSubtipos() {
		List<SubtipoSolicitud> existentes = new ArrayList<>(subtipoRepository.findAll());

		SubtipoSolicitud ordinarias = obtenerOSembrarSubtipo(
				TipoSolicitud.VACACIONES, "Ordinarias", null, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.VACACIONES, "Programadas", ordinarias, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.VACACIONES, "Adelanto", ordinarias, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.VACACIONES, "Fraccionamiento", null, existentes);

		SubtipoSolicitud enfermedad = obtenerOSembrarSubtipo(
				TipoSolicitud.DESCANSO_MEDICO, "Enfermedad común", null, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.DESCANSO_MEDICO, "Consulta", enfermedad, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.DESCANSO_MEDICO, "Cama", enfermedad, existentes);
		SubtipoSolicitud accidente = obtenerOSembrarSubtipo(
				TipoSolicitud.DESCANSO_MEDICO, "Accidente laboral", null, existentes);
		obtenerOSembrarSubtipo(
				TipoSolicitud.DESCANSO_MEDICO, "Atención hospitalaria", accidente, existentes);

		obtenerOSembrarSubtipo(TipoSolicitud.PERMISO_PERSONAL, "Asuntos personales", null, existentes);
		SubtipoSolicitud tramite = obtenerOSembrarSubtipo(
				TipoSolicitud.PERMISO_PERSONAL, "Trámite", null, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.PERMISO_PERSONAL, "Notarial", tramite, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.PERMISO_PERSONAL, "Bancario", tramite, existentes);
		SubtipoSolicitud familiar = obtenerOSembrarSubtipo(
				TipoSolicitud.PERMISO_PERSONAL, "Familiar", null, existentes);
		obtenerOSembrarSubtipo(
				TipoSolicitud.PERMISO_PERSONAL, "Cuidado de familiar", familiar, existentes);

		SubtipoSolicitud interna = obtenerOSembrarSubtipo(
				TipoSolicitud.CAPACITACION, "Interna", null, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.CAPACITACION, "Taller", interna, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.CAPACITACION, "Inducción", interna, existentes);
		SubtipoSolicitud externa = obtenerOSembrarSubtipo(
				TipoSolicitud.CAPACITACION, "Externa", null, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.CAPACITACION, "Diplomado", externa, existentes);
		obtenerOSembrarSubtipo(TipoSolicitud.CAPACITACION, "Certificación", externa, existentes);
	}

	private SubtipoSolicitud obtenerOSembrarSubtipo(TipoSolicitud tipo, String nombre,
			SubtipoSolicitud padre, List<SubtipoSolicitud> existentes) {
		SubtipoSolicitud existente = existentes.stream()
				.filter(subtipo -> subtipo.getTipo() == tipo
						&& subtipo.getNombre().equalsIgnoreCase(nombre)
						&& mismoPadre(subtipo, padre))
				.findFirst()
				.orElse(null);
		if (existente != null) {
			if (!Boolean.TRUE.equals(existente.getActivo())) {
				existente.setActivo(true);
				subtipoRepository.save(existente);
			}
			return existente;
		}

		SubtipoSolicitud subtipo = new SubtipoSolicitud();
		subtipo.setTipo(tipo);
		subtipo.setNombre(nombre);
		subtipo.setSubtipoPadre(padre);
		SubtipoSolicitud guardado = subtipoRepository.save(subtipo);
		existentes.add(guardado);
		return guardado;
	}

	private boolean mismoPadre(SubtipoSolicitud subtipo, SubtipoSolicitud padre) {
		if (padre == null) {
			return subtipo.getSubtipoPadre() == null;
		}
		return subtipo.getSubtipoPadre() != null
				&& subtipo.getSubtipoPadre().getId().equals(padre.getId());
	}

	private List<Departamento> crearDepartamentos() {
		Departamento tecnologia = nuevoDepartamento("DEP-001", "Tecnología de la Información",
				"Desarrollo de software corporativo, arquitectura cloud, soporte e infraestructura tecnológica para todas las unidades de negocio.",
				"Carlos Mendoza (CTO)");
		Departamento operaciones = nuevoDepartamento("DEP-002", "Operaciones & Logística",
				"Cadena de suministro, distribución y operaciones logísticas de la empresa.",
				"Valeria Ramos (COO)");
		Departamento ventas = nuevoDepartamento("DEP-003", "Ventas & Comercial",
				"Gestión de cartera de clientes B2B y estrategia comercial corporativa.",
				"Andrés Silva");
		Departamento finanzas = nuevoDepartamento("DEP-004", "Finanzas & Contabilidad",
				"Contabilidad, tesorería y planeamiento financiero de la organización.",
				"Mariana Castillo (CFO)");
		Departamento recursosHumanos = nuevoDepartamento("DEP-005", "Recursos Humanos & Legal",
				"Selección, desarrollo de talento y cumplimiento normativo laboral.",
				"Diego Herrera");
		Departamento marketing = nuevoDepartamento("DEP-006", "Marketing & Producto",
				"Marca, producto digital y comunicación corporativa.",
				"Lucía Fernández");

		return departamentoRepository.saveAll(
				List.of(tecnologia, operaciones, ventas, finanzas, recursosHumanos, marketing));
	}

	private Departamento nuevoDepartamento(String codigo, String nombre, String descripcion, String responsable) {
		Departamento departamento = new Departamento();
		departamento.setCodigo(codigo);
		departamento.setNombre(nombre);
		departamento.setDescripcion(descripcion);
		departamento.setResponsable(responsable);
		departamento.setEstado(true);
		return departamento;
	}

	private List<Turno> crearTurnos() {
		Turno manana = new Turno();
		manana.setNombre("Turno Mañana");
		manana.setHoraEntrada(LocalTime.of(8, 0));
		manana.setHoraSalida(LocalTime.of(17, 0));
		manana.setHoraRefrigerio(LocalTime.of(13, 0));
		manana.setModalidad("Presencial");
		manana.setDiasDescanso(diasDescansoPredeterminados());

		Turno tarde = new Turno();
		tarde.setNombre("Turno Tarde");
		tarde.setHoraEntrada(LocalTime.of(13, 0));
		tarde.setHoraSalida(LocalTime.of(22, 0));
		tarde.setHoraRefrigerio(LocalTime.of(17, 30));
		tarde.setModalidad("Presencial");
		tarde.setDiasDescanso(diasDescansoPredeterminados());

		return turnoRepository.saveAll(List.of(manana, tarde));
	}

	private void sincronizarDiasDescansoTurnos() {
		List<Turno> turnosSinDescanso = turnoRepository.findAll().stream()
				.filter(turno -> turno.getDiasDescanso() == null || turno.getDiasDescanso().isEmpty())
				.toList();
		if (turnosSinDescanso.isEmpty()) {
			return;
		}
		turnosSinDescanso.forEach(turno -> turno.setDiasDescanso(diasDescansoPredeterminados()));
		turnoRepository.saveAll(turnosSinDescanso);
	}

	private LinkedHashSet<DayOfWeek> diasDescansoPredeterminados() {
		return new LinkedHashSet<>(List.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY));
	}

	// Ajusta turnos guardados antes de las reglas de jornada para que cumplan 9 h 
	private void ajustarTurnosExistentes() {
		for (Turno turno : turnoRepository.findAll()) {
			LocalTime entrada = turno.getHoraEntrada();
			LocalTime salida = turno.getHoraSalida();
			boolean fueraDeVentana = entrada.isBefore(LocalTime.of(8, 0)) || salida.isAfter(LocalTime.of(22, 0));
			boolean duracionInvalida = java.time.Duration.between(entrada, salida).toMinutes() != 9 * 60;
			if (!fueraDeVentana && !duracionInvalida) {
				continue;
			}
			LocalTime nuevaSalida = salida.isAfter(LocalTime.of(22, 0)) ? LocalTime.of(22, 0) : salida;
			LocalTime nuevaEntrada = nuevaSalida.minusMinutes(9 * 60);
			if (nuevaEntrada.isBefore(LocalTime.of(8, 0))) {
				nuevaEntrada = LocalTime.of(8, 0);
				nuevaSalida = nuevaEntrada.plusMinutes(9 * 60);
			}
			turno.setHoraEntrada(nuevaEntrada);
			turno.setHoraSalida(nuevaSalida);
			LocalTime refrigerio = turno.getHoraRefrigerio();
			if (refrigerio == null || refrigerio.isBefore(nuevaEntrada.plusMinutes(180))
					|| refrigerio.isAfter(nuevaSalida.minusMinutes(180))) {
				turno.setHoraRefrigerio(nuevaEntrada.plusMinutes(300));
			}
			turnoRepository.save(turno);
		}
	}

	private void crearCargos(List<Departamento> departamentos) {
		Departamento tecnologia = departamentos.get(0);
		Departamento operaciones = departamentos.get(1);
		Departamento ventas = departamentos.get(2);
		Departamento finanzas = departamentos.get(3);
		Departamento recursosHumanos = departamentos.get(4);
		Departamento marketing = departamentos.get(5);

		cargoRepository.saveAll(List.of(
				nuevoCargo("Senior Backend Developer", NivelCargo.SENIOR, "9500.00", 14, 14, tecnologia),
				nuevoCargo("Lead Cloud Architect", NivelCargo.LEAD, "14000.00", 2, 2, tecnologia),
				nuevoCargo("Frontend Engineer", NivelCargo.SEMI_SENIOR, "6800.00", 15, 12, tecnologia),
				nuevoCargo("DevOps / SRE Specialist", NivelCargo.SENIOR, "9000.00", 6, 5, tecnologia),
				nuevoCargo("QA Automation Engineer", NivelCargo.MID, "5500.00", 6, 6, tecnologia),
				nuevoCargo("UI/UX Product Designer", NivelCargo.SENIOR, "7200.00", 4, 4, tecnologia),
				nuevoCargo("Helpdesk & Soporte TI", NivelCargo.JUNIOR, "3200.00", 3, 3, tecnologia),

				nuevoCargo("Líder de Logística", NivelCargo.LEAD, "10500.00", 3, 3, operaciones),
				nuevoCargo("Supervisor de Distribución", NivelCargo.SENIOR, "7200.00", 5, 4, operaciones),
				nuevoCargo("Analista de Operaciones", NivelCargo.MID, "5200.00", 8, 6, operaciones),
				nuevoCargo("Choificador", NivelCargo.JUNIOR, "3100.00", 12, 9, operaciones),
				nuevoCargo("Coordinador de Almacén", NivelCargo.SEMI_SENIOR, "6100.00", 4, 3, operaciones),

				nuevoCargo("Key Account Manager B2B", NivelCargo.SENIOR, "8800.00", 6, 5, ventas),
				nuevoCargo("Ejecutivo de Cuentas B2B", NivelCargo.MID, "5600.00", 10, 8, ventas),
				nuevoCargo("Especialista de Marketing Digital", NivelCargo.SEMI_SENIOR, "6200.00", 7, 5, ventas),
				nuevoCargo("Asistente Comercial", NivelCargo.JUNIOR, "3400.00", 6, 4, ventas),

				nuevoCargo("Analista Contable Senior", NivelCargo.SENIOR, "7800.00", 5, 4, finanzas),
				nuevoCargo("Tesorería y Pagos", NivelCargo.SEMI_SENIOR, "6300.00", 4, 3, finanzas),
				nuevoCargo("Analista de Presupuestos", NivelCargo.MID, "5700.00", 5, 4, finanzas),
				nuevoCargo("Auxiliar Contable", NivelCargo.JUNIOR, "3300.00", 4, 3, finanzas),

				nuevoCargo("Especialista de Selección", NivelCargo.MID, "5900.00", 4, 3, recursosHumanos),
				nuevoCargo("Analista de Recursos Humanos", NivelCargo.SEMI_SENIOR, "6400.00", 5, 4, recursosHumanos),
				nuevoCargo("Abogada Laboralista", NivelCargo.SENIOR, "9200.00", 2, 2, recursosHumanos),
				nuevoCargo("Practicante de RR.HH.", NivelCargo.JUNIOR, "1800.00", 3, 2, recursosHumanos),

				nuevoCargo("Product Designer Lead", NivelCargo.LEAD, "11000.00", 2, 2, marketing),
				nuevoCargo("Content Strategist", NivelCargo.MID, "5800.00", 3, 2, marketing),
				nuevoCargo("Diseñador Gráfico", NivelCargo.JUNIOR, "3900.00", 3, 2, marketing)));
	}

	private Cargo nuevoCargo(String nombre, NivelCargo nivel, String sueldo, int plazasTotales,
			int plazasOcupadas, Departamento departamento) {
		Cargo cargo = new Cargo();
		cargo.setNombre(nombre);
		cargo.setNivel(nivel);
		cargo.setSueldoBase(new BigDecimal(sueldo));
		cargo.setPlazasTotales(plazasTotales);
		cargo.setPlazasOcupadas(plazasOcupadas);
		cargo.setEstado(true);
		cargo.setDepartamento(departamento);
		return cargo;
	}

	private List<Empleado> crearEmpleados(List<Turno> turnos) {
		Turno manana = turnos.get(0);
		Cargo seniorBackend = buscarCargo("Senior Backend Developer");
		Cargo liderLogistica = buscarCargo("Líder de Logística");
		Cargo analistaContable = buscarCargo("Analista Contable Senior");
		Cargo keyAccount = buscarCargo("Key Account Manager B2B");
		Cargo especialistaSeleccion = buscarCargo("Especialista de Selección");
		Cargo productDesigner = buscarCargo("Product Designer Lead");
		Cargo supervisorDistribucion = buscarCargo("Supervisor de Distribución");

		Empleado admin = nuevoEmpleado("90000001", "Administración", "RR. HH.",
				"admin.rrhh@gescolab.corp", LocalDate.of(2019, 1, 2),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_ADMIN_RRHH, buscarCargo("Analista de Recursos Humanos"), manana,
				"Admin123!");

		Empleado carlos = nuevoEmpleado("72849102", "Carlos Alberto", "Mendoza Paz",
				"carlos.mendoza@gescolab.corp", LocalDate.of(2021, 3, 15),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, seniorBackend, manana, "Empleado123!");

		Empleado valeria = nuevoEmpleado("48190342", "Valeria", "Ramos Salazar",
				"valeria.ramos@gescolab.corp", LocalDate.of(2019, 7, 8),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, liderLogistica, manana, "Empleado123!");

		Empleado andres = nuevoEmpleado("75319804", "Andrés", "Silva Paredes",
				"andres.silva@gescolab.corp", LocalDate.of(2023, 1, 3),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, analistaContable, manana, "Empleado123!");

		Empleado mariana = nuevoEmpleado("70932145", "Mariana", "Castillo Vega",
				"mariana.castillo@gescolab.corp", LocalDate.of(2022, 5, 19),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, keyAccount, manana, "Empleado123!");

		Empleado diego = nuevoEmpleado("61820491", "Diego", "Herrera Cáceres",
				"diego.herrera@gescolab.corp", LocalDate.of(2020, 2, 11),
				EstadoEmpleado.INACTIVO, RolUsuario.ROLE_EMPLEADO, especialistaSeleccion, manana, "Empleado123!");

		Empleado lucia = nuevoEmpleado("74129853", "Lucía", "Fernández Prado",
				"lucia.fernandez@gescolab.corp", LocalDate.of(2022, 10, 1),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, productDesigner, manana, "Empleado123!");

		Empleado roberto = nuevoEmpleado("46981204", "Roberto", "Quispe Alarcón",
				"roberto.quispe@gescolab.corp", LocalDate.of(2021, 11, 14),
				EstadoEmpleado.ACTIVO, RolUsuario.ROLE_EMPLEADO, supervisorDistribucion, manana, "Empleado123!");

		return empleadoRepository.saveAll(
				List.of(admin, carlos, valeria, andres, mariana, diego, lucia, roberto));
	}

	private Empleado nuevoEmpleado(String dni, String nombres, String apellidos, String correo,
			LocalDate fechaIngreso, EstadoEmpleado estado, RolUsuario rol, Cargo cargo, Turno turno,
			String contrasena) {
		Empleado empleado = new Empleado();
		empleado.setDni(dni);
		empleado.setNombres(nombres);
		empleado.setApellidos(apellidos);
		empleado.setCorreo(correo);
		empleado.setFechaIngreso(fechaIngreso);
		empleado.setEstado(estado);
		empleado.setRol(rol);
		empleado.setCargo(cargo);
		empleado.setTurno(turno);
		empleado.setContrasena(passwordEncoder.encode(contrasena));
		empleado.setUsuarioHabilitado(estado != EstadoEmpleado.INACTIVO);
		empleado.setDebeCambiarContrasena(false);
		return empleado;
	}

	// Reglas de asistencia de las tablas admin y del empleado Carlos
	private void crearAsistenciasEjemplo(List<Empleado> empleados) {
		LocalDate hoy = diaLaborableAnterior(LocalDate.now());
		LocalDate ayer = diaLaborableAnterior(hoy.minusDays(1));
		LocalDate haceDos = diaLaborableAnterior(ayer.minusDays(1));

		registrarMarcacion(buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp"), hoy,
				LocalTime.of(7, 58), null, EstadoAsistencia.PUNTUAL, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "valeria.ramos@gescolab.corp"), hoy,
				LocalTime.of(9, 14), null, EstadoAsistencia.TARDANZA, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "andres.silva@gescolab.corp"), hoy,
				LocalTime.of(8, 45), null, EstadoAsistencia.TARDANZA, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "mariana.castillo@gescolab.corp"), hoy,
				LocalTime.of(9, 0), null, EstadoAsistencia.TARDANZA, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "lucia.fernandez@gescolab.corp"), hoy,
				LocalTime.of(9, 18), null, EstadoAsistencia.TARDANZA, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "roberto.quispe@gescolab.corp"), hoy,
				null, null, EstadoAsistencia.AUSENTE, MetodoMarcacion.AUTOMATICO);

		registrarMarcacion(buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp"), ayer,
				LocalTime.of(7, 55), LocalTime.of(17, 6), EstadoAsistencia.PUNTUAL, MetodoMarcacion.PORTAL_WEB);
		registrarMarcacion(buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp"), haceDos,
				LocalTime.of(8, 14), LocalTime.of(17, 22), EstadoAsistencia.TARDANZA, MetodoMarcacion.PORTAL_WEB);

		// Histórico de Carlos para los KPIs: 19 asistidos y 1 tardanza del mes
		LocalDate inicioMes = hoy.withDayOfMonth(1);
		for (int i = 1; i <= 19; i++) {
			LocalDate dia = inicioMes.plusDays(i - 1);
			if (!dia.isBefore(hoy) || dia.getDayOfWeek().getValue() > 5) {
				continue;
			}
			if (asistenciaRepository.existsByEmpleadoIdAndFecha(
					buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp").getId(), dia)) {
				continue;
			}
			registrarMarcacion(buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp"), dia,
					LocalTime.of(7, 55 + (i % 5)), LocalTime.of(17, 5),
					EstadoAsistencia.PUNTUAL, MetodoMarcacion.PORTAL_WEB);
		}
	}

	private LocalDate diaLaborableAnterior(LocalDate fecha) {
		while (fecha.getDayOfWeek() == DayOfWeek.SATURDAY || fecha.getDayOfWeek() == DayOfWeek.SUNDAY) {
			fecha = fecha.minusDays(1);
		}
		return fecha;
	}

	private void registrarMarcacion(Empleado empleado, LocalDate fecha, LocalTime entrada, LocalTime salida,
			EstadoAsistencia estado, MetodoMarcacion metodo) {
		Asistencia asistencia = new Asistencia();
		asistencia.setEmpleado(empleado);
		asistencia.setFecha(fecha);
		asistencia.setHoraEntrada(entrada);
		asistencia.setHoraSalida(salida);
		asistencia.setEstado(estado);
		asistencia.setMetodo(metodo);
		asistencia.setAuditada(false);
		asistenciaRepository.save(asistencia);
	}

	// Siembra solicitudes futuras y un historial aprobado/rechazado
	private void crearSolicitudesEjemplo(List<Empleado> empleados) {
		Empleado carlos = buscarPorCorreo(empleados, "carlos.mendoza@gescolab.corp");
		Empleado valeria = buscarPorCorreo(empleados, "valeria.ramos@gescolab.corp");
		Empleado andres = buscarPorCorreo(empleados, "andres.silva@gescolab.corp");
		Empleado mariana = buscarPorCorreo(empleados, "mariana.castillo@gescolab.corp");
		Empleado lucia = buscarPorCorreo(empleados, "lucia.fernandez@gescolab.corp");
		LocalDate hoy = LocalDate.now();

		solicitudRepository.save(nuevaSolicitud(carlos, TipoSolicitud.VACACIONES,
				hoy.plusDays(14), hoy.plusDays(18),
				"Vacaciones ordinarias pendientes - Plan de reemplazo validado"));

		solicitudRepository.save(nuevaSolicitud(valeria, TipoSolicitud.PERMISO_PERSONAL,
				hoy.plusDays(21), hoy.plusDays(23),
				"Permiso personal de ejemplo"));

		solicitudRepository.save(nuevaSolicitud(andres, TipoSolicitud.PERMISO_PERSONAL,
				hoy.plusDays(22), hoy.plusDays(22),
				"Permiso personal de ejemplo"));

		solicitudRepository.save(nuevaSolicitud(mariana, TipoSolicitud.VACACIONES,
				hoy.plusDays(35), hoy.plusDays(39),
				"Vacaciones programadas - solicitud de ejemplo"));

		solicitudRepository.save(nuevaSolicitud(lucia, TipoSolicitud.CAPACITACION,
				hoy.plusDays(28), hoy.plusDays(29),
				"Capacitación de ejemplo"));

		SolicitudAusencia aprobada = nuevaSolicitud(carlos, TipoSolicitud.VACACIONES,
				hoy.minusDays(21), hoy.minusDays(17),
				"Vacaciones aprobadas en el ciclo vigente");
		aprobada.setEstado(EstadoSolicitud.APROBADA);
		aprobada.setObservacionResolucion("Aprobado por RR.HH.");
		solicitudRepository.save(aprobada);

		for (int i = 1; i <= 4; i++) {
			SolicitudAusencia rechazada = nuevaSolicitud(valeria, TipoSolicitud.PERMISO_PERSONAL,
					hoy.minusMonths(6).withDayOfMonth(i),
					hoy.minusMonths(6).withDayOfMonth(i),
					"Solicitud fuera de política N° " + i);
			rechazada.setEstado(EstadoSolicitud.RECHAZADA);
			rechazada.setObservacionResolucion("Período sin cobertura del área");
			solicitudRepository.save(rechazada);
		}
	}

	private SolicitudAusencia nuevaSolicitud(Empleado empleado, TipoSolicitud tipo, LocalDate inicio,
			LocalDate fin, String motivo) {
		SolicitudAusencia solicitud = new SolicitudAusencia();
		solicitud.setEmpleado(empleado);
		solicitud.setTipo(tipo);
		solicitud.setFechaInicio(inicio);
		solicitud.setFechaFin(fin);
		solicitud.setDias((int) (ChronoUnit.DAYS.between(inicio, fin) + 1));
		solicitud.setMotivo(motivo);
		solicitud.setEstado(EstadoSolicitud.PENDIENTE);
		return solicitud;
	}

	private Cargo buscarCargo(String nombre) {
		return cargoRepository.findAll().stream()
				.filter(c -> c.getNombre().equals(nombre))
				.findFirst()
				.orElseThrow(() -> new IllegalStateException("Cargo sembrado no encontrado: " + nombre));
	}

	private Empleado buscarPorCorreo(List<Empleado> empleados, String correo) {
		return empleados.stream()
				.filter(e -> e.getCorreo().equals(correo))
				.findFirst()
				.orElseThrow(() -> new IllegalStateException("Empleado sembrado no encontrado: " + correo));
	}
}
