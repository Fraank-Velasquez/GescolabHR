package GescolabHR.Backend.service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.SolicitudRestablecimientoResponseDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoSolicitudRestablecimiento;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudRestablecimientoContrasena;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudRestablecimientoContrasenaRepository;

// Ciclo de vida de las solicitudes de restablecimiento: RR. HH. pide, TI ejecuta o rechaza
@Service
public class SolicitudRestablecimientoService {

	private static final String MAYUSCULAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
	private static final String DIGITOS = "0123456789";
	private static final String RESTO = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
	private static final SecureRandom ALEATORIO = new SecureRandom();

	private final SolicitudRestablecimientoContrasenaRepository solicitudRepository;
	private final EmpleadoRepository empleadoRepository;
	private final AuditoriaService auditoriaService;
	private final ApplicationEventPublisher eventoPublisher;
	private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

	public SolicitudRestablecimientoService(
			SolicitudRestablecimientoContrasenaRepository solicitudRepository,
			EmpleadoRepository empleadoRepository,
			AuditoriaService auditoriaService,
			ApplicationEventPublisher eventoPublisher,
			org.springframework.security.crypto.password.PasswordEncoder passwordEncoder) {
		this.solicitudRepository = solicitudRepository;
		this.empleadoRepository = empleadoRepository;
		this.auditoriaService = auditoriaService;
		this.eventoPublisher = eventoPublisher;
		this.passwordEncoder = passwordEncoder;
	}

	@Transactional
	public SolicitudRestablecimientoResponseDTO solicitar(Long idEmpleado, Long idSolicitante) {
		Empleado empleado = empleadoRepository.findById(idEmpleado)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));
		if (!Boolean.TRUE.equals(empleado.getUsuarioHabilitado())) {
			throw new ReglaNegocioException("El colaborador todavía no tiene un usuario habilitado");
		}
		if (solicitudRepository.existsByEmpleadoIdAndEstado(idEmpleado,
				EstadoSolicitudRestablecimiento.PENDIENTE)) {
			throw new ReglaNegocioException("Ya existe una solicitud de restablecimiento pendiente para este colaborador");
		}
		Empleado solicitante = empleadoRepository.findById(idSolicitante)
				.orElseThrow(() -> new RecursoNoEncontradoException("Solicitante no encontrado"));

		SolicitudRestablecimientoContrasena solicitud = new SolicitudRestablecimientoContrasena();
		solicitud.setEmpleado(empleado);
		solicitud.setSolicitante(solicitante);
		solicitud.setEstado(EstadoSolicitudRestablecimiento.PENDIENTE);
		solicitud.setFechaSolicitud(LocalDateTime.now());
		solicitud = solicitudRepository.save(solicitud);

		auditoriaService.registrarConContexto(AccionAuditoria.CREAR, "SolicitudRestablecimientoContrasena",
				solicitud.getId(), Map.of("idEmpleado", idEmpleado));
		eventoPublisher.publishEvent(NotificacionEvento.paraRol(RolUsuario.ROLE_TI,
				"Nueva solicitud de restablecimiento",
				solicitante.obtenerNombreCompleto() + " solicitó restablecer la contraseña de "
						+ empleado.obtenerNombreCompleto(),
				TipoNotificacion.SOLICITUD, "/ti", "SolicitudRestablecimientoContrasena", solicitud.getId()));
		return convertir(solicitud);
	}

	@Transactional(readOnly = true)
	public List<SolicitudRestablecimientoResponseDTO> listarPendientes() {
		return solicitudRepository.findByEstadoOrderByFechaSolicitudAsc(EstadoSolicitudRestablecimiento.PENDIENTE)
				.stream().map(this::convertir).toList();
	}

	@Transactional(readOnly = true)
	public List<SolicitudRestablecimientoResponseDTO> listarPorSolicitante(Long idSolicitante) {
		return solicitudRepository.findBySolicitanteIdOrderByFechaSolicitudDesc(idSolicitante)
				.stream().map(this::convertir).toList();
	}

	// Genera una contraseña nueva, la aplica al usuario y se la entrega a RR. HH. por notificación
	@Transactional
	public SolicitudRestablecimientoResponseDTO ejecutar(Long idSolicitud) {
		SolicitudRestablecimientoContrasena solicitud = buscarPendiente(idSolicitud);
		Empleado empleado = solicitud.getEmpleado();
		String contrasenaTemporal = generarContrasenaTemporal();
		empleado.setContrasena(passwordEncoder.encode(contrasenaTemporal));
		empleado.setDebeCambiarContrasena(true);
		empleadoRepository.save(empleado);
		solicitud.setEstado(EstadoSolicitudRestablecimiento.EJECUTADA);
		solicitud.setFechaResolucion(LocalDateTime.now());
		solicitud = solicitudRepository.save(solicitud);

		auditoriaService.registrarConContexto(AccionAuditoria.CAMBIAR_CONTRASENA, "Empleado", empleado.getId(),
				Map.of("tipo", "SOLICITUD_RRHH", "solicitud", idSolicitud));
		eventoPublisher.publishEvent(NotificacionEvento.paraUsuarioConContrasena(
				solicitud.getSolicitante().getId(),
				"Restablecimiento ejecutado",
				"La contraseña de " + empleado.obtenerNombreCompleto()
						+ " fue restablecida. Copia la contraseña temporal para entregársela; caduca en 24 horas.",
				TipoNotificacion.USUARIO, "/solicitudes", "SolicitudRestablecimientoContrasena", solicitud.getId(),
				contrasenaTemporal));
		return convertir(solicitud);
	}

	@Transactional
	public SolicitudRestablecimientoResponseDTO rechazar(Long idSolicitud, String motivo) {
		if (motivo == null || motivo.isBlank()) {
			throw new ReglaNegocioException("El motivo de rechazo es obligatorio");
		}
		SolicitudRestablecimientoContrasena solicitud = buscarPendiente(idSolicitud);
		solicitud.setEstado(EstadoSolicitudRestablecimiento.RECHAZADA);
		solicitud.setMotivoRechazo(motivo.trim());
		solicitud.setFechaResolucion(LocalDateTime.now());
		solicitud = solicitudRepository.save(solicitud);

		auditoriaService.registrarConContexto(AccionAuditoria.RECHAZAR, "SolicitudRestablecimientoContrasena",
				idSolicitud, Map.of("motivo", motivo.trim()));
		eventoPublisher.publishEvent(NotificacionEvento.paraUsuario(
				solicitud.getSolicitante().getId(),
				"Restablecimiento rechazado",
				"TI rechazó el restablecimiento de contraseña de "
						+ solicitud.getEmpleado().obtenerNombreCompleto() + ": " + motivo.trim(),
				TipoNotificacion.USUARIO, "/solicitudes", "SolicitudRestablecimientoContrasena", solicitud.getId()));
		return convertir(solicitud);
	}

	private SolicitudRestablecimientoContrasena buscarPendiente(Long id) {
		return solicitudRepository.findByIdAndEstado(id, EstadoSolicitudRestablecimiento.PENDIENTE)
				.orElseThrow(() -> new RecursoNoEncontradoException("Solicitud pendiente no encontrada"));
	}

	// Contraseña aleatoria de 12 caracteres que siempre incluye mayúscula y número
	private String generarContrasenaTemporal() {
		StringBuilder contrasena = new StringBuilder(12);
		contrasena.append(MAYUSCULAS.charAt(ALEATORIO.nextInt(MAYUSCULAS.length())));
		contrasena.append(DIGITOS.charAt(ALEATORIO.nextInt(DIGITOS.length())));
		for (int indice = 2; indice < 12; indice++) {
			contrasena.append(RESTO.charAt(ALEATORIO.nextInt(RESTO.length())));
		}
		for (int indice = contrasena.length() - 1; indice > 0; indice--) {
			int otro = ALEATORIO.nextInt(indice + 1);
			char actual = contrasena.charAt(indice);
			contrasena.setCharAt(indice, contrasena.charAt(otro));
			contrasena.setCharAt(otro, actual);
		}
		return contrasena.toString();
	}

	private SolicitudRestablecimientoResponseDTO convertir(SolicitudRestablecimientoContrasena solicitud) {
		return new SolicitudRestablecimientoResponseDTO(
				solicitud.getId(),
				solicitud.getEstado().name(),
				solicitud.getMotivoRechazo(),
				solicitud.getFechaSolicitud(),
				solicitud.getFechaResolucion(),
				solicitud.getSolicitante().obtenerNombreCompleto(),
				GestionUsuariosTiService.convertirEmpleadoTI(solicitud.getEmpleado()));
	}
}
