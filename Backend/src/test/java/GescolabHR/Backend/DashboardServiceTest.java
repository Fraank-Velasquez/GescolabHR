package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import GescolabHR.Backend.dto.ConteoEstadoDTO;
import GescolabHR.Backend.dto.ContratacionMensualDTO;
import GescolabHR.Backend.dto.ResumenDashboardDTO;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.DepartamentoRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.service.DashboardService;

// Indicadores del panel ejecutivo: KPIs, donas de asistencia/solicitudes y contrataciones
class DashboardServiceTest {

	private EmpleadoRepository empleadoRepository;
	private AsistenciaRepository asistenciaRepository;
	private SolicitudAusenciaRepository solicitudRepository;
	private DashboardService servicio;

	@BeforeEach
	void configurar() {
		empleadoRepository = mock(EmpleadoRepository.class);
		asistenciaRepository = mock(AsistenciaRepository.class);
		solicitudRepository = mock(SolicitudAusenciaRepository.class);
		DepartamentoRepository departamentoRepository = mock(DepartamentoRepository.class);
		servicio = new DashboardService(empleadoRepository, asistenciaRepository, solicitudRepository,
				departamentoRepository);
	}

	@Test
	void resumenIncluyeContratacionesDelMes() {
		when(empleadoRepository.contarPorFechaIngresoEntre(any(LocalDate.class), any(LocalDate.class)))
				.thenReturn(2L);

		ResumenDashboardDTO resumen = servicio.obtenerResumen();

		assertEquals(2L, resumen.getContratacionesMes());
	}

	@Test
	void estadosAsistenciaMesFiltraLosEstadosSinRegistros() {
		when(asistenciaRepository.contarEntreFechas(any(LocalDate.class), any(LocalDate.class),
				eq(EstadoAsistencia.PUNTUAL))).thenReturn(10L);
		when(asistenciaRepository.contarEntreFechas(any(LocalDate.class), any(LocalDate.class),
				eq(EstadoAsistencia.TARDANZA))).thenReturn(3L);

		List<ConteoEstadoDTO> conteos = servicio.obtenerEstadosAsistenciaMes();

		assertEquals(2, conteos.size());
		assertEquals("PUNTUAL", conteos.get(0).getEstado());
		assertEquals(10L, conteos.get(0).getTotal());
		assertEquals("TARDANZA", conteos.get(1).getEstado());
		assertEquals(3L, conteos.get(1).getTotal());
	}

	@Test
	void solicitudesPorEstadoDevuelveLosTresEstados() {
		when(solicitudRepository.contarPorEstado(GescolabHR.Backend.model.EstadoSolicitud.PENDIENTE))
				.thenReturn(4L);
		when(solicitudRepository.contarPorEstado(GescolabHR.Backend.model.EstadoSolicitud.APROBADA))
				.thenReturn(7L);
		when(solicitudRepository.contarPorEstado(GescolabHR.Backend.model.EstadoSolicitud.RECHAZADA))
				.thenReturn(1L);

		List<ConteoEstadoDTO> conteos = servicio.obtenerSolicitudesPorEstado();

		assertEquals(3, conteos.size());
		assertEquals("PENDIENTE", conteos.get(0).getEstado());
		assertEquals(4L, conteos.get(0).getTotal());
		assertEquals("APROBADA", conteos.get(1).getEstado());
		assertEquals(7L, conteos.get(1).getTotal());
		assertEquals("RECHAZADA", conteos.get(2).getEstado());
		assertEquals(1L, conteos.get(2).getTotal());
	}

	@Test
	void contratacionesRecientesDevuelveSeisMesesEnOrdenCronologico() {
		when(empleadoRepository.contarPorFechaIngresoEntre(any(LocalDate.class), any(LocalDate.class)))
				.thenReturn(1L, 2L, 3L, 4L, 5L, 6L);

		List<ContratacionMensualDTO> serie = servicio.obtenerContratacionesRecientes();

		assertEquals(6, serie.size());
		assertEquals(1L, serie.get(0).getTotal());
		assertEquals(6L, serie.get(5).getTotal());
		String[] mesesCortos = { "Ene", "Feb", "Mar", "Abr", "May", "Jun",
				"Jul", "Ago", "Set", "Oct", "Nov", "Dic" };
		int mesActual = LocalDate.now().getMonthValue();
		assertEquals(mesesCortos[mesActual - 1], serie.get(5).getMes());
		assertEquals(mesesCortos[(mesActual - 6 + 12) % 12], serie.get(0).getMes());
	}
}
