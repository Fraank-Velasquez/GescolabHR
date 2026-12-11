package GescolabHR.Backend.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.AsignacionEmpleadoDTO;
import GescolabHR.Backend.dto.DependienteDTO;
import GescolabHR.Backend.dto.EmpleadoRequestDTO;
import GescolabHR.Backend.dto.EmpleadoResponseDTO;
import GescolabHR.Backend.dto.ResumenEmpleadosDTO;
import GescolabHR.Backend.model.Cargo;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.AsignacionEmpleado;
import GescolabHR.Backend.model.Dependiente;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.EstadoSolicitudAlta;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudAltaUsuario;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoDuplicadoException;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.repository.CargoRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAltaUsuarioRepository;
import GescolabHR.Backend.repository.TurnoRepository;

// Centraliza el CRUD del directorio de colaboradores con validaciones únicas
@Service
public class EmpleadoService {

	// Administradoras de fondos de pensiones admitidas al elegir AFP
	private static final Set<String> AFP_VALIDAS = Set.of("HABITAT", "INTEGRA", "PRIMA", "PROFUTURO");

	private final EmpleadoRepository empleadoRepository;
	private final CargoRepository cargoRepository;
	private final TurnoRepository turnoRepository;
	private final SolicitudAltaUsuarioRepository solicitudAltaRepository;
	private final AuditoriaService auditoriaService;
	private final ApplicationEventPublisher eventoPublisher;
	private final PasswordEncoder passwordEncoder;

	public EmpleadoService(EmpleadoRepository empleadoRepository,
			CargoRepository cargoRepository,
			TurnoRepository turnoRepository,
			SolicitudAltaUsuarioRepository solicitudAltaRepository,
			AuditoriaService auditoriaService,
			ApplicationEventPublisher eventoPublisher,
			PasswordEncoder passwordEncoder) {
		this.empleadoRepository = empleadoRepository;
		this.cargoRepository = cargoRepository;
		this.turnoRepository = turnoRepository;
		this.solicitudAltaRepository = solicitudAltaRepository;
		this.auditoriaService = auditoriaService;
		this.eventoPublisher = eventoPublisher;
		this.passwordEncoder = passwordEncoder;
	}

	@Transactional(readOnly = true)
	public Page<EmpleadoResponseDTO> listar(String buscar, Long departamentoId, String estado, Pageable pageable) {
		EstadoEmpleado estadoEnum = estado == null || estado.isBlank() ? null : EstadoEmpleado.valueOf(estado);
		return empleadoRepository.buscar(normalizar(buscar), departamentoId, estadoEnum, pageable)
				.map(empleado -> convertir(empleado, false));
	}

	@Transactional(readOnly = true)
	public EmpleadoResponseDTO obtenerPorId(Long id) {
		return convertir(buscarEmpleado(id), true);
	}

	@Transactional(readOnly = true)
	public ResumenEmpleadosDTO obtenerResumen() {
		long activos = empleadoRepository.contarPorEstado(EstadoEmpleado.ACTIVO);
		long inactivos = empleadoRepository.contarPorEstado(EstadoEmpleado.INACTIVO);
		long licencia = empleadoRepository.contarPorEstado(EstadoEmpleado.EN_LICENCIA);
		double total = activos + inactivos + licencia;
		double porcentaje = total == 0 ? 0 : Math.round((inactivos * 1000.0) / total) / 10.0;
		return new ResumenEmpleadosDTO(activos, inactivos, porcentaje + "%");
	}

	// Valida unicidad de DNI y correo antes de crear el registro
	@Transactional
	public EmpleadoResponseDTO crear(EmpleadoRequestDTO peticion, String correoSolicitante) {
		validarDatosAdicionales(peticion);
		if (empleadoRepository.existsByDni(peticion.getDni())) {
			throw new RecursoDuplicadoException("El DNI " + peticion.getDni() + " ya está registrado");
		}
		if (empleadoRepository.existsByCorreo(peticion.getCorreo())) {
			throw new RecursoDuplicadoException("El correo " + peticion.getCorreo() + " ya está registrado");
		}

		Empleado empleado = new Empleado();
		aplicarDatos(empleado, peticion);
		empleado.setContrasena(passwordEncoder.encode(UUID.randomUUID().toString()));
		empleado.setRol(RolUsuario.ROLE_EMPLEADO);
		empleado.setUsuarioHabilitado(false);

		empleado = empleadoRepository.save(empleado);
		// Ocupa una plaza: valida el tope y refleja el conteo en el módulo de cargos
		actualizarPlazasOcupadas(empleado.getCargo(), empleado.getEstado() != EstadoEmpleado.INACTIVO);
		// Registrar un colaborador siempre envía la solicitud de usuario al departamento de TI
		Empleado solicitante = empleadoRepository.findByCorreo(correoSolicitante)
				.orElseThrow(() -> new RecursoNoEncontradoException("No se encontró al usuario solicitante"));
		SolicitudAltaUsuario solicitud = new SolicitudAltaUsuario();
		solicitud.setEmpleado(empleado);
		solicitud.setSolicitante(solicitante);
		String rolTexto = peticion.getRolSolicitado() == null || peticion.getRolSolicitado().isBlank()
				? RolUsuario.ROLE_EMPLEADO.name()
				: peticion.getRolSolicitado();
		solicitud.setRolSolicitado(RolUsuario.valueOf(rolTexto));
		solicitud.setEstado(EstadoSolicitudAlta.PENDIENTE);
		solicitud.setFechaSolicitud(LocalDateTime.now());
		solicitudAltaRepository.save(solicitud);
		eventoPublisher.publishEvent(NotificacionEvento.paraRol(RolUsuario.ROLE_TI,
				"Nueva solicitud de alta", "Se solicitó crear el usuario de " + empleado.obtenerNombreCompleto(),
				TipoNotificacion.USUARIO, "/ti", "SolicitudAltaUsuario", solicitud.getId()));
		auditoriaService.registrarConContexto(AccionAuditoria.CREAR, "SolicitudAltaUsuario",
				solicitud.getId(), Map.of("idEmpleado", empleado.getId()));
		auditoriaService.registrarConContexto(AccionAuditoria.CREAR, "Empleado", empleado.getId(),
				Map.of("registro", "empleado"));
		return convertir(empleado, true);
	}

	@Transactional
	public EmpleadoResponseDTO actualizar(Long id, EmpleadoRequestDTO peticion) {
		validarDatosAdicionales(peticion);
		Empleado empleado = buscarEmpleado(id);
		Long idCargoAnterior = empleado.getCargo().getId();
		EstadoEmpleado estadoAnterior = empleado.getEstado();

		if (empleadoRepository.existsByDni(peticion.getDni())
				&& !empleado.getDni().equals(peticion.getDni())) {
			throw new RecursoDuplicadoException("El DNI " + peticion.getDni() + " ya está registrado");
		}
		if (empleadoRepository.existsByCorreo(peticion.getCorreo())
				&& !empleado.getCorreo().equals(peticion.getCorreo())) {
			throw new RecursoDuplicadoException("El correo " + peticion.getCorreo() + " ya está registrado");
		}

		aplicarDatos(empleado, peticion);
		empleado = empleadoRepository.save(empleado);

		Cargo cargoNuevo = empleado.getCargo();
		boolean ocuparaPlaza = empleado.getEstado() != EstadoEmpleado.INACTIVO;
		boolean ocupabaPlaza = estadoAnterior != EstadoEmpleado.INACTIVO;
		boolean cargoCambio = !cargoNuevo.getId().equals(idCargoAnterior);
		// El tope se valida solo cuando el colaborador empieza a ocupar una plaza nueva
		actualizarPlazasOcupadas(cargoNuevo, ocuparaPlaza && (!ocupabaPlaza || cargoCambio));
		if (cargoCambio) {
			cargoRepository.findById(idCargoAnterior)
					.ifPresent(cargoAnterior -> actualizarPlazasOcupadas(cargoAnterior, false));
		}
		auditoriaService.registrarConContexto(AccionAuditoria.ACTUALIZAR, "Empleado", empleado.getId(),
				Map.of("actualizado", true));
		return convertir(empleado, true);
	}

	// Baja lógica: el colaborador pasa a INACTIVO sin perder historial
	@Transactional
	public void darDeBaja(Long id) {
		Empleado empleado = buscarEmpleado(id);
		empleado.setEstado(EstadoEmpleado.INACTIVO);
		empleado = empleadoRepository.save(empleado);
		// La plaza queda libre y el conteo se refleja en el módulo de cargos
		actualizarPlazasOcupadas(empleado.getCargo(), false);
		auditoriaService.registrarConContexto(AccionAuditoria.ELIMINAR, "Empleado", empleado.getId(),
				Map.of("bajaLogica", true));
	}

	// Recalcula las plazas ocupadas del cargo según sus colaboradores y valida el tope
	private void actualizarPlazasOcupadas(Cargo cargo, boolean validarTope) {
		long ocupadas = empleadoRepository.contarNoInactivosPorCargo(cargo.getId());
		cargo.setPlazasOcupadas((int) ocupadas);
		cargoRepository.save(cargo);
		if (validarTope && ocupadas > cargo.getPlazasTotales()) {
			throw new GescolabHR.Backend.exception.ReglaNegocioException(
					"El cargo " + cargo.getNombre() + " no tiene plazas disponibles: "
							+ ocupadas + " de " + cargo.getPlazasTotales() + " ocupadas");
		}
	}

	private void aplicarDatos(Empleado empleado, EmpleadoRequestDTO peticion) {
		Cargo cargo = cargoRepository.findById(peticion.getIdCargo())
				.orElseThrow(() -> new RecursoNoEncontradoException("El cargo indicado no existe"));

		empleado.setDni(peticion.getDni());
		empleado.setNombres(peticion.getNombres());
		empleado.setApellidos(peticion.getApellidos());
		empleado.setCorreo(peticion.getCorreo());
		empleado.setFechaIngreso(peticion.getFechaIngreso());
		empleado.setEstado(EstadoEmpleado.valueOf(peticion.getEstado()));
		empleado.setCargo(cargo);
		empleado.setFechaNacimiento(peticion.getFechaNacimiento());
		empleado.setSexo(peticion.getSexo());
		empleado.setNacionalidad(peticion.getNacionalidad());
		empleado.setEstadoCivil(peticion.getEstadoCivil());
		empleado.setDireccion(peticion.getDireccion());
		empleado.setTelefono(peticion.getTelefono());
		// La remuneración básica se calcula en base al cargo, nunca se recibe del cliente
		empleado.setRemuneracionBasica(cargo.getSueldoBase());
		empleado.setPeriodicidadPago(peticion.getPeriodicidadPago());
		empleado.setEntidadBancaria(peticion.getEntidadBancaria());
		empleado.setCuentaBancaria(peticion.getCuentaBancaria());
		empleado.setCci(peticion.getCci());
		empleado.setSistemaPensiones(peticion.getSistemaPensiones());
		// Con ONP no aplica AFP: se guarda vacío
		String fondo = peticion.getFondoPensiones() == null || peticion.getFondoPensiones().isBlank()
				|| "ONP".equals(peticion.getSistemaPensiones())
				? null
				: peticion.getFondoPensiones().trim().toUpperCase();
		empleado.setFondoPensiones(fondo);
		empleado.setTipoSeguro(peticion.getTipoSeguro());
		empleado.setPolizaSeguro(peticion.getPolizaSeguro());
		empleado.setAsignacionFamiliar(peticion.isAsignacionFamiliar());
		empleado.setNumeroBeneficiarios(peticion.getNumeroBeneficiarios());
		List<Dependiente> dependientes = new ArrayList<>();
		if (peticion.isAsignacionFamiliar() && peticion.getDependientes() != null) {
			for (DependienteDTO dependienteDTO : peticion.getDependientes()) {
				Dependiente dependiente = new Dependiente();
				dependiente.setTipoDocumento(dependienteDTO.getTipoDocumento());
				dependiente.setNumeroDocumento(dependienteDTO.getNumeroDocumento().trim());
				dependiente.setNombres(dependienteDTO.getNombres().trim());
				dependiente.setApellidos(dependienteDTO.getApellidos().trim());
				dependiente.setNombreArchivoDni(dependienteDTO.getNombreArchivoDni());
				dependiente.setArchivoDniBase64(dependienteDTO.getArchivoDniBase64());
				dependientes.add(dependiente);
			}
		}
		empleado.setDependientes(dependientes);
		empleado.setContactoEmergencia(peticion.getContactoEmergencia());
		empleado.setParentescoEmergencia(peticion.getParentescoEmergencia());
		empleado.setTelefonoEmergencia(peticion.getTelefonoEmergencia());
		empleado.setNivelEducativo(peticion.getNivelEducativo());
		// Carrera y centro de estudios solo se guardan cuando el nivel los requiere
		boolean nivelConCarrera = requiereCarrera(peticion.getNivelEducativo());
		empleado.setCarrera(nivelConCarrera && peticion.getCarrera() != null
				? peticion.getCarrera().trim()
				: null);
		empleado.setCentroEstudios(nivelConCarrera && peticion.getCentroEstudios() != null
				? peticion.getCentroEstudios().trim()
				: null);
		List<AsignacionEmpleado> asignaciones = new ArrayList<>();
		if (peticion.getAsignaciones() != null) {
			for (AsignacionEmpleadoDTO asignacionDTO : peticion.getAsignaciones()) {
				AsignacionEmpleado asignacion = new AsignacionEmpleado();
				asignacion.setConcepto(asignacionDTO.getConcepto().trim());
				asignacion.setMonto(asignacionDTO.getMonto());
				asignaciones.add(asignacion);
			}
		}
		empleado.setAsignaciones(asignaciones);

		if (peticion.getIdTurno() != null) {
			Turno turno = turnoRepository.findById(peticion.getIdTurno())
					.orElseThrow(() -> new RecursoNoEncontradoException("El turno indicado no existe"));
			empleado.setTurno(turno);
		} else {
			empleado.setTurno(null);
		}
	}

	private void validarDatosAdicionales(EmpleadoRequestDTO peticion) {
		// Máximo de 4 bonos/asignaciones por colaborador
		if (peticion.getAsignaciones() != null && peticion.getAsignaciones().size() > 4) {
			throw new GescolabHR.Backend.exception.ReglaNegocioException(
					"Puede agregar un máximo de 4 bonos por colaborador");
		}
		// Al elegir AFP debe indicar la administradora (Habitat, Integra, Prima o Profuturo)
		if ("AFP".equals(peticion.getSistemaPensiones())) {
			String afp = peticion.getFondoPensiones();
			if (afp == null || afp.isBlank()) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"Debe seleccionar la AFP al elegir el sistema de pensiones AFP");
			}
			if (!AFP_VALIDAS.contains(afp.trim().toUpperCase())) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"La AFP debe ser Habitat, Integra, Prima o Profuturo");
			}
		}
		// El colaborador debe tener al menos 18 años cumplidos a la fecha actual
		if (peticion.getFechaNacimiento() != null
				&& peticion.getFechaNacimiento().isAfter(LocalDate.now().minusYears(18))) {
			throw new GescolabHR.Backend.exception.ReglaNegocioException(
					"El colaborador debe tener al menos 18 años");
		}
		// Carrera y centro de estudios solo aplican a niveles técnicos, universitarios o de posgrado
		if (requiereCarrera(peticion.getNivelEducativo())) {
			if (peticion.getCarrera() == null || peticion.getCarrera().isBlank()) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"La carrera es obligatoria para el nivel educativo seleccionado");
			}
			if (peticion.getCentroEstudios() == null || peticion.getCentroEstudios().isBlank()) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"El centro de estudios es obligatorio para el nivel educativo seleccionado");
			}
		}
		if (peticion.isAsignacionFamiliar()) {
			if (peticion.getNumeroBeneficiarios() == null || peticion.getNumeroBeneficiarios() < 1) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"Indique al menos un beneficiario cuando aplica asignación familiar");
			}
			if (peticion.getDependientes() == null
					|| peticion.getDependientes().size() != peticion.getNumeroBeneficiarios()) {
				throw new GescolabHR.Backend.exception.ReglaNegocioException(
						"Registre los datos de cada hijo según el número de beneficiarios indicado");
			}
		}
	}

	private boolean requiereCarrera(String nivelEducativo) {
		return "TECNICO".equals(nivelEducativo) || "UNIVERSITARIO".equals(nivelEducativo)
				|| "POSGRADO".equals(nivelEducativo);
	}

	private Empleado buscarEmpleado(Long id) {
		return empleadoRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado con id " + id));
	}

	private String normalizar(String buscar) {
		return buscar == null || buscar.isBlank() ? null : buscar.trim();
	}

	public EmpleadoResponseDTO convertir(Empleado empleado, boolean conArchivos) {
		Turno turno = empleado.getTurno();
		int antiguedadMeses = (int) ChronoUnit.MONTHS.between(empleado.getFechaIngreso(), LocalDate.now());
		List<AsignacionEmpleadoDTO> asignaciones = empleado.getAsignaciones().stream()
				.map(asignacion -> {
					AsignacionEmpleadoDTO dto = new AsignacionEmpleadoDTO();
					dto.setConcepto(asignacion.getConcepto());
					dto.setMonto(asignacion.getMonto());
					return dto;
				}).toList();
		List<DependienteDTO> dependientes = empleado.getDependientes().stream()
				.map(dependiente -> {
					DependienteDTO dto = new DependienteDTO();
					dto.setTipoDocumento(dependiente.getTipoDocumento());
					dto.setNumeroDocumento(dependiente.getNumeroDocumento());
					dto.setNombres(dependiente.getNombres());
					dto.setApellidos(dependiente.getApellidos());
					dto.setNombreArchivoDni(dependiente.getNombreArchivoDni());
					dto.setArchivoDniBase64(conArchivos ? dependiente.getArchivoDniBase64() : null);
					return dto;
				}).toList();
		return new EmpleadoResponseDTO(
				empleado.getId(),
				empleado.getDni(),
				empleado.getNombres(),
				empleado.getApellidos(),
				empleado.obtenerNombreCompleto(),
				empleado.getCorreo(),
				empleado.getCargo().getDepartamento().getNombre(),
				empleado.getCargo().getNombre(),
				empleado.getFechaIngreso(),
				empleado.getEstado().name(),
				empleado.getRol().name(),
				empleado.getCargo().getSueldoBase(),
				empleado.getCargo().getNivel().name(),
				turno != null ? turno.getId() : null,
				turno != null ? turno.getNombre() : null,
				turno != null ? turno.getHoraEntrada() : null,
				turno != null ? turno.getHoraSalida() : null,
				turno != null ? turno.getHoraRefrigerio() : null,
				turno != null ? turno.getModalidad() : null,
				turno != null ? new java.util.LinkedHashSet<>(turno.getDiasDescanso()) : java.util.Set.of(),
				empleado.getSaldoVacaciones(),
				antiguedadMeses,
				empleado.isDebeCambiarContrasena(),
				empleado.getFechaNacimiento(),
				empleado.getSexo(),
				empleado.getNacionalidad(),
				empleado.getEstadoCivil(),
				empleado.getDireccion(),
				empleado.getTelefono(),
				empleado.getRemuneracionBasica(),
				asignaciones,
				empleado.getPeriodicidadPago(),
				empleado.getEntidadBancaria(),
				empleado.getCuentaBancaria(),
				empleado.getCci(),
				empleado.getSistemaPensiones(),
				empleado.getFondoPensiones(),
				empleado.getTipoSeguro(),
				empleado.getPolizaSeguro(),
				empleado.isAsignacionFamiliar(),
				empleado.getNumeroBeneficiarios(),
				empleado.getContactoEmergencia(),
				empleado.getParentescoEmergencia(),
				empleado.getTelefonoEmergencia(),
				empleado.getNivelEducativo(),
				empleado.getCarrera(),
				empleado.getCentroEstudios(),
				dependientes);
	}
}
