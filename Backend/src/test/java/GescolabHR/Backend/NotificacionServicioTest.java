package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import GescolabHR.Backend.dto.NotificacionResponseDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.model.Asistencia;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.Notificacion;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.NotificacionRepository;
import GescolabHR.Backend.service.NotificacionServicio;
import GescolabHR.Backend.service.TareaAsistenciaAutomatica;

class NotificacionServicioTest {

	@Test
	void procesaEventoParaUsuarioYRolActivo() {
		NotificacionRepository notifRepo = mock(NotificacionRepository.class);
		EmpleadoRepository empRepo = mock(EmpleadoRepository.class);
		NotificacionServicio servicio = new NotificacionServicio(notifRepo, empRepo);

		Empleado empleado = crearEmpleado(5L, RolUsuario.ROLE_EMPLEADO);
		Empleado admin = crearEmpleado(1L, RolUsuario.ROLE_ADMIN_RRHH);

		when(empRepo.findById(5L)).thenReturn(Optional.of(empleado));
		when(empRepo.findByRolAndEstado(RolUsuario.ROLE_ADMIN_RRHH, EstadoEmpleado.ACTIVO))
				.thenReturn(List.of(admin));

		servicio.procesarEvento(NotificacionEvento.paraUsuario(
				5L, "Solicitud aprobada", "Aprobada", TipoNotificacion.APROBACION, "/mis-vacaciones", "SolicitudAusencia", 9L));
		servicio.procesarEvento(NotificacionEvento.paraRol(
				RolUsuario.ROLE_ADMIN_RRHH, "Nueva solicitud", "Pendiente", TipoNotificacion.SOLICITUD, "/vacaciones", "SolicitudAusencia", 10L));

		ArgumentCaptor<Notificacion> captor = ArgumentCaptor.forClass(Notificacion.class);
		verify(notifRepo, times(2)).save(captor.capture());

		assertEquals(5L, captor.getAllValues().get(0).getUsuario().getId());
		assertEquals("/mis-vacaciones", captor.getAllValues().get(0).getRutaDestino());
		assertEquals(1L, captor.getAllValues().get(1).getUsuario().getId());
		assertEquals(TipoNotificacion.SOLICITUD, captor.getAllValues().get(1).getTipo());
	}

	@Test
	void marcaComoLeidaSoloSiPerteneceAlUsuario() {
		NotificacionRepository notifRepo = mock(NotificacionRepository.class);
		EmpleadoRepository empRepo = mock(EmpleadoRepository.class);
		NotificacionServicio servicio = new NotificacionServicio(notifRepo, empRepo);

		Notificacion notificacion = new Notificacion();
		notificacion.setId(3L);
		notificacion.setUsuario(crearEmpleado(7L, RolUsuario.ROLE_EMPLEADO));
		notificacion.setTitulo("Aviso");
		notificacion.setMensaje("Detalle");
		notificacion.setTipo(TipoNotificacion.SISTEMA);
		notificacion.setLeida(false);
		notificacion.setFecha(LocalDateTime.now());

		when(notifRepo.findByIdAndUsuarioId(3L, 7L)).thenReturn(Optional.of(notificacion));
		when(notifRepo.findByIdAndUsuarioId(3L, 99L)).thenReturn(Optional.empty());
		when(notifRepo.save(any(Notificacion.class))).thenAnswer(inv -> inv.getArgument(0));

		NotificacionResponseDTO respuesta = servicio.marcarComoLeida(3L, 7L);
		assertTrue(respuesta.getLeida());
		assertThrows(RecursoNoEncontradoException.class, () -> servicio.marcarComoLeida(3L, 99L));
	}

	@Test
	void jobsDeAsistenciaEmitenAlertasIdempotentes() {
		AsistenciaRepository asistenciaRepo = mock(AsistenciaRepository.class);
		NotificacionRepository notifRepo = mock(NotificacionRepository.class);
		ApplicationEventPublisher publicador = mock(ApplicationEventPublisher.class);
		TareaAsistenciaAutomatica tarea = new TareaAsistenciaAutomatica(asistenciaRepo, notifRepo, publicador);

		Empleado emp = crearEmpleado(8L, RolUsuario.ROLE_EMPLEADO);
		Asistencia ausencia = new Asistencia();
		ausencia.setId(21L);
		ausencia.setEmpleado(emp);
		ausencia.setFecha(LocalDate.now().minusDays(2));
		ausencia.setEstado(EstadoAsistencia.AUSENTE);

		when(asistenciaRepo.findByFechaAndEstado(LocalDate.now().minusDays(2), EstadoAsistencia.AUSENTE))
				.thenReturn(List.of(ausencia));
		when(notifRepo.existsByUsuarioIdAndEntidadRefAndIdRefAndFechaAfter(
				eq(8L), eq("FaltaSinJustificar"), eq(21L), any(LocalDateTime.class)))
				.thenReturn(false);

		when(asistenciaRepo.buscarAusentes(LocalDate.now(), EstadoEmpleado.ACTIVO))
				.thenReturn(List.of(emp));
		when(notifRepo.existsByUsuarioIdAndEntidadRefAndFechaAfter(
				eq(8L), eq("RecordatorioEntrada"), any(LocalDateTime.class)))
				.thenReturn(false);

		assertEquals(1, tarea.notificarFaltasSinJustificar());
		assertEquals(1, tarea.recordarMarcacionEntrada());
		verify(publicador, times(2)).publishEvent(any(NotificacionEvento.class));
	}

	private Empleado crearEmpleado(Long id, RolUsuario rol) {
		Empleado empleado = new Empleado();
		empleado.setId(id);
		empleado.setRol(rol);
		empleado.setEstado(EstadoEmpleado.ACTIVO);
		return empleado;
	}
}
