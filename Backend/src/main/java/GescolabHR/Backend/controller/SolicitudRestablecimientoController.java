package GescolabHR.Backend.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.SolicitarRestablecimientoRequestDTO;
import GescolabHR.Backend.dto.SolicitudRestablecimientoResponseDTO;
import GescolabHR.Backend.exception.SesionInvalidaException;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.service.SolicitudRestablecimientoService;
import jakarta.validation.Valid;

// RR. HH. solicita restablecer contraseñas y consulta el estado de sus solicitudes
@RestController
@RequestMapping("/api/solicitudes-restablecimiento")
@PreAuthorize("hasRole('ADMIN_RRHH')")
public class SolicitudRestablecimientoController {

	private final SolicitudRestablecimientoService solicitudRestablecimientoService;
	private final EmpleadoRepository empleadoRepository;

	public SolicitudRestablecimientoController(
			SolicitudRestablecimientoService solicitudRestablecimientoService,
			EmpleadoRepository empleadoRepository) {
		this.solicitudRestablecimientoService = solicitudRestablecimientoService;
		this.empleadoRepository = empleadoRepository;
	}

	@PostMapping
	public ResponseEntity<SolicitudRestablecimientoResponseDTO> solicitar(
			@Valid @RequestBody SolicitarRestablecimientoRequestDTO peticion, Principal principal) {
		return ResponseEntity.ok(solicitudRestablecimientoService.solicitar(
				peticion.getIdEmpleado(), obtenerIdEmpleado(principal)));
	}

	@GetMapping("/mias")
	public ResponseEntity<List<SolicitudRestablecimientoResponseDTO>> listarPropias(Principal principal) {
		return ResponseEntity.ok(solicitudRestablecimientoService.listarPorSolicitante(
				obtenerIdEmpleado(principal)));
	}

	private Long obtenerIdEmpleado(Principal principal) {
		return empleadoRepository.findByCorreo(principal.getName())
				.map(Empleado::getId)
				.orElseThrow(() -> new SesionInvalidaException("Sesión inválida"));
	}
}
