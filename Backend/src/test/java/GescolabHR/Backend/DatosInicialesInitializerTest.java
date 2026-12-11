package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import GescolabHR.Backend.initialization.DatosInicialesInitializer;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.SubtipoSolicitud;
import GescolabHR.Backend.model.TipoSolicitud;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.CargoRepository;
import GescolabHR.Backend.repository.DepartamentoRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.repository.SubtipoSolicitudRepository;
import GescolabHR.Backend.repository.TurnoRepository;
import GescolabHR.Backend.service.VacacionesServicio;

class DatosInicialesInitializerTest {

	@Test
	void completaDescansosAntiguosYSubtiposParcialesSinReemplazarConfiguracion() {
		Turno turnoAntiguo = turno("Turno antiguo", Set.of());
		Turno turnoConfigurado = turno("Turno configurado", Set.of(DayOfWeek.MONDAY));
		TurnoRepository turnoRepository = mock(TurnoRepository.class);
		when(turnoRepository.findAll()).thenReturn(List.of(turnoAntiguo, turnoConfigurado));

		EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
		when(empleadoRepository.count()).thenReturn(1L);
		when(empleadoRepository.findAll()).thenReturn(List.of(new Empleado()));
		when(empleadoRepository.existsByCorreo("ti.test@gescolab.corp")).thenReturn(true);

		SubtipoSolicitud ordinarias = new SubtipoSolicitud();
		ordinarias.setId(1L);
		ordinarias.setTipo(TipoSolicitud.VACACIONES);
		ordinarias.setNombre("Ordinarias");
		SubtipoSolicitudRepository subtipoRepository = mock(SubtipoSolicitudRepository.class);
		when(subtipoRepository.findAll()).thenReturn(List.of(ordinarias));
		AtomicLong siguienteId = new AtomicLong(2L);
		when(subtipoRepository.save(any(SubtipoSolicitud.class))).thenAnswer(invocacion -> {
			SubtipoSolicitud subtipo = invocacion.getArgument(0);
			subtipo.setId(siguienteId.getAndIncrement());
			return subtipo;
		});

		VacacionesServicio vacacionesServicio = mock(VacacionesServicio.class);
		DatosInicialesInitializer initializer = new DatosInicialesInitializer(
				mock(DepartamentoRepository.class),
				mock(CargoRepository.class),
				turnoRepository,
				empleadoRepository,
				mock(AsistenciaRepository.class),
				mock(SolicitudAusenciaRepository.class),
				subtipoRepository,
				mock(PasswordEncoder.class),
				vacacionesServicio);
		ReflectionTestUtils.setField(initializer, "correoTi", "ti.test@gescolab.corp");

		initializer.run();

		assertEquals(Set.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY), turnoAntiguo.getDiasDescanso());
		assertEquals(Set.of(DayOfWeek.MONDAY), turnoConfigurado.getDiasDescanso());
		verify(turnoRepository).saveAll(List.of(turnoAntiguo));
		verify(subtipoRepository, times(20)).save(any(SubtipoSolicitud.class));
		verify(vacacionesServicio).sincronizarSaldosMensuales();
	}

	private Turno turno(String nombre, Set<DayOfWeek> diasDescanso) {
		Turno turno = new Turno();
		turno.setNombre(nombre);
		turno.setHoraEntrada(LocalTime.of(8, 0));
		turno.setHoraSalida(LocalTime.of(17, 0));
		turno.setHoraRefrigerio(LocalTime.of(13, 0));
		turno.setDiasDescanso(diasDescanso);
		return turno;
	}
}
