package GescolabHR.Backend.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.ContadoresSolicitudesDTO;
import GescolabHR.Backend.dto.ResumenSolicitudesDTO;
import GescolabHR.Backend.dto.SolicitudAusenciaRequestDTO;
import GescolabHR.Backend.dto.SolicitudAusenciaResponseDTO;
import GescolabHR.Backend.dto.SubtipoSolicitudDTO;
import GescolabHR.Backend.dto.VacacionesDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoSolicitud;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudAusencia;
import GescolabHR.Backend.model.SubtipoSolicitud;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.model.TipoSolicitud;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.repository.SubtipoSolicitudRepository;

// Controla el ciclo de vida de solicitudes y el saldo vacacional disponible
@Service
public class SolicitudAusenciaService {

	private final SolicitudAusenciaRepository solicitudRepository;
	private final EmpleadoRepository empleadoRepository;
	private final AsistenciaRepository asistenciaRepository;
	private final SubtipoSolicitudRepository subtipoRepository;
	private final VacacionesServicio vacacionesServicio;
	private final ApplicationEventPublisher publicadorEventos;

	public SolicitudAusenciaService(SolicitudAusenciaRepository solicitudRepository,
			EmpleadoRepository empleadoRepository,
			AsistenciaRepository asistenciaRepository,
			SubtipoSolicitudRepository subtipoRepository,
			VacacionesServicio vacacionesServicio,
			ApplicationEventPublisher publicadorEventos) {
		this.solicitudRepository = solicitudRepository;
		this.empleadoRepository = empleadoRepository;
		this.asistenciaRepository = asistenciaRepository;
		this.subtipoRepository = subtipoRepository;
		this.vacacionesServicio = vacacionesServicio;
		this.publicadorEventos = publicadorEventos;
	}

	@Transactional(readOnly = true)
	public Page<SolicitudAusenciaResponseDTO> listar(String estado, String tipo, Long departamentoId,
			String buscar, Pageable pageable) {
		EstadoSolicitud estadoEnum = estado == null || estado.isBlank() ? null : EstadoSolicitud.valueOf(estado);
		TipoSolicitud tipoEnum = tipo == null || tipo.isBlank() ? null : TipoSolicitud.valueOf(tipo);
		return solicitudRepository.buscar(estadoEnum, tipoEnum, departamentoId, normalizar(buscar), pageable)
				.map(this::convertir);
	}

	@Transactional(readOnly = true)
	public ContadoresSolicitudesDTO obtenerContadores() {
		return new ContadoresSolicitudesDTO(
				solicitudRepository.contarPorEstado(EstadoSolicitud.PENDIENTE),
				solicitudRepository.contarPorEstado(EstadoSolicitud.APROBADA),
				solicitudRepository.contarPorEstado(EstadoSolicitud.RECHAZADA),
				solicitudRepository.contarTodas());
	}

	@Transactional(readOnly = true)
	public ResumenSolicitudesDTO obtenerResumen() {
		long pendientes = solicitudRepository.contarPorEstado(EstadoSolicitud.PENDIENTE);
		long fueraHoy = solicitudRepository.contarFueraHoy(LocalDate.now());
		return new ResumenSolicitudesDTO(pendientes, fueraHoy);
	}

	@Transactional(readOnly = true)
	public List<SolicitudAusenciaResponseDTO> listarPorEmpleado(Long idEmpleado) {
		return solicitudRepository.findByEmpleadoIdOrderByFechaInicioDesc(idEmpleado).stream()
				.map(this::convertir)
				.toList();
	}

	// Subtipos activos para la cascada tipo → subtipo → sub-subtipo
	@Transactional(readOnly = true)
	public List<SubtipoSolicitudDTO> listarSubtipos(TipoSolicitud tipo, Long idSubtipoPadre) {
		List<SubtipoSolicitud> subtipos = idSubtipoPadre != null
				? subtipoRepository.findBySubtipoPadreIdAndActivoTrueOrderByNombre(idSubtipoPadre)
				: subtipoRepository.findByTipoAndActivoTrueAndSubtipoPadreIsNullOrderByNombre(tipo);
		return subtipos.stream()
				.map(s -> new SubtipoSolicitudDTO(s.getId(), s.getNombre(),
						s.getSubtipoPadre() != null ? s.getSubtipoPadre().getId() : null))
				.toList();
	}

	// Estado vacacional del colaborador para el panel y las validaciones
	@Transactional(readOnly = true)
	public VacacionesDTO obtenerVacaciones(Long idEmpleado) {
		return vacacionesServicio.calcular(idEmpleado);
	}

	// Valida fechas, subtipos, solapamientos y saldo vacacional antes de registrar
	@Transactional
	public SolicitudAusenciaResponseDTO crear(SolicitudAusenciaRequestDTO peticion, Long idSolicitante) {
		TipoSolicitud tipo = TipoSolicitud.valueOf(peticion.getTipo());
		if (tipo == TipoSolicitud.DESCANSO_MEDICO
				&& (peticion.getEvidenciaRuta() == null || peticion.getEvidenciaRuta().isBlank())) {
			throw new ReglaNegocioException("Debe adjuntar evidencia PDF para una solicitud por descanso médico");
		}

		Long idEmpleado = peticion.getIdEmpleado() != null ? peticion.getIdEmpleado() : idSolicitante;
		Empleado empleado = empleadoRepository.findById(idEmpleado)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));

		if (peticion.getFechaFin().isBefore(peticion.getFechaInicio())) {
			throw new ReglaNegocioException("La fecha fin debe ser mayor o igual a la fecha inicio");
		}

		if (peticion.getFechaInicio().isBefore(LocalDate.now())) {
			throw new ReglaNegocioException("La fecha de inicio no puede ser anterior a la fecha actual");
		}

		int dias = (int) (ChronoUnit.DAYS.between(peticion.getFechaInicio(), peticion.getFechaFin()) + 1);
		if (dias <= 0) {
			throw new ReglaNegocioException("El periodo de la solicitud debe incluir al menos un día");
		}

		boolean existeSolapamiento = solicitudRepository.findByEmpleadoIdOrderByFechaInicioDesc(idEmpleado).stream()
				.filter(s -> s.getEstado() != EstadoSolicitud.RECHAZADA)
				.anyMatch(s -> !peticion.getFechaFin().isBefore(s.getFechaInicio())
						&& !peticion.getFechaInicio().isAfter(s.getFechaFin()));
		if (existeSolapamiento) {
			throw new ReglaNegocioException(
					"El colaborador ya tiene una solicitud pendiente o aprobada en el periodo indicado");
		}

		if (tipo == TipoSolicitud.VACACIONES) {
			validarSaldoVacacional(empleado, dias);
		}

		SolicitudAusencia solicitud = new SolicitudAusencia();
		solicitud.setEmpleado(empleado);
		solicitud.setTipo(tipo);
		solicitud.setSubtipo(obtenerSubtipo(peticion.getIdSubtipo(), tipo));
		solicitud.setSubSubtipo(obtenerSubtipo(peticion.getIdSubSubtipo(), tipo));
		solicitud.setDescripcion(peticion.getDescripcion());
		solicitud.setEvidenciaRuta(peticion.getEvidenciaRuta());
		solicitud.setFechaInicio(peticion.getFechaInicio());
		solicitud.setFechaFin(peticion.getFechaFin());
		solicitud.setDias(dias);
		solicitud.setMotivo(peticion.getMotivo());
		solicitud.setEstado(EstadoSolicitud.PENDIENTE);

		SolicitudAusencia guardada = solicitudRepository.save(solicitud);
		publicadorEventos.publishEvent(NotificacionEvento.paraRol(
				RolUsuario.ROLE_ADMIN_RRHH,
				"Nueva solicitud registrada",
				empleado.obtenerNombreCompleto() + " solicitó " + dias + " día(s) de " + tipo.name().toLowerCase().replace('_', ' '),
				TipoNotificacion.SOLICITUD,
				"/vacaciones",
				"SolicitudAusencia",
				guardada.getId()));
		return convertir(guardada);
	}

	// Solo aprueba si el saldo aún cubre los días solicitados (revalida contra carrera)
	@Transactional
	public SolicitudAusenciaResponseDTO aprobar(Long id, String observacion) {
		SolicitudAusencia solicitud = buscarSolicitud(id);
		if (solicitud.getEstado() != EstadoSolicitud.PENDIENTE) {
			throw new ReglaNegocioException("Solo se pueden aprobar solicitudes pendientes");
		}

		if (solicitud.getTipo() == TipoSolicitud.VACACIONES) {
			validarSaldoVacacional(solicitud.getEmpleado(), solicitud.getDias());
		}

		solicitud.setEstado(EstadoSolicitud.APROBADA);
		solicitud.setObservacionResolucion(observacion);
		SolicitudAusencia guardada = solicitudRepository.save(solicitud);

		if (guardada.getTipo() == TipoSolicitud.VACACIONES) {
			vacacionesServicio.sincronizarSaldo(guardada.getEmpleado().getId());
		}
		String detalleObs = observacion != null && !observacion.isBlank() ? " Observación: " + observacion : "";
		publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
				guardada.getEmpleado().getId(),
				"Solicitud aprobada",
				"Tu solicitud del " + formatearFecha(guardada.getFechaInicio()) + " fue aprobada." + detalleObs,
				TipoNotificacion.APROBACION,
				"/mis-vacaciones",
				"SolicitudAusencia",
				guardada.getId()));
		return convertir(guardada);
	}

	@Transactional
	public SolicitudAusenciaResponseDTO rechazar(Long id, String observacion) {
		SolicitudAusencia solicitud = buscarSolicitud(id);
		if (solicitud.getEstado() != EstadoSolicitud.PENDIENTE) {
			throw new ReglaNegocioException("Solo se pueden rechazar solicitudes pendientes");
		}
		solicitud.setEstado(EstadoSolicitud.RECHAZADA);
		solicitud.setObservacionResolucion(observacion);
		SolicitudAusencia guardada = solicitudRepository.save(solicitud);
		String detalleObs = observacion != null && !observacion.isBlank() ? " Motivo: " + observacion : "";
		publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
				guardada.getEmpleado().getId(),
				"Solicitud rechazada",
				"Tu solicitud del " + formatearFecha(guardada.getFechaInicio()) + " fue rechazada." + detalleObs,
				TipoNotificacion.APROBACION,
				"/mis-vacaciones",
				"SolicitudAusencia",
				guardada.getId()));
		return convertir(guardada);
	}

	private SolicitudAusencia buscarSolicitud(Long id) {
		return solicitudRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Solicitud no encontrada con id " + id));
	}

	// Reglas de vacaciones: antigüedad mínima y saldo suficiente
	private void validarSaldoVacacional(Empleado empleado, int dias) {
		VacacionesDTO vacaciones = vacacionesServicio.calcular(empleado);
		if (vacaciones.getAntiguedadMeses() < 12) {
			throw new ReglaNegocioException(
					"Aún no puede solicitar vacaciones: requiere 12 meses de antigüedad (tiene "
							+ vacaciones.getAntiguedadMeses() + " meses)");
		}
		if (empleado.getEstado() != GescolabHR.Backend.model.EstadoEmpleado.ACTIVO) {
			throw new ReglaNegocioException("Solo los colaboradores activos pueden solicitar vacaciones");
		}
		if (BigDecimal.valueOf(dias).compareTo(vacaciones.getSaldo()) > 0) {
			throw new ReglaNegocioException(
					"Los días solicitados (" + dias + ") superan el saldo disponible ("
							+ vacaciones.getSaldo().toPlainString() + " días)");
		}
	}

	private SubtipoSolicitud obtenerSubtipo(Long idSubtipo, TipoSolicitud tipo) {
		if (idSubtipo == null) {
			return null;
		}
		SubtipoSolicitud subtipo = subtipoRepository.findById(idSubtipo)
				.orElseThrow(() -> new RecursoNoEncontradoException("El subtipo indicado no existe"));
		if (subtipo.getTipo() != tipo) {
			throw new ReglaNegocioException("El subtipo no corresponde al tipo de solicitud");
		}
		return subtipo;
	}

	private String normalizar(String buscar) {
		return buscar == null || buscar.isBlank() ? null : buscar.trim();
	}

	private SolicitudAusenciaResponseDTO convertir(SolicitudAusencia solicitud) {
		Empleado empleado = solicitud.getEmpleado();
		String periodo = solicitud.getFechaInicio().equals(solicitud.getFechaFin())
				? formatearFecha(solicitud.getFechaInicio())
				: formatearFecha(solicitud.getFechaInicio()) + " - " + formatearFecha(solicitud.getFechaFin());
		BigDecimal saldoRestante = null;
		if (solicitud.getTipo() == TipoSolicitud.VACACIONES) {
			BigDecimal saldo = vacacionesServicio.calcular(empleado).getSaldo();
			int diasSolicitados = solicitud.getDias() == null ? 0 : solicitud.getDias();
			// El saldo vivo ya descuenta las aprobadas; solo el pendiente se descuenta aquí
			saldoRestante = solicitud.getEstado() == EstadoSolicitud.PENDIENTE
					? saldo.subtract(BigDecimal.valueOf(diasSolicitados)).max(BigDecimal.ZERO)
					: saldo;
		}

		return new SolicitudAusenciaResponseDTO(
				solicitud.getId(),
				empleado.getId(),
				empleado.obtenerNombreCompleto(),
				empleado.getCargo().getNombre(),
				empleado.getCargo().getDepartamento().getNombre(),
				solicitud.getTipo().name(),
				solicitud.getSubtipo() != null ? solicitud.getSubtipo().getNombre() : null,
				solicitud.getSubSubtipo() != null ? solicitud.getSubSubtipo().getNombre() : null,
				solicitud.getDescripcion(),
				solicitud.getEvidenciaRuta(),
				solicitud.getFechaInicio(),
				solicitud.getFechaFin(),
				periodo,
				solicitud.getDias(),
				solicitud.getMotivo(),
				solicitud.getEstado().name(),
				solicitud.getObservacionResolucion(),
				saldoRestante);
	}

	private String formatearFecha(LocalDate fecha) {
		return String.format("%02d %s %d", fecha.getDayOfMonth(),
				mesEnEspanol(fecha.getMonthValue()), fecha.getYear());
	}

	private String mesEnEspanol(int mes) {
		String[] meses = { "Ene", "Feb", "Mar", "Abr", "May", "Jun",
				"Jul", "Ago", "Set", "Oct", "Nov", "Dic" };
		return meses[mes - 1];
	}
}
