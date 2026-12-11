package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.context.ApplicationEventPublisher;

import GescolabHR.Backend.dto.AsistenciaResponseDTO;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.Asistencia;
import GescolabHR.Backend.model.Cargo;
import GescolabHR.Backend.model.Departamento;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.MetodoMarcacion;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.NotificacionRepository;
import GescolabHR.Backend.service.AsistenciaService;
import GescolabHR.Backend.service.TareaAsistenciaAutomatica;

class AsistenciaFase6Test {

	@Test
	void entradaActualizaAusenciaAutomaticaYRespetaElMetodo() {
		AsistenciaRepository asistenciaRepository = mock(AsistenciaRepository.class);
		Empleado empleado = empleado(1L);
		Asistencia ausencia = new Asistencia();
		ausencia.setEmpleado(empleado);
		ausencia.setFecha(LocalDate.now());
		ausencia.setEstado(EstadoAsistencia.AUSENTE);
		ausencia.setMetodo(MetodoMarcacion.AUTOMATICO);

		EmpleadoRepository empleadoRepository = empleadoRepositoryMock(empleado);
		when(asistenciaRepository.findByEmpleadoIdAndFecha(1L, LocalDate.now())).thenReturn(Optional.of(ausencia));
		when(asistenciaRepository.save(any(Asistencia.class))).thenAnswer(invocacion -> invocacion.getArgument(0));
		AsistenciaService service = new AsistenciaService(asistenciaRepository, empleadoRepository,
				mock(ApplicationEventPublisher.class), 5);

		AsistenciaResponseDTO resultado = service.marcarEntrada(1L, MetodoMarcacion.APP_MOVIL);

		assertNotNull(resultado.getHoraEntrada());
		assertTrue(Set.of(EstadoAsistencia.PUNTUAL.name(), EstadoAsistencia.TARDANZA.name())
				.contains(resultado.getEstado()));
		assertEquals(MetodoMarcacion.APP_MOVIL.name(), resultado.getMetodo());
		verify(asistenciaRepository).save(ausencia);
	}

	@Test
	void noPermiteMarcarEnUnDiaDeDescansoConfigurado() {
		EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
		AsistenciaRepository asistenciaRepository = mock(AsistenciaRepository.class);
		Empleado empleado = empleado(2L);
		Turno turno = new Turno();
		turno.setDiasDescanso(Set.of(LocalDate.now().getDayOfWeek()));
		empleado.setTurno(turno);
		when(empleadoRepository.findById(2L)).thenReturn(Optional.of(empleado));
		AsistenciaService service = new AsistenciaService(asistenciaRepository, empleadoRepository,
				mock(ApplicationEventPublisher.class), 5);

		assertThrows(ReglaNegocioException.class,
				() -> service.marcarEntrada(2L, MetodoMarcacion.PORTAL_WEB));
		verify(asistenciaRepository, never()).save(any(Asistencia.class));
	}

	@Test
	void listadoDeDescansosIncluyeSoloColaboradoresActivosConEseDiaConfigurado() {
		EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
		Empleado empleado = empleado(7L);
		Turno turno = new Turno();
		turno.setDiasDescanso(Set.of(LocalDate.now().getDayOfWeek()));
		empleado.setTurno(turno);
		when(empleadoRepository.findByEstado(EstadoEmpleado.ACTIVO)).thenReturn(List.of(empleado));
		AsistenciaService service = new AsistenciaService(mock(AsistenciaRepository.class), empleadoRepository,
				mock(ApplicationEventPublisher.class), 5);

		Page<AsistenciaResponseDTO> resultado = service.listarDiasDescanso(
				LocalDate.now(), null, null, PageRequest.of(0, 10));

		assertEquals(1, resultado.getTotalElements());
		assertEquals("DIA_DESCANSO", resultado.getContent().get(0).getEstado());
		assertEquals(empleado.getId(), resultado.getContent().get(0).getIdEmpleado());
	}

	@Test
	void registraLaHoraDeRefrigerioEnLaAsistencia() {
		EmpleadoRepository empleadoRepository = empleadoRepositoryMock(empleado(3L));
		AsistenciaRepository asistenciaRepository = mock(AsistenciaRepository.class);
		Asistencia asistencia = new Asistencia();
		asistencia.setEmpleado(empleado(3L));
		asistencia.setFecha(LocalDate.now());
		asistencia.setHoraEntrada(java.time.LocalTime.of(8, 0));
		asistencia.setEstado(EstadoAsistencia.PUNTUAL);
		when(asistenciaRepository.findByEmpleadoIdAndFecha(3L, LocalDate.now())).thenReturn(Optional.of(asistencia));
		when(asistenciaRepository.save(any(Asistencia.class))).thenAnswer(invocacion -> invocacion.getArgument(0));
		AsistenciaService service = new AsistenciaService(asistenciaRepository, empleadoRepository,
				mock(ApplicationEventPublisher.class), 5);

		AsistenciaResponseDTO resultado = service.registrarRefrigerio(3L);

		assertNotNull(resultado.getHoraRefrigerio());
		verify(asistenciaRepository).save(asistencia);
	}

	@Test
	void jobCierraAyerYDetectaAusentesSegunElHorario() {
		AsistenciaRepository asistenciaRepository = mock(AsistenciaRepository.class);
		Empleado descanso = empleado(4L);
		Turno turnoDescanso = new Turno();
		turnoDescanso.setDiasDescanso(Set.of(LocalDate.now().getDayOfWeek()));
		descanso.setTurno(turnoDescanso);
		Empleado trabaja = empleado(5L);
		Turno turnoTrabaja = new Turno();
		turnoTrabaja.setHoraEntrada(java.time.LocalTime.of(0, 0));
		turnoTrabaja.setDiasDescanso(Set.of());
		trabaja.setTurno(turnoTrabaja);

		Asistencia abierta = new Asistencia();
		abierta.setEmpleado(trabaja);
		abierta.setFecha(LocalDate.now().minusDays(1));
		abierta.setHoraEntrada(java.time.LocalTime.of(8, 0));
		abierta.setEstado(EstadoAsistencia.EN_CURSO);

		when(asistenciaRepository.buscarAbiertasPorFecha(LocalDate.now().minusDays(1))).thenReturn(List.of(abierta));
		when(asistenciaRepository.buscarAusentes(LocalDate.now(), EstadoEmpleado.ACTIVO))
				.thenReturn(List.of(descanso, trabaja));
		when(asistenciaRepository.existsByEmpleadoIdAndFecha(5L, LocalDate.now())).thenReturn(false);
		TareaAsistenciaAutomatica job = new TareaAsistenciaAutomatica(asistenciaRepository,
				mock(NotificacionRepository.class), mock(ApplicationEventPublisher.class));

		job.cerrarJornadasDelDia();
		job.detectarAusentesPorHorario();

		assertEquals(EstadoAsistencia.SIN_REGISTRO, abierta.getEstado());
		assertNull(abierta.getHoraSalida());
		verify(asistenciaRepository, never()).existsByEmpleadoIdAndFecha(4L, LocalDate.now());
		ArgumentCaptor<Asistencia> guardadas = ArgumentCaptor.forClass(Asistencia.class);
		verify(asistenciaRepository, times(2)).save(guardadas.capture());
		assertEquals(1L, guardadas.getAllValues().stream()
				.filter(asistencia -> asistencia.getFecha().equals(LocalDate.now())
						&& asistencia.getEstado() == EstadoAsistencia.AUSENTE)
				.count());
	}

	@Test
	void jobEsIdempotenteSiLaAusenciaYaEstaRegistrada() {
		AsistenciaRepository asistenciaRepository = mock(AsistenciaRepository.class);
		Empleado empleado = empleado(6L);
		when(asistenciaRepository.buscarAusentes(LocalDate.now(), EstadoEmpleado.ACTIVO)).thenReturn(List.of(empleado));
		when(asistenciaRepository.existsByEmpleadoIdAndFecha(6L, LocalDate.now())).thenReturn(true);
		TareaAsistenciaAutomatica job = new TareaAsistenciaAutomatica(asistenciaRepository,
				mock(NotificacionRepository.class), mock(ApplicationEventPublisher.class));

		job.detectarAusentesPorHorario();

		verify(asistenciaRepository, never()).save(any(Asistencia.class));
	}

	private Empleado empleado(Long id) {
		Empleado empleado = new Empleado();
		empleado.setId(id);
		empleado.setDni("12345678");
		empleado.setNombres("Ana");
		empleado.setApellidos("Prueba");
		empleado.setEstado(EstadoEmpleado.ACTIVO);
		Cargo cargo = mock(Cargo.class);
		Departamento departamento = mock(Departamento.class);
		when(cargo.getNombre()).thenReturn("Analista");
		when(cargo.getDepartamento()).thenReturn(departamento);
		when(departamento.getNombre()).thenReturn("RRHH");
		when(departamento.getId()).thenReturn(1L);
		empleado.setCargo(cargo);
		return empleado;
	}

	private EmpleadoRepository empleadoRepositoryMock(Empleado empleado) {
		EmpleadoRepository repository = mock(EmpleadoRepository.class);
		when(repository.findById(empleado.getId())).thenReturn(Optional.of(empleado));
		return repository;
	}
}
