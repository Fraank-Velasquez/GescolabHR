package GescolabHR.Backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.TurnoRequestDTO;
import GescolabHR.Backend.dto.TurnoResponseDTO;
import GescolabHR.Backend.service.TurnoServicio;
import jakarta.validation.Valid;

// Gestión de horarios (turnos) de la empresa
@RestController
@RequestMapping("/api/turnos")
@PreAuthorize("hasRole('ADMIN_RRHH')")
public class TurnoController {

	private final TurnoServicio turnoServicio;

	public TurnoController(TurnoServicio turnoServicio) {
		this.turnoServicio = turnoServicio;
	}

	@GetMapping
	public ResponseEntity<List<TurnoResponseDTO>> listar() {
		return ResponseEntity.ok(turnoServicio.listar());
	}

	@PostMapping
	public ResponseEntity<TurnoResponseDTO> crear(@Valid @RequestBody TurnoRequestDTO peticion) {
		return ResponseEntity.ok(turnoServicio.crear(peticion));
	}

	@PutMapping("/{id}")
	public ResponseEntity<TurnoResponseDTO> actualizar(@PathVariable Long id,
			@Valid @RequestBody TurnoRequestDTO peticion) {
		return ResponseEntity.ok(turnoServicio.actualizar(id, peticion));
	}
}
