package GescolabHR.Backend.service;

import java.time.LocalDateTime;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.EmpleadoResumenTIResponseDTO;
import GescolabHR.Backend.dto.ResolverSolicitudAltaDTO;
import GescolabHR.Backend.dto.SolicitudAltaUsuarioResponseDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoSolicitudAlta;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudAltaUsuario;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAltaUsuarioRepository;

@Service
public class GestionUsuariosTiService {

	private final SolicitudAltaUsuarioRepository solicitudRepository;
	private final EmpleadoRepository empleadoRepository;
	private final AuditoriaService auditoriaService;
	private final ApplicationEventPublisher eventoPublisher;
	private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
	private final String contrasenaGenerica;

	public GestionUsuariosTiService(SolicitudAltaUsuarioRepository solicitudRepository,
			EmpleadoRepository empleadoRepository,
			AuditoriaService auditoriaService,
			ApplicationEventPublisher eventoPublisher,
			org.springframework.security.crypto.password.PasswordEncoder passwordEncoder,
			@Value("${app.usuarios.password-generico:}") String contrasenaGenerica) {
		this.solicitudRepository = solicitudRepository;
		this.empleadoRepository = empleadoRepository;
		this.auditoriaService = auditoriaService;
		this.eventoPublisher = eventoPublisher;
		this.passwordEncoder = passwordEncoder;
		this.contrasenaGenerica = contrasenaGenerica;
	}

	@Transactional(readOnly = true)
	public List<SolicitudAltaUsuarioResponseDTO> listarPendientes() {
		return solicitudRepository.findByEstadoOrderByFechaSolicitudAsc(EstadoSolicitudAlta.PENDIENTE)
				.stream().map(this::convertirSolicitud).toList();
	}

	// Bandeja de RR. HH.: el estado de todas las altas que ellos solicitaron
	@Transactional(readOnly = true)
	public List<SolicitudAltaUsuarioResponseDTO> listarMisAltas(Long idSolicitante) {
		return solicitudRepository.findBySolicitanteIdOrderByFechaSolicitudDesc(idSolicitante)
				.stream().map(this::convertirSolicitud).toList();
	}

	// RR. HH. reactiva una solicitud que TI rechazó, conservando el historial de la misma fila
	@Transactional
	public SolicitudAltaUsuarioResponseDTO reenviar(Long idSolicitud) {
		SolicitudAltaUsuario solicitud = solicitudRepository.findById(idSolicitud)
				.orElseThrow(() -> new RecursoNoEncontradoException("Solicitud no encontrada"));
		if (solicitud.getEstado() != EstadoSolicitudAlta.RECHAZADA) {
			throw new ReglaNegocioException("Solo se pueden reenviar solicitudes rechazadas");
		}
		solicitud.setEstado(EstadoSolicitudAlta.PENDIENTE);
		solicitud.setMotivoRechazo(null);
		solicitud.setFechaSolicitud(LocalDateTime.now());
		solicitud.setFechaResolucion(null);
		solicitud = solicitudRepository.save(solicitud);

		auditoriaService.registrarConContexto(AccionAuditoria.ACTUALIZAR, "SolicitudAltaUsuario", solicitud.getId(),
				Map.of("accion", "REENVIO"));
		eventoPublisher.publishEvent(NotificacionEvento.paraRol(RolUsuario.ROLE_TI,
				"Solicitud de alta reenviada",
				"RR. HH. reenvió la solicitud de alta de "
						+ solicitud.getEmpleado().obtenerNombreCompleto() + " tras el rechazo",
				TipoNotificacion.SOLICITUD, "/ti", "SolicitudAltaUsuario", solicitud.getId()));
		return convertirSolicitud(solicitud);
	}

	@Transactional
	public SolicitudAltaUsuarioResponseDTO crearUsuario(Long idSolicitud, ResolverSolicitudAltaDTO peticion) {
		SolicitudAltaUsuario solicitud = buscarSolicitudPendiente(idSolicitud);
		Empleado empleado = solicitud.getEmpleado();
		RolUsuario rol = resolverRol(peticion.getRol(), solicitud.getRolSolicitado());
		empleado.setRol(rol);
		empleado.setContrasena(passwordEncoder.encode(peticion.getContrasena()));
		empleado.setDebeCambiarContrasena(true);
		empleado.setUsuarioHabilitado(true);
		empleadoRepository.save(empleado);
		solicitud.setEstado(EstadoSolicitudAlta.CREADA);
		solicitud.setFechaResolucion(LocalDateTime.now());
		solicitudRepository.save(solicitud);
		auditoriaService.registrarConContexto(AccionAuditoria.CREAR_USUARIO, "Empleado", empleado.getId(),
				Map.of("rol", rol.name(), "solicitud", idSolicitud));
		eventoPublisher.publishEvent(NotificacionEvento.paraUsuarioConContrasena(
				solicitud.getSolicitante().getId(),
				"Usuario creado para " + empleado.obtenerNombreCompleto(),
				"Se creó el usuario de " + empleado.obtenerNombreCompleto() + " con rol " + rol.name()
						+ ". Copia la contraseña temporal para entregársela al colaborador; caduca en 24 horas.",
				TipoNotificacion.USUARIO, "/solicitudes", "SolicitudAltaUsuario", solicitud.getId(),
				peticion.getContrasena()));
		return convertirSolicitud(solicitud);
	}

	@Transactional
	public SolicitudAltaUsuarioResponseDTO rechazar(Long idSolicitud, String motivo) {
		if (motivo == null || motivo.isBlank()) {
			throw new ReglaNegocioException("El motivo de rechazo es obligatorio");
		}
		SolicitudAltaUsuario solicitud = buscarSolicitudPendiente(idSolicitud);
		solicitud.setEstado(EstadoSolicitudAlta.RECHAZADA);
		solicitud.setMotivoRechazo(motivo.trim());
		solicitud.setFechaResolucion(LocalDateTime.now());
		solicitudRepository.save(solicitud);
		auditoriaService.registrarConContexto(AccionAuditoria.RECHAZAR, "SolicitudAltaUsuario", idSolicitud,
				Map.of("motivo", motivo.trim()));
		eventoPublisher.publishEvent(NotificacionEvento.paraUsuario(solicitud.getSolicitante().getId(),
				"Solicitud de usuario rechazada", "TI rechazó el alta de "
						+ solicitud.getEmpleado().obtenerNombreCompleto() + ": " + motivo.trim(),
				TipoNotificacion.USUARIO, "/notificaciones", "SolicitudAltaUsuario", idSolicitud));
		return convertirSolicitud(solicitud);
	}

	@Transactional(readOnly = true)
	public List<EmpleadoResumenTIResponseDTO> listarUsuarios() {
		return empleadoRepository.findByRolIn(List.of(
				RolUsuario.ROLE_ADMIN_RRHH, RolUsuario.ROLE_TI, RolUsuario.ROLE_EMPLEADO)).stream()
				.filter(empleado -> Boolean.TRUE.equals(empleado.getUsuarioHabilitado()))
				.map(GestionUsuariosTiService::convertirEmpleadoTI)
				.toList();
	}

	@Transactional
	public EmpleadoResumenTIResponseDTO cambiarRol(Long idEmpleado, String rolTexto) {
		RolUsuario rol;
		try {
			rol = RolUsuario.valueOf(rolTexto);
		} catch (IllegalArgumentException excepcion) {
			throw new ReglaNegocioException("El rol indicado no es válido");
		}
		Empleado empleado = buscarUsuario(idEmpleado);
		empleado.setRol(rol);
		empleadoRepository.save(empleado);
		auditoriaService.registrarConContexto(AccionAuditoria.ACTUALIZAR, "RolUsuario", idEmpleado,
				Map.of("rol", rol.name()));
		return convertirEmpleadoTI(empleado);
	}

	@Transactional
	public void restablecerContrasena(Long idEmpleado) {
		validarContrasenaGenerica();
		Empleado empleado = buscarUsuario(idEmpleado);
		empleado.setContrasena(passwordEncoder.encode(contrasenaGenerica));
		empleado.setDebeCambiarContrasena(true);
		empleadoRepository.save(empleado);
		auditoriaService.registrarConContexto(AccionAuditoria.CAMBIAR_CONTRASENA, "Empleado", idEmpleado,
				Map.of("tipo", "RESTABLECIMIENTO_TI"));
		eventoPublisher.publishEvent(NotificacionEvento.paraUsuario(empleado.getId(),
				"Contraseña restablecida", "TI restableció tu contraseña. Debes cambiarla al iniciar sesión.",
				TipoNotificacion.USUARIO, "/login", "Empleado", empleado.getId()));
	}

	private void validarContrasenaGenerica() {
		if (contrasenaGenerica == null
				|| contrasenaGenerica.getBytes(StandardCharsets.UTF_8).length > 72
				|| !contrasenaGenerica.matches("^(?=.*[A-Z])(?=.*\\d).{8,72}$")) {
			throw new ReglaNegocioException(
					"Configure PASSWORD_GENERICA_TI con 8–72 bytes, una mayúscula y un número");
		}
	}

	private RolUsuario resolverRol(String rolTexto, RolUsuario rolSolicitado) {
		if (rolTexto == null || rolTexto.isBlank()) {
			return rolSolicitado;
		}
		try {
			RolUsuario rol = RolUsuario.valueOf(rolTexto);
			if (rol == RolUsuario.ROLE_TI) {
				throw new ReglaNegocioException("No se puede asignar el rol TI desde una solicitud de alta");
			}
			return rol;
		} catch (IllegalArgumentException excepcion) {
			throw new ReglaNegocioException("El rol asignado no es válido");
		}
	}

	private SolicitudAltaUsuario buscarSolicitudPendiente(Long id) {
		return solicitudRepository.findByIdAndEstado(id, EstadoSolicitudAlta.PENDIENTE)
				.orElseThrow(() -> new RecursoNoEncontradoException("Solicitud pendiente no encontrada"));
	}

	private Empleado buscarUsuario(Long id) {
		Empleado empleado = empleadoRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));
		if (!Boolean.TRUE.equals(empleado.getUsuarioHabilitado())) {
			throw new ReglaNegocioException("El colaborador todavía no tiene un usuario habilitado");
		}
		return empleado;
	}

	private SolicitudAltaUsuarioResponseDTO convertirSolicitud(SolicitudAltaUsuario solicitud) {
		return new SolicitudAltaUsuarioResponseDTO(
				solicitud.getId(),
				solicitud.getEstado().name(),
				solicitud.getRolSolicitado().name(),
				solicitud.getMotivoRechazo(),
				solicitud.getFechaSolicitud(),
				solicitud.getFechaResolucion(),
				solicitud.getSolicitante().obtenerNombreCompleto(),
				convertirEmpleadoTI(solicitud.getEmpleado()));
	}

	// Solo los datos autorizados para TI: nada de sueldo, banco, educación ni datos personales extra
	static EmpleadoResumenTIResponseDTO convertirEmpleadoTI(Empleado empleado) {
		Turno turno = empleado.getTurno();
		String horario = null;
		if (turno != null) {
			horario = turno.getHoraEntrada() != null && turno.getHoraSalida() != null
					? turno.getNombre() + " (" + turno.getHoraEntrada() + " - " + turno.getHoraSalida() + ")"
					: turno.getNombre();
		}
		String jefeDirecto = empleado.getCargo().getDepartamento().getResponsable();
		return new EmpleadoResumenTIResponseDTO(
				empleado.getId(),
				empleado.getDni(),
				empleado.getNombres(),
				empleado.getApellidos(),
				empleado.obtenerNombreCompleto(),
				empleado.getCorreo(),
				empleado.getTelefono(),
				empleado.getCargo().getDepartamento().getNombre(),
				empleado.getCargo().getNombre(),
				empleado.getFechaIngreso(),
				horario,
				jefeDirecto,
				empleado.getRol().name());
	}
}
