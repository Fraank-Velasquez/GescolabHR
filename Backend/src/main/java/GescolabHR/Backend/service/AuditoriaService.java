package GescolabHR.Backend.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import GescolabHR.Backend.dto.EventoAuditoriaResponseDTO;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.EventoAuditoria;
import GescolabHR.Backend.repository.EventoAuditoriaRepository;
import jakarta.servlet.http.HttpServletRequest;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

// Registra, consulta y depura los eventos de auditoría del sistema
@Service
public class AuditoriaService {

	private static final Logger LOGGER = LoggerFactory.getLogger(AuditoriaService.class);

	private final EventoAuditoriaRepository eventoAuditoriaRepository;
	private final int retencionMeses;
	private final ObjectMapper objectMapper;

	public AuditoriaService(EventoAuditoriaRepository eventoAuditoriaRepository,
			@Value("${app.auditoria.retencion-meses:24}") int retencionMeses) {
		this.eventoAuditoriaRepository = eventoAuditoriaRepository;
		this.retencionMeses = retencionMeses;
		this.objectMapper = JsonMapper.builder().build();
	}

	// Guarda en transacción independiente para conservar trazabilidad incluso ante errores posteriores
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void registrar(AccionAuditoria accion, String entidad, Long idEntidad,
			String detalleJson, String usuario, String rol, String ip) {
		EventoAuditoria evento = new EventoAuditoria();
		evento.setFecha(LocalDateTime.now());
		evento.setUsuario(usuario != null && !usuario.isBlank() ? usuario : "SISTEMA");
		evento.setRol(rol != null && !rol.isBlank() ? rol : "SISTEMA");
		evento.setAccion(accion);
		evento.setEntidad(entidad);
		evento.setIdEntidad(idEntidad);
		evento.setDetalle(detalleJson);
		evento.setIp(ip != null && !ip.isBlank() ? ip : "local");
		eventoAuditoriaRepository.save(evento);
	}

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void registrarConContexto(AccionAuditoria accion, String entidad, Long idEntidad,
			Map<String, Object> detalle) {
		String[] identidad = obtenerUsuarioYRolActual();
		String ip = obtenerIpActual();
		registrar(accion, entidad, idEntidad, serializarDetalle(detalle), identidad[0], identidad[1], ip);
	}

	// Registra intentos de autenticación exitosos o fallidos con la IP de origen
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void registrarLogin(String correo, String rol, boolean exito, String motivo) {
		Map<String, Object> detalle = new LinkedHashMap<>();
		detalle.put("correo", correo);
		detalle.put("resultado", exito ? "EXITO" : "FALLIDO");
		detalle.put("motivo", motivo);
		AccionAuditoria accion = exito ? AccionAuditoria.LOGIN : AccionAuditoria.LOGIN_FALLIDO;
		registrar(accion, "Autenticacion", null, serializarDetalle(detalle), correo, rol, obtenerIpActual());
	}

	@Transactional(readOnly = true)
	public Page<EventoAuditoriaResponseDTO> listar(LocalDate fechaDesde, LocalDate fechaHasta,
			String usuario, String accion, String entidad, String buscar, Pageable pageable) {
		LocalDateTime desde = fechaDesde != null ? fechaDesde.atStartOfDay() : null;
		LocalDateTime hasta = fechaHasta != null ? fechaHasta.atTime(LocalTime.MAX) : null;
		AccionAuditoria accionEnum = null;
		if (accion != null && !accion.isBlank()) {
			try {
				accionEnum = AccionAuditoria.valueOf(accion.trim().toUpperCase());
			} catch (IllegalArgumentException ex) {
				throw new ReglaNegocioException("La acción de auditoría indicada no es válida");
			}
		}
		return eventoAuditoriaRepository.buscar(
				desde,
				hasta,
				normalizar(usuario),
				accionEnum,
				normalizar(entidad),
				normalizar(buscar),
				pageable).map(this::convertir);
	}

	@Transactional(readOnly = true)
	public List<String> listarEntidades() {
		return eventoAuditoriaRepository.listarEntidadesDistintas();
	}

	// Purga diaria de registros que superan el periodo de retención configurado
	@Scheduled(cron = "${app.auditoria.purga.cron:0 0 3 * * *}")
	@Transactional
	public int purgarEventosAntiguos() {
		if (retencionMeses <= 0) {
			return 0;
		}
		LocalDateTime fechaLimite = LocalDateTime.now().minusMonths(retencionMeses);
		int eliminados = eventoAuditoriaRepository.eliminarAnterioresA(fechaLimite);
		if (eliminados > 0) {
			LOGGER.info("Purga automática de auditoría: {} eventos anteriores a {}", eliminados, fechaLimite);
		}
		return eliminados;
	}

	public String serializarDetalle(Object detalle) {
		if (detalle == null) {
			return null;
		}
		try {
			return objectMapper.writeValueAsString(detalle);
		} catch (RuntimeException excepcion) {
			return "{\"info\":\"" + String.valueOf(detalle).replace("\"", "'") + "\"}";
		}
	}

	private String[] obtenerUsuarioYRolActual() {
		Authentication auth = SecurityContextHolder.getContext().getAuthentication();
		if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
			return new String[] { "SISTEMA", "SISTEMA" };
		}
		String usuario = auth.getName();
		String rol = auth.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.findFirst()
				.orElse("SIN_ROL");
		return new String[] { usuario, rol };
	}

	private String obtenerIpActual() {
		if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes atributos)) {
			return "local";
		}
		HttpServletRequest peticion = atributos.getRequest();
		String reenviado = peticion.getHeader("X-Forwarded-For");
		if (reenviado != null && !reenviado.isBlank()) {
			return reenviado.split(",")[0].trim();
		}
		String realIp = peticion.getHeader("X-Real-IP");
		if (realIp != null && !realIp.isBlank()) {
			return realIp.trim();
		}
		return peticion.getRemoteAddr();
	}

	private String normalizar(String texto) {
		return texto == null || texto.isBlank() ? null : texto.trim();
	}

	private EventoAuditoriaResponseDTO convertir(EventoAuditoria evento) {
		return new EventoAuditoriaResponseDTO(
				evento.getId(),
				evento.getFecha(),
				evento.getUsuario(),
				evento.getRol(),
				evento.getAccion().name(),
				evento.getEntidad(),
				evento.getIdEntidad(),
				evento.getDetalle(),
				evento.getIp());
	}
}
