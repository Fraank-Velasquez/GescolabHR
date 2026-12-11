package GescolabHR.Backend.service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.AsistenciaResponseDTO;
import GescolabHR.Backend.dto.JornadaActualDTO;
import GescolabHR.Backend.dto.JustificacionAsistenciaDTO;
import GescolabHR.Backend.dto.ResumenAsistenciaEmpleadoDTO;
import GescolabHR.Backend.dto.ResumenAsistenciaGlobalDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.Asistencia;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.model.MetodoMarcacion;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.model.TipoJustificacion;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;

// Aplica las reglas de puntualidad, horas efectivas y auditoría de marcaciones
@Service
public class AsistenciaService {

	// Tolerancia en minutos antes de considerar tardanza (TOLERANCIA_TARDANZA_MIN desde .env)
	private static final LocalTime HORA_INICIO_JORNADA = LocalTime.of(8, 0);
	private static final LocalTime HORA_FIN_JORNADA = LocalTime.of(17, 0);
	private static final int MINUTOS_JORNADA = 480;

	private final AsistenciaRepository asistenciaRepository;
	private final EmpleadoRepository empleadoRepository;
	private final ApplicationEventPublisher publicadorEventos;
	private final int toleranciaMinutos;

	public AsistenciaService(AsistenciaRepository asistenciaRepository,
			EmpleadoRepository empleadoRepository,
			ApplicationEventPublisher publicadorEventos,
			@Value("${asistencia.tolerancia-minutos:5}") int toleranciaMinutos) {
		this.asistenciaRepository = asistenciaRepository;
		this.empleadoRepository = empleadoRepository;
		this.publicadorEventos = publicadorEventos;
		this.toleranciaMinutos = toleranciaMinutos;
	}

	@Transactional(readOnly = true)
	public Page<AsistenciaResponseDTO> listar(LocalDate fecha, LocalDate fechaDesde, LocalDate fechaHasta, Long departamentoId, String estado,
			String buscar, Pageable pageable) {
		if ("DIA_DESCANSO".equals(estado)) {
			return listarDiasDescanso(fecha == null ? LocalDate.now() : fecha,
					departamentoId, normalizar(buscar), pageable);
		}
		EstadoAsistencia estadoEnum = estado == null || estado.isBlank() ? null : EstadoAsistencia.valueOf(estado);
		Page<Asistencia> resultado;
		if (fecha != null) {
			resultado = asistenciaRepository.buscarPorFecha(fecha, departamentoId, estadoEnum, normalizar(buscar), pageable);
		} else if (fechaDesde != null && fechaHasta != null) {
			resultado = asistenciaRepository.buscarPorRango(fechaDesde, fechaHasta, departamentoId, estadoEnum, normalizar(buscar), pageable);
		} else {
			resultado = asistenciaRepository.findAll(pageable).map(a -> a);
		}
		return resultado.map(this::convertir);
	}

	@Transactional(readOnly = true)
	public ResumenAsistenciaGlobalDTO obtenerResumenGlobal(LocalDate fecha, LocalDate fechaDesde, LocalDate fechaHasta) {
		long puntuales;
		long tardanzas;
		long ausentes;
		long sinRegistro;
		if (fechaDesde != null && fechaHasta != null) {
			puntuales = asistenciaRepository.contarEntreFechas(fechaDesde, fechaHasta, EstadoAsistencia.PUNTUAL);
			tardanzas = asistenciaRepository.contarEntreFechas(fechaDesde, fechaHasta, EstadoAsistencia.TARDANZA);
			ausentes = asistenciaRepository.contarEntreFechas(fechaDesde, fechaHasta, EstadoAsistencia.AUSENTE);
			sinRegistro = asistenciaRepository.contarEntreFechas(fechaDesde, fechaHasta, EstadoAsistencia.SIN_REGISTRO);
		} else {
			puntuales = asistenciaRepository.contarPorFechaYEstado(fecha, EstadoAsistencia.PUNTUAL);
			tardanzas = asistenciaRepository.contarPorFechaYEstado(fecha, EstadoAsistencia.TARDANZA);
			ausentes = asistenciaRepository.contarPorFechaYEstado(fecha, EstadoAsistencia.AUSENTE);
			sinRegistro = asistenciaRepository.contarPorFechaYEstado(fecha, EstadoAsistencia.SIN_REGISTRO);
		}
		long sinJustificar = tardanzas;

		long presentes = puntuales + tardanzas + ausentes;
		double porcentaje = presentes == 0 ? 0 : Math.round((puntuales * 1000.0) / presentes) / 10.0;

		return new ResumenAsistenciaGlobalDTO(puntuales, tardanzas, ausentes, sinRegistro,
				sinJustificar, porcentaje);
	}

	// Marca la entrada del día y clasifica PUNTUAL o TARDANZA según el turno
	@Transactional
	public AsistenciaResponseDTO marcarEntrada(Long idEmpleado, MetodoMarcacion metodo) {
		Empleado empleado = buscarEmpleado(idEmpleado);
		LocalDate hoy = LocalDate.now();

		if (empleado.getTurno() != null
				&& empleado.getTurno().getDiasDescanso().contains(hoy.getDayOfWeek())) {
			throw new ReglaNegocioException("Hoy es día de descanso según su horario asignado");
		}

		Asistencia asistencia = asistenciaRepository.findByEmpleadoIdAndFecha(idEmpleado, hoy).orElse(null);
		if (asistencia != null && asistencia.getHoraEntrada() != null) {
			throw new ReglaNegocioException("Ya registró su entrada el día de hoy");
		}
		if (asistencia != null && asistencia.getEstado() != EstadoAsistencia.AUSENTE) {
			throw new ReglaNegocioException("Ya existe un registro de asistencia para el día de hoy");
		}
		if (asistencia == null) {
			asistencia = new Asistencia();
			asistencia.setEmpleado(empleado);
			asistencia.setFecha(hoy);
		}
		asistencia.setHoraEntrada(LocalTime.now().withSecond(0).withNano(0));
		asistencia.setMetodo(metodo == null ? MetodoMarcacion.PORTAL_WEB : metodo);
		asistencia.setEstado(clasificarEntrada(asistencia.getHoraEntrada(), empleado.getTurno()));

		return convertir(asistenciaRepository.save(asistencia));
	}

	// Registra la salida; impide salir sin haber marcado entrada antes
	@Transactional
	public AsistenciaResponseDTO marcarSalida(Long idEmpleado) {
		Empleado empleado = buscarEmpleado(idEmpleado);
		LocalDate hoy = LocalDate.now();

		Asistencia asistencia = asistenciaRepository.findByEmpleadoIdAndFecha(idEmpleado, hoy)
				.orElseThrow(() -> new ReglaNegocioException(
						"No puede registrar salida sin haber marcado la entrada"));

		if (asistencia.getHoraEntrada() == null) {
			throw new ReglaNegocioException("No puede registrar salida sin haber marcado la entrada");
		}
		if (asistencia.getHoraSalida() != null) {
			throw new ReglaNegocioException("Ya registró su salida el día de hoy");
		}

		asistencia.setHoraSalida(LocalTime.now().withSecond(0).withNano(0));
		if (asistencia.getEstado() == EstadoAsistencia.EN_CURSO) {
			asistencia.setEstado(EstadoAsistencia.PUNTUAL);
		}

		return convertir(asistenciaRepository.save(asistencia));
	}

	// Pausa de refrigerio sin cerrar la jornada
	@Transactional
	public AsistenciaResponseDTO registrarRefrigerio(Long idEmpleado) {
		buscarEmpleado(idEmpleado);
		LocalDate hoy = LocalDate.now();

		Asistencia asistencia = asistenciaRepository.findByEmpleadoIdAndFecha(idEmpleado, hoy)
				.orElseThrow(() -> new ReglaNegocioException(
						"Debe marcar la entrada antes de registrar un refrigerio"));

		if (asistencia.getHoraEntrada() == null) {
			throw new ReglaNegocioException("Debe marcar la entrada antes de registrar un refrigerio");
		}
		if (asistencia.getHoraSalida() != null) {
			throw new ReglaNegocioException("La jornada del día ya fue cerrada");
		}
		if (asistencia.getHoraRefrigerio() != null) {
			throw new ReglaNegocioException("Ya registró el refrigerio del día de hoy");
		}

		asistencia.setHoraRefrigerio(LocalTime.now().withSecond(0).withNano(0));
		return convertir(asistenciaRepository.save(asistencia));
	}

	@Transactional(readOnly = true)
	public List<AsistenciaResponseDTO> listarPorEmpleado(Long idEmpleado, Integer anio, Integer mes, String estado) {
		EstadoAsistencia estadoEnum = estado == null || estado.isBlank() ? null : EstadoAsistencia.valueOf(estado);
		return asistenciaRepository.buscarPorEmpleado(idEmpleado, anio, mes, estadoEnum).stream()
				.map(this::convertir)
				.toList();
	}

	@Transactional(readOnly = true)
	public ResumenAsistenciaEmpleadoDTO obtenerResumenEmpleado(Long idEmpleado) {
		LocalDate hoy = LocalDate.now();
		int anio = hoy.getYear();
		int mes = hoy.getMonthValue();

		List<Asistencia> delMes = asistenciaRepository.buscarPorEmpleado(idEmpleado, anio, mes, null);
		long asistidos = delMes.stream().filter(a -> a.getHoraEntrada() != null).count();
		long puntuales = delMes.stream().filter(a -> a.getEstado() == EstadoAsistencia.PUNTUAL).count();
		long tardanzas = delMes.stream().filter(a -> a.getEstado() == EstadoAsistencia.TARDANZA).count();

		int diasLaborables = contarDiasLaborables(anio, mes);
		double porcentajeDias = diasLaborables == 0 ? 0 : Math.round((asistidos * 1000.0) / diasLaborables) / 10.0;
		double porcentajePuntualidad = asistidos == 0 ? 100 : Math.round((puntuales * 1000.0) / asistidos) / 10.0;

		long minutosTotales = delMes.stream()
				.filter(a -> a.getHoraEntrada() != null && a.getHoraSalida() != null)
				.mapToLong(a -> Duration.between(a.getHoraEntrada(), a.getHoraSalida()).toMinutes())
				.sum();
		double horas = Math.round((minutosTotales / 60.0) * 10.0) / 10.0;
		return new ResumenAsistenciaEmpleadoDTO(asistidos, porcentajeDias,
				horas + " horas", porcentajePuntualidad, tardanzas);
	}

	// Datos de la tarjeta hero: turno, progreso y última marcación del día
	@Transactional(readOnly = true)
	public JornadaActualDTO obtenerJornadaActual(Long idEmpleado) {
		Empleado empleado = buscarEmpleado(idEmpleado);
		Turno turno = empleado.getTurno();
		LocalTime ahora = LocalTime.now().withSecond(0).withNano(0);

		String nombreTurno = turno != null ? turno.getNombre() : "Turno Mañana";
		LocalTime entrada = turno != null ? turno.getHoraEntrada() : HORA_INICIO_JORNADA;
		LocalTime salida = turno != null ? turno.getHoraSalida() : HORA_FIN_JORNADA;
		LocalTime refrigerio = turno != null ? turno.getHoraRefrigerio() : LocalTime.of(13, 0);
		String modalidad = turno != null ? turno.getModalidad() : "Presencial";

		Asistencia asistenciaHoy = asistenciaRepository
				.findByEmpleadoIdAndFecha(idEmpleado, LocalDate.now()).orElse(null);

		String estadoMarcacion = "SIN_MARCACION";
		LocalTime horaMarcada = null;
		if (asistenciaHoy != null) {
			if (asistenciaHoy.getHoraSalida() != null) {
				estadoMarcacion = "JORNADA_CERRADA";
				horaMarcada = asistenciaHoy.getHoraSalida();
			} else if (asistenciaHoy.getHoraEntrada() != null) {
				estadoMarcacion = "ENTRADA_REGISTRADA";
				horaMarcada = asistenciaHoy.getHoraEntrada();
			} else if (asistenciaHoy.getEstado() == EstadoAsistencia.AUSENTE) {
				estadoMarcacion = "AUSENTE";
			}
		}

		int minutosTrabajados = 0;
		if (asistenciaHoy != null && asistenciaHoy.getHoraEntrada() != null) {
			LocalTime fin = asistenciaHoy.getHoraSalida() != null ? asistenciaHoy.getHoraSalida() : ahora;
			minutosTrabajados = (int) Math.max(0, Duration.between(asistenciaHoy.getHoraEntrada(), fin).toMinutes());
		}

		double porcentaje = Math.min(100, Math.round((minutosTrabajados * 1000.0) / MINUTOS_JORNADA) / 10.0);
		String progreso = String.format("%dh %02dm / %dh %02dm",
				minutosTrabajados / 60, minutosTrabajados % 60,
				MINUTOS_JORNADA / 60, MINUTOS_JORNADA % 60);

		return new JornadaActualDTO(nombreTurno, entrada, salida, refrigerio,
				asistenciaHoy != null ? asistenciaHoy.getHoraRefrigerio() : null, modalidad,
				estadoMarcacion, horaMarcada, progreso, porcentaje, progreso);
	}

	// Justifica una tardanza o falta con tipo, motivo, descripción, evidencia y autor (admin)
	@Transactional
	public AsistenciaResponseDTO justificar(Long id, JustificacionAsistenciaDTO peticion, Long idAdmin,
			String nombreAdmin) {
		Asistencia asistencia = buscarAsistencia(id);
		validarTipoJustificacion(peticion.getTipo());
		if (asistencia.getEstado() != EstadoAsistencia.TARDANZA
				&& asistencia.getEstado() != EstadoAsistencia.AUSENTE) {
			throw new ReglaNegocioException("Solo se pueden justificar tardanzas o faltas");
		}
		aplicarJustificacion(asistencia, peticion, idAdmin, nombreAdmin);
		asistencia.setAuditada(true);
		Asistencia guardada = asistenciaRepository.save(asistencia);
		publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
				guardada.getEmpleado().getId(),
				"Justificación registrada",
				"Tu marcación del " + guardada.getFecha() + " fue justificada por " + nombreAdmin + ".",
				TipoNotificacion.ASISTENCIA,
				"/mi-asistencia",
				"Asistencia",
				guardada.getId()));
		return convertir(guardada);
	}

	// El colaborador justifica sus propias marcaciones; queda registrado como autor
	@Transactional
	public AsistenciaResponseDTO justificarPropia(Long id, Long idEmpleado,
			JustificacionAsistenciaDTO peticion) {
		Asistencia asistencia = buscarAsistencia(id);
		validarTipoJustificacion(peticion.getTipo());
		if (!asistencia.getEmpleado().getId().equals(idEmpleado)) {
			throw new ReglaNegocioException("Solo puede justificar sus propias marcaciones");
		}
		if (asistencia.getEstado() != EstadoAsistencia.TARDANZA
				&& asistencia.getEstado() != EstadoAsistencia.AUSENTE) {
			throw new ReglaNegocioException("Solo se pueden justificar marcaciones con tardanza o falta");
		}
		Empleado autor = buscarEmpleado(idEmpleado);
		aplicarJustificacion(asistencia, peticion, idEmpleado, autor.obtenerNombreCompleto());
		asistencia.setAuditada(false);
		Asistencia guardada = asistenciaRepository.save(asistencia);
		publicadorEventos.publishEvent(NotificacionEvento.paraRol(
				RolUsuario.ROLE_ADMIN_RRHH,
				"Justificación enviada",
				autor.obtenerNombreCompleto() + " justificó su marcación del " + guardada.getFecha() + ".",
				TipoNotificacion.ASISTENCIA,
				"/asistencia",
				"Asistencia",
				guardada.getId()));
		return convertir(guardada);
	}

	private void aplicarJustificacion(Asistencia asistencia, JustificacionAsistenciaDTO peticion,
			Long idAutor, String nombreAutor) {
		asistencia.setTipoJustificacion(TipoJustificacion.valueOf(peticion.getTipo()));
		asistencia.setMotivoJustificacion(peticion.getMotivo());
		asistencia.setDescripcionJustificacion(peticion.getDescripcion());
		asistencia.setEvidenciaRuta(peticion.getEvidenciaRuta());
		asistencia.setJustificadoPorId(idAutor);
		asistencia.setJustificadoPorNombre(nombreAutor);
		asistencia.setFechaJustificacion(java.time.LocalDateTime.now());
		asistencia.setEstado(EstadoAsistencia.JUSTIFICADA);
	}

	private void validarTipoJustificacion(String tipo) {
		try {
			TipoJustificacion.valueOf(tipo);
		} catch (RuntimeException excepcion) {
			throw new ReglaNegocioException("El tipo de justificación no es válido");
		}
	}

	@Transactional
	public AsistenciaResponseDTO auditar(Long id) {
		Asistencia asistencia = buscarAsistencia(id);
		asistencia.setAuditada(true);
		Asistencia guardada = asistenciaRepository.save(asistencia);
		publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
				guardada.getEmpleado().getId(),
				"Justificación aprobada",
				"Tu justificación del " + guardada.getFecha() + " fue validada por RR.HH.",
				TipoNotificacion.ASISTENCIA,
				"/mi-asistencia",
				"Asistencia",
				guardada.getId()));
		return convertir(guardada);
	}

	// Decide PUNTUAL o TARDANZA comparando la hora contra el turno asignado
	private EstadoAsistencia clasificarEntrada(LocalTime horaEntrada, Turno turno) {
		LocalTime limite = (turno != null ? turno.getHoraEntrada() : HORA_INICIO_JORNADA)
				.plusMinutes(toleranciaMinutos);
		return horaEntrada.isAfter(limite) ? EstadoAsistencia.TARDANZA : EstadoAsistencia.PUNTUAL;
	}

	private int contarDiasLaborables(int anio, int mes) {
		YearMonth mesCompleto = YearMonth.of(anio, mes);
		int laborables = 0;
		for (int dia = 1; dia <= mesCompleto.lengthOfMonth(); dia++) {
			LocalDate fecha = mesCompleto.atDay(dia);
			if (fecha.getDayOfWeek().getValue() <= 5) {
				laborables++;
			}
		}
		return laborables;
	}

	private Empleado buscarEmpleado(Long id) {
		return empleadoRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado con id " + id));
	}

	private Asistencia buscarAsistencia(Long id) {
		return asistenciaRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Marcación no encontrada con id " + id));
	}

	private String normalizar(String buscar) {
		return buscar == null || buscar.isBlank() ? null : buscar.trim();
	}

	@Transactional(readOnly = true)
	public Page<AsistenciaResponseDTO> listarDiasDescanso(LocalDate fecha, Long departamentoId,
			String buscar, Pageable pageable) {
		String termino = buscar == null ? null : buscar.toLowerCase(Locale.ROOT);
		List<AsistenciaResponseDTO> resultados = empleadoRepository.findByEstado(
						GescolabHR.Backend.model.EstadoEmpleado.ACTIVO).stream()
				.filter(empleado -> empleado.getTurno() != null
						&& empleado.getTurno().getDiasDescanso().contains(fecha.getDayOfWeek()))
				.filter(empleado -> departamentoId == null
						|| empleado.getCargo().getDepartamento().getId().equals(departamentoId))
				.filter(empleado -> termino == null
						|| empleado.obtenerNombreCompleto().toLowerCase(Locale.ROOT).contains(termino)
						|| empleado.getDni().toLowerCase(Locale.ROOT).contains(termino)
						|| empleado.getCargo().getNombre().toLowerCase(Locale.ROOT).contains(termino))
				.map(empleado -> new AsistenciaResponseDTO(
						empleado.getId(),
						empleado.getId(),
						empleado.obtenerNombreCompleto(),
						empleado.getCargo().getNombre(),
						empleado.getDni(),
						empleado.getCargo().getDepartamento().getNombre(),
						fecha,
						null,
						null,
						null,
						"—",
						"—",
						"DIA_DESCANSO",
						null,
						false,
						null,
						null,
						null,
						null,
						null,
						null))
				.sorted(Comparator.comparing(AsistenciaResponseDTO::getNombreColaborador,
						String.CASE_INSENSITIVE_ORDER))
				.toList();

		int inicio = (int) Math.min(pageable.getOffset(), resultados.size());
		int fin = Math.min(inicio + pageable.getPageSize(), resultados.size());
		return new PageImpl<>(new ArrayList<>(resultados.subList(inicio, fin)), pageable, resultados.size());
	}

	private AsistenciaResponseDTO convertir(Asistencia asistencia) {
		Empleado empleado = asistencia.getEmpleado();
		return new AsistenciaResponseDTO(
				asistencia.getId(),
				empleado.getId(),
				empleado.obtenerNombreCompleto(),
				empleado.getCargo().getNombre(),
				empleado.getDni(),
				empleado.getCargo().getDepartamento().getNombre(),
				asistencia.getFecha(),
				asistencia.getHoraEntrada(),
				asistencia.getHoraSalida(),
				asistencia.getHoraRefrigerio(),
				asistencia.calcularHorasEfectivas(),
				asistencia.getMetodo().name(),
				asistencia.getEstado().name(),
				asistencia.getMotivoJustificacion(),
				asistencia.getAuditada(),
				asistencia.getTipoJustificacion() != null ? asistencia.getTipoJustificacion().name() : null,
				asistencia.getDescripcionJustificacion(),
				asistencia.getEvidenciaRuta(),
				asistencia.getJustificadoPorId(),
				asistencia.getJustificadoPorNombre(),
				asistencia.getFechaJustificacion());
	}
}
