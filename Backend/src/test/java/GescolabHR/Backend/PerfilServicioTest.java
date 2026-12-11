package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import GescolabHR.Backend.dto.CambiarContrasenaRequestDTO;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.service.AuditoriaService;
import GescolabHR.Backend.service.PerfilServicio;

class PerfilServicioTest {

	@Test
	void cambiaContrasenaYEliminaElBloqueoForzado() {
		EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
		PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
		AuditoriaService auditoriaService = mock(AuditoriaService.class);
		Empleado empleado = new Empleado();
		empleado.setId(7L);
		empleado.setCorreo("ana@gescolab.corp");
		empleado.setContrasena("hashActual");
		empleado.setDebeCambiarContrasena(true);
		when(empleadoRepository.findByCorreo(empleado.getCorreo())).thenReturn(Optional.of(empleado));
		when(passwordEncoder.matches("Temporal1", "hashActual")).thenReturn(true);
		when(passwordEncoder.encode("NuevaClave9")).thenReturn("hashNuevo");

		CambiarContrasenaRequestDTO peticion = new CambiarContrasenaRequestDTO();
		peticion.setContrasenaActual("Temporal1");
		peticion.setContrasenaNueva("NuevaClave9");
		peticion.setConfirmarContrasena("NuevaClave9");

		new PerfilServicio(empleadoRepository, passwordEncoder, auditoriaService)
				.cambiarContrasena(empleado.getCorreo(), peticion);

		assertEquals("hashNuevo", empleado.getContrasena());
		assertFalse(empleado.isDebeCambiarContrasena());
		verify(empleadoRepository).save(empleado);
		verify(auditoriaService).registrarConContexto(
				eq(AccionAuditoria.CAMBIAR_CONTRASENA), eq("Empleado"), eq(7L), any(Map.class));
	}

	@Test
	void rechazaCambioConContrasenaActualIncorrecta() {
		EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
		PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
		AuditoriaService auditoriaService = mock(AuditoriaService.class);
		Empleado empleado = new Empleado();
		empleado.setCorreo("ana@gescolab.corp");
		empleado.setContrasena("hashActual");
		when(empleadoRepository.findByCorreo(empleado.getCorreo())).thenReturn(Optional.of(empleado));
		when(passwordEncoder.matches("Incorrecta1", "hashActual")).thenReturn(false);

		CambiarContrasenaRequestDTO peticion = new CambiarContrasenaRequestDTO();
		peticion.setContrasenaActual("Incorrecta1");
		peticion.setContrasenaNueva("NuevaClave9");
		peticion.setConfirmarContrasena("NuevaClave9");

		assertThrows(ReglaNegocioException.class,
				() -> new PerfilServicio(empleadoRepository, passwordEncoder, auditoriaService)
						.cambiarContrasena(empleado.getCorreo(), peticion));
		verify(empleadoRepository, org.mockito.Mockito.never()).save(any(Empleado.class));
	}
}
