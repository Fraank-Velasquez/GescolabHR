package GescolabHR.Backend.service;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.CambiarContrasenaRequestDTO;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;

@Service
public class PerfilServicio {

	private final EmpleadoRepository empleadoRepository;
	private final PasswordEncoder passwordEncoder;
	private final AuditoriaService auditoriaService;

	public PerfilServicio(EmpleadoRepository empleadoRepository, PasswordEncoder passwordEncoder,
			AuditoriaService auditoriaService) {
		this.empleadoRepository = empleadoRepository;
		this.passwordEncoder = passwordEncoder;
		this.auditoriaService = auditoriaService;
	}

	@Transactional
	public void cambiarContrasena(String correo, CambiarContrasenaRequestDTO peticion) {
		Empleado empleado = empleadoRepository.findByCorreo(correo)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));
		if (!passwordEncoder.matches(peticion.getContrasenaActual(), empleado.getContrasena())) {
			throw new ReglaNegocioException("La contraseña actual es incorrecta");
		}
		if (!peticion.getContrasenaNueva().equals(peticion.getConfirmarContrasena())) {
			throw new ReglaNegocioException("La confirmación no coincide con la nueva contraseña");
		}
		if (peticion.getContrasenaNueva().equals(peticion.getContrasenaActual())) {
			throw new ReglaNegocioException("La nueva contraseña debe ser diferente a la actual");
		}
		if (peticion.getContrasenaNueva().getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new ReglaNegocioException("La nueva contraseña supera el máximo permitido por el sistema");
		}
		boolean cambioForzado = empleado.isDebeCambiarContrasena();
		empleado.setContrasena(passwordEncoder.encode(peticion.getContrasenaNueva()));
		empleado.setDebeCambiarContrasena(false);
		empleadoRepository.save(empleado);
		auditoriaService.registrarConContexto(AccionAuditoria.CAMBIAR_CONTRASENA, "Empleado", empleado.getId(),
				Map.of("cambioForzado", cambioForzado));
	}
}
