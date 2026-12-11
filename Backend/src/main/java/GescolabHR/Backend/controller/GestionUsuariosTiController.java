package GescolabHR.Backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.CambiarRolRequestDTO;
import GescolabHR.Backend.dto.EmpleadoResumenTIResponseDTO;
import GescolabHR.Backend.dto.RechazarSolicitudAltaDTO;
import GescolabHR.Backend.dto.ResolverSolicitudAltaDTO;
import GescolabHR.Backend.dto.SolicitudAltaUsuarioResponseDTO;
import GescolabHR.Backend.dto.SolicitudRestablecimientoResponseDTO;
import GescolabHR.Backend.service.GestionUsuariosTiService;
import GescolabHR.Backend.service.SolicitudRestablecimientoService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/ti")
@PreAuthorize("hasRole('TI')")
public class GestionUsuariosTiController {

	private final GestionUsuariosTiService gestionUsuariosTiService;
	private final SolicitudRestablecimientoService solicitudRestablecimientoService;

	public GestionUsuariosTiController(GestionUsuariosTiService gestionUsuariosTiService,
			SolicitudRestablecimientoService solicitudRestablecimientoService) {
		this.gestionUsuariosTiService = gestionUsuariosTiService;
		this.solicitudRestablecimientoService = solicitudRestablecimientoService;
	}

	@GetMapping("/solicitudes")
	public ResponseEntity<List<SolicitudAltaUsuarioResponseDTO>> listarSolicitudes() {
		return ResponseEntity.ok(gestionUsuariosTiService.listarPendientes());
	}

	@PostMapping("/solicitudes/{id}/crear-usuario")
	public ResponseEntity<SolicitudAltaUsuarioResponseDTO> crearUsuario(@PathVariable Long id,
			@Valid @RequestBody ResolverSolicitudAltaDTO peticion) {
		return ResponseEntity.ok(gestionUsuariosTiService.crearUsuario(id, peticion));
	}

	@PostMapping("/solicitudes/{id}/rechazar")
	public ResponseEntity<SolicitudAltaUsuarioResponseDTO> rechazar(@PathVariable Long id,
			@Valid @RequestBody RechazarSolicitudAltaDTO peticion) {
		return ResponseEntity.ok(gestionUsuariosTiService.rechazar(id, peticion.getMotivo()));
	}

	@GetMapping("/usuarios")
	public ResponseEntity<List<EmpleadoResumenTIResponseDTO>> listarUsuarios() {
		return ResponseEntity.ok(gestionUsuariosTiService.listarUsuarios());
	}

	@PutMapping("/usuarios/{id}/rol")
	public ResponseEntity<EmpleadoResumenTIResponseDTO> cambiarRol(@PathVariable Long id,
			@Valid @RequestBody CambiarRolRequestDTO peticion) {
		return ResponseEntity.ok(gestionUsuariosTiService.cambiarRol(id, peticion.getRol()));
	}

	@PostMapping("/usuarios/{id}/restablecer-contrasena")
	public ResponseEntity<Map<String, String>> restablecerContrasena(@PathVariable Long id) {
		gestionUsuariosTiService.restablecerContrasena(id);
		return ResponseEntity.ok(Map.of("mensaje", "Contraseña restablecida; el usuario debe cambiarla al ingresar"));
	}

	@GetMapping("/solicitudes-restablecimiento")
	public ResponseEntity<List<SolicitudRestablecimientoResponseDTO>> listarRestablecimientos() {
		return ResponseEntity.ok(solicitudRestablecimientoService.listarPendientes());
	}

	@PostMapping("/solicitudes-restablecimiento/{id}/ejecutar")
	public ResponseEntity<SolicitudRestablecimientoResponseDTO> ejecutarRestablecimiento(
			@PathVariable Long id) {
		return ResponseEntity.ok(solicitudRestablecimientoService.ejecutar(id));
	}

	@PostMapping("/solicitudes-restablecimiento/{id}/rechazar")
	public ResponseEntity<SolicitudRestablecimientoResponseDTO> rechazarRestablecimiento(
			@PathVariable Long id, @Valid @RequestBody RechazarSolicitudAltaDTO peticion) {
		return ResponseEntity.ok(solicitudRestablecimientoService.rechazar(id, peticion.getMotivo()));
	}
}
