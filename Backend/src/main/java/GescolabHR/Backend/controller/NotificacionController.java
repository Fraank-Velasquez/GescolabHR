package GescolabHR.Backend.controller;

import java.security.Principal;
import java.util.Map;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.NotificacionResponseDTO;
import GescolabHR.Backend.dto.PaginaNotificacionesDTO;
import GescolabHR.Backend.exception.SesionInvalidaException;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.service.NotificacionServicio;
import GescolabHR.Backend.util.OrdenamientoUtil;

// Bandeja y lectura de notificaciones in-app del usuario autenticado
@RestController
@RequestMapping("/api/notificaciones")
public class NotificacionController {

	private static final Map<String, String> CAMPOS_ORDEN = Map.of(
			"fecha", "fecha",
			"titulo", "titulo",
			"tipo", "tipo",
			"leida", "leida");

	private final NotificacionServicio notificacionServicio;
	private final EmpleadoRepository empleadoRepository;

	public NotificacionController(NotificacionServicio notificacionServicio,
			EmpleadoRepository empleadoRepository) {
		this.notificacionServicio = notificacionServicio;
		this.empleadoRepository = empleadoRepository;
	}

	@GetMapping
	public ResponseEntity<PaginaNotificacionesDTO> listar(
			Principal principal,
			@RequestParam(defaultValue = "false") boolean soloNoLeidas,
			@RequestParam(required = false) String tipo,
			@RequestParam(required = false) String buscar,
			@RequestParam(defaultValue = "0") int pagina,
			@RequestParam(defaultValue = "10") int tamano,
			@RequestParam(required = false) String ordenarPor,
			@RequestParam(defaultValue = "desc") String direccion) {
		Sort orden = OrdenamientoUtil.construirOrden(ordenarPor, direccion, CAMPOS_ORDEN,
				Sort.by(Sort.Direction.DESC, "fecha"));
		return ResponseEntity.ok(notificacionServicio.listar(
				obtenerIdEmpleado(principal), soloNoLeidas, tipo, buscar,
				PageRequest.of(pagina, tamano, orden)));
	}

	@PutMapping("/{id}/leer")
	public ResponseEntity<NotificacionResponseDTO> marcarComoLeida(@PathVariable Long id, Principal principal) {
		return ResponseEntity.ok(notificacionServicio.marcarComoLeida(id, obtenerIdEmpleado(principal)));
	}

	@PutMapping("/leer-todas")
	public ResponseEntity<Map<String, Object>> marcarTodasComoLeidas(Principal principal) {
		int actualizadas = notificacionServicio.marcarTodasComoLeidas(obtenerIdEmpleado(principal));
		return ResponseEntity.ok(Map.of("actualizadas", actualizadas, "noLeidas", 0));
	}

	private Long obtenerIdEmpleado(Principal principal) {
		return empleadoRepository.findByCorreo(principal.getName())
				.map(Empleado::getId)
				.orElseThrow(() -> new SesionInvalidaException("Sesión inválida"));
	}
}
