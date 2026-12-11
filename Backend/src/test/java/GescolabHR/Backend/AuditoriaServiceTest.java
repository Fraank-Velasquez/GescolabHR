package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import GescolabHR.Backend.auditoria.AspectoAuditoria;
import GescolabHR.Backend.auditoria.Auditable;
import GescolabHR.Backend.dto.LoginRequestDTO;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.EventoAuditoria;
import GescolabHR.Backend.repository.EventoAuditoriaRepository;
import GescolabHR.Backend.service.AuditoriaService;

class AuditoriaServiceTest {

	@Test
	void registraLoginExitosoYFallido() {
		EventoAuditoriaRepository repo = mock(EventoAuditoriaRepository.class);
		AuditoriaService servicio = new AuditoriaService(repo, 24);

		servicio.registrarLogin("ana@gescolab.corp", "ROLE_ADMIN_RRHH", true, "Inicio de sesión exitoso");
		servicio.registrarLogin("ana@gescolab.corp", "DESCONOCIDO", false, "Credenciales inválidas");

		ArgumentCaptor<EventoAuditoria> captor = ArgumentCaptor.forClass(EventoAuditoria.class);
		verify(repo, org.mockito.Mockito.times(2)).save(captor.capture());

		EventoAuditoria primero = captor.getAllValues().get(0);
		EventoAuditoria segundo = captor.getAllValues().get(1);
		assertEquals(AccionAuditoria.LOGIN, primero.getAccion());
		assertEquals("ana@gescolab.corp", primero.getUsuario());
		assertEquals(AccionAuditoria.LOGIN_FALLIDO, segundo.getAccion());
		assertTrue(segundo.getDetalle().contains("FALLIDO"));
	}

	@Test
	void validaAccionAlListarYPurgadoDeRetencion() {
		EventoAuditoriaRepository repo = mock(EventoAuditoriaRepository.class);
		when(repo.buscar(any(), any(), any(), any(), any(), any(), any()))
				.thenReturn(new PageImpl<>(java.util.List.of()));
		when(repo.eliminarAnterioresA(any(LocalDateTime.class))).thenReturn(3);

		AuditoriaService servicio = new AuditoriaService(repo, 24);

		assertThrows(ReglaNegocioException.class,
				() -> servicio.listar(null, null, null, "ACCION_INVALIDA", null, null, PageRequest.of(0, 10)));
		assertEquals(0, servicio.listar(null, null, null, "CREAR", null, null, PageRequest.of(0, 10)).getTotalElements());
		assertEquals(3, servicio.purgarEventosAntiguos());
	}

	@Test
	void aspectoInterceptaMetodoAuditableYOcultaContrasenas() {
		EventoAuditoriaRepository repo = mock(EventoAuditoriaRepository.class);
		AuditoriaService servicio = new AuditoriaService(repo, 24);
		AspectoAuditoria aspecto = new AspectoAuditoria(servicio);

		ServicioPruebaObjetivo objetivo = new ServicioPruebaObjetivo();
		AspectJProxyFactory fabrica = new AspectJProxyFactory(objetivo);
		fabrica.addAspect(aspecto);
		ServicioPruebaObjetivo proxy = fabrica.getProxy();

		LoginRequestDTO peticion = new LoginRequestDTO();
		peticion.setCorreo("admin@gescolab.corp");
		peticion.setContrasena("Secreto123!");

		proxy.ejecutar(peticion);

		ArgumentCaptor<EventoAuditoria> captor = ArgumentCaptor.forClass(EventoAuditoria.class);
		verify(repo).save(captor.capture());
		EventoAuditoria guardado = captor.getValue();

		assertEquals(AccionAuditoria.CREAR, guardado.getAccion());
		assertEquals("Empleado", guardado.getEntidad());
		assertEquals(42L, guardado.getIdEntidad());
		assertTrue(guardado.getDetalle().contains("admin@gescolab.corp"));
		assertFalse(guardado.getDetalle().contains("Secreto123!"));
		assertTrue(guardado.getDetalle().contains("***"));
	}

	public static class ServicioPruebaObjetivo {

		@Auditable(accion = AccionAuditoria.CREAR, entidad = "Empleado")
		public ResultadoPrueba ejecutar(LoginRequestDTO peticion) {
			return new ResultadoPrueba(42L, peticion.getCorreo());
		}
	}

	public static class ResultadoPrueba {
		private final Long id;
		private final String correo;

		ResultadoPrueba(Long id, String correo) {
			this.id = id;
			this.correo = correo;
		}

		public Long getId() {
			return id;
		}

		public String getCorreo() {
			return correo;
		}
	}
}
