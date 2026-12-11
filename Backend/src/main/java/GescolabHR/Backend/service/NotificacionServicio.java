package GescolabHR.Backend.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import GescolabHR.Backend.dto.NotificacionResponseDTO;
import GescolabHR.Backend.dto.PaginaNotificacionesDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.Notificacion;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.NotificacionRepository;

// Gestiona el envío asíncrono, consulta y lectura de notificaciones in-app
@Service
public class NotificacionServicio {

	private static final Logger LOGGER = LoggerFactory.getLogger(NotificacionServicio.class);

	private final NotificacionRepository notificacionRepository;
	private final EmpleadoRepository empleadoRepository;

	public NotificacionServicio(NotificacionRepository notificacionRepository,
			EmpleadoRepository empleadoRepository) {
		this.notificacionRepository = notificacionRepository;
		this.empleadoRepository = empleadoRepository;
	}

	// Escucha eventos tras el commit principal para emitir avisos sin bloquear la petición
	@Async
	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void procesarEvento(NotificacionEvento evento) {
		try {
			if (evento.getIdUsuarioDestino() != null) {
				crearParaUsuario(evento.getIdUsuarioDestino(), evento);
			} else if (evento.getRolDestino() != null) {
				crearParaRol(evento.getRolDestino(), evento);
			}
		} catch (RuntimeException excepcion) {
			LOGGER.warn("No se pudo emitir la notificación '{}': {}", evento.getTitulo(), excepcion.getMessage());
		}
	}

	@Transactional
	public void crearParaUsuario(Long idUsuario, NotificacionEvento evento) {
		Empleado destinatario = empleadoRepository.findById(idUsuario).orElse(null);
		if (destinatario == null || destinatario.getEstado() == EstadoEmpleado.INACTIVO) {
			return;
		}
		guardarNotificacion(destinatario, evento);
	}

	@Transactional
	public void crearParaRol(RolUsuario rol, NotificacionEvento evento) {
		List<Empleado> destinatarios = empleadoRepository.findByRolAndEstado(rol, EstadoEmpleado.ACTIVO);
		for (Empleado destinatario : destinatarios) {
			guardarNotificacion(destinatario, evento);
		}
	}

	@Transactional(readOnly = true)
	public PaginaNotificacionesDTO listar(Long idEmpleado, boolean soloNoLeidas, String tipo,
			String buscar, Pageable pageable) {
		TipoNotificacion tipoEnum = null;
		if (tipo != null && !tipo.isBlank()) {
			try {
				tipoEnum = TipoNotificacion.valueOf(tipo.trim().toUpperCase());
			} catch (IllegalArgumentException ex) {
				throw new ReglaNegocioException("El tipo de notificación indicado no es válido");
			}
		}
		Page<NotificacionResponseDTO> pagina = notificacionRepository
				.buscarPorUsuario(idEmpleado, soloNoLeidas, tipoEnum, normalizar(buscar), pageable)
				.map(this::convertir);
		long noLeidas = notificacionRepository.countByUsuarioIdAndLeidaFalse(idEmpleado);
		return new PaginaNotificacionesDTO(
				pagina.getContent(),
				pagina.getNumber(),
				pagina.getSize(),
				pagina.getTotalElements(),
				pagina.getTotalPages(),
				noLeidas);
	}

	@Transactional
	public NotificacionResponseDTO marcarComoLeida(Long id, Long idEmpleado) {
		Notificacion notificacion = notificacionRepository.findByIdAndUsuarioId(id, idEmpleado)
				.orElseThrow(() -> new RecursoNoEncontradoException("Notificación no encontrada"));
		if (!Boolean.TRUE.equals(notificacion.getLeida())) {
			notificacion.setLeida(true);
			notificacion = notificacionRepository.save(notificacion);
		}
		return convertir(notificacion);
	}

	@Transactional
	public int marcarTodasComoLeidas(Long idEmpleado) {
		return notificacionRepository.marcarTodasComoLeidas(idEmpleado);
	}

	// Retira las contraseñas temporales vencidas aunque la purga programada aún no haya corrido
	@Scheduled(fixedDelay = 3_600_000)
	@Transactional
	public void purgarContrasenasExpiradas() {
		int purgadas = notificacionRepository.purgarContrasenasExpiradas(LocalDateTime.now());
		if (purgadas > 0) {
			LOGGER.info("Se purgaron {} contraseñas temporales vencidas en notificaciones", purgadas);
		}
	}

	private void guardarNotificacion(Empleado destinatario, NotificacionEvento evento) {
		Notificacion notificacion = new Notificacion();
		notificacion.setUsuario(destinatario);
		notificacion.setTitulo(evento.getTitulo());
		notificacion.setMensaje(evento.getMensaje());
		notificacion.setTipo(evento.getTipo());
		notificacion.setLeida(false);
		notificacion.setFecha(LocalDateTime.now());
		notificacion.setRutaDestino(evento.getRutaDestino());
		notificacion.setEntidadRef(evento.getEntidadRef());
		notificacion.setIdRef(evento.getIdRef());
		if (evento.getContrasenaTemporal() != null) {
			notificacion.setContrasenaTemporal(evento.getContrasenaTemporal());
			notificacion.setContrasenaExpira(LocalDateTime.now().plusHours(24));
		}
		notificacionRepository.save(notificacion);
	}

	private String normalizar(String buscar) {
		return buscar == null || buscar.isBlank() ? null : buscar.trim();
	}

	private NotificacionResponseDTO convertir(Notificacion n) {
		boolean contrasenaVencida = n.getContrasenaExpira() != null
				&& n.getContrasenaExpira().isBefore(LocalDateTime.now());
		return new NotificacionResponseDTO(
				n.getId(),
				n.getTitulo(),
				n.getMensaje(),
				n.getTipo().name(),
				n.getLeida(),
				n.getFecha(),
				n.getRutaDestino(),
				n.getEntidadRef(),
				n.getIdRef(),
				contrasenaVencida ? null : n.getContrasenaTemporal(),
				contrasenaVencida ? null : n.getContrasenaExpira());
	}
}
