package GescolabHR.Backend.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.SolicitudAltaUsuarioResponseDTO;
import GescolabHR.Backend.exception.SesionInvalidaException;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.service.GestionUsuariosTiService;

// RR. HH. consulta sus altas de usuario y reenvía las que TI rechazó
@RestController
@RequestMapping("/api/solicitudes-alta")
@PreAuthorize("hasRole('ADMIN_RRHH')")
public class SolicitudAltaRRHHController {

	private final GestionUsuariosTiService gestionUsuariosTiService;
	private final EmpleadoRepository empleadoRepository;

	public SolicitudAltaRRHHController(GestionUsuariosTiService gestionUsuariosTiService,
			EmpleadoRepository empleadoRepository) {
		this.gestionUsuariosTiService = gestionUsuariosTiService;
		this.empleadoRepository = empleadoRepository;
	}

	@GetMapping("/mias")
	public ResponseEntity<List<SolicitudAltaUsuarioResponseDTO>> listarPropias(Principal principal) {
		return ResponseEntity.ok(gestionUsuariosTiService.listarMisAltas(obtenerIdEmpleado(principal)));
	}

	@PostMapping("/{id}/reenviar")
	public ResponseEntity<SolicitudAltaUsuarioResponseDTO> reenviar(@PathVariable Long id) {
		return ResponseEntity.ok(gestionUsuariosTiService.reenviar(id));
	}

	private Long obtenerIdEmpleado(Principal principal) {
		return empleadoRepository.findByCorreo(principal.getName())
				.map(Empleado::getId)
				.orElseThrow(() -> new SesionInvalidaException("Sesión inválida"));
	}
}
