package GescolabHR.Backend.controller;

import java.security.Principal;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.CambiarContrasenaRequestDTO;
import GescolabHR.Backend.service.PerfilServicio;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/perfil")
public class PerfilController {

	private final PerfilServicio perfilServicio;

	public PerfilController(PerfilServicio perfilServicio) {
		this.perfilServicio = perfilServicio;
	}

	@PutMapping("/cambiar-contrasena")
	public ResponseEntity<Map<String, String>> cambiarContrasena(Principal principal,
			@Valid @RequestBody CambiarContrasenaRequestDTO peticion) {
		perfilServicio.cambiarContrasena(principal.getName(), peticion);
		return ResponseEntity.ok(Map.of("mensaje", "La contraseña se actualizó correctamente"));
	}
}
