package GescolabHR.Backend.service;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.LoginRequestDTO;
import GescolabHR.Backend.dto.LoginResponseDTO;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.security.JwtUtil;

// Autentica al colaborador y emite el token JWT de sesión
@Service
public class AutenticacionService {

	private static final String TIPO_TOKEN = "Bearer";

	private final AuthenticationManager gestorAutenticacion;
	private final JwtUtil jwtUtil;
	private final EmpleadoRepository empleadoRepository;
	private final AuditoriaService auditoriaService;

	public AutenticacionService(AuthenticationManager gestorAutenticacion,
			JwtUtil jwtUtil,
			EmpleadoRepository empleadoRepository,
			AuditoriaService auditoriaService) {
		this.gestorAutenticacion = gestorAutenticacion;
		this.jwtUtil = jwtUtil;
		this.empleadoRepository = empleadoRepository;
		this.auditoriaService = auditoriaService;
	}

	// Valida credenciales y devuelve el token con rol, cargo e id del empleado
	@Transactional
	public LoginResponseDTO iniciarSesion(LoginRequestDTO peticion) {
		try {
			gestorAutenticacion.authenticate(
					new UsernamePasswordAuthenticationToken(peticion.getCorreo(), peticion.getContrasena()));
		} catch (AuthenticationException e) {
			auditoriaService.registrarLogin(peticion.getCorreo(), "DESCONOCIDO", false, "Credenciales inválidas");
			throw new org.springframework.security.authentication.BadCredentialsException(
					"Correo o contraseña incorrectos");
		}

		Empleado empleado = empleadoRepository.findByCorreo(peticion.getCorreo())
				.orElseThrow(() -> new org.springframework.security.authentication.BadCredentialsException(
						"Correo o contraseña incorrectos"));

		String token = jwtUtil.generarToken(empleado.getCorreo(), empleado.getRol().name(), empleado.getId());
		auditoriaService.registrarLogin(empleado.getCorreo(), empleado.getRol().name(), true, "Inicio de sesión exitoso");

		return new LoginResponseDTO(token, TIPO_TOKEN, empleado.getRol().name(),
				empleado.obtenerNombreCompleto(), empleado.getId(), empleado.isDebeCambiarContrasena(),
				empleado.getCargo() != null ? empleado.getCargo().getNombre() : null);
	}
}
