package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import GescolabHR.Backend.dto.VacacionesDTO;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.EstadoSolicitud;
import GescolabHR.Backend.model.SolicitudAusencia;
import GescolabHR.Backend.model.TipoSolicitud;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.service.VacacionesServicio;

class VacacionesServicioTest {

	private final EmpleadoRepository empleadoRepository = mock(EmpleadoRepository.class);
	private final SolicitudAusenciaRepository solicitudRepository = mock(SolicitudAusenciaRepository.class);
	private final VacacionesServicio service = new VacacionesServicio(
			empleadoRepository, solicitudRepository, mock(ApplicationEventPublisher.class));

	@BeforeEach
	void configurarSolicitudesSinUso() {
		when(solicitudRepository.findByEmpleadoIdAndTipoAndEstadoAndFechaFinGreaterThanEqualAndFechaInicioLessThanEqual(
				org.mockito.ArgumentMatchers.anyLong(),
				org.mockito.ArgumentMatchers.eq(TipoSolicitud.VACACIONES),
				org.mockito.ArgumentMatchers.eq(EstadoSolicitud.APROBADA),
				org.mockito.ArgumentMatchers.any(LocalDate.class),
				org.mockito.ArgumentMatchers.any(LocalDate.class)))
				.thenReturn(List.of());
	}

	@Test
	void menorAUnAnioNoAcumulaNiPermiteSolicitar() {
		VacacionesDTO resultado = service.calcular(empleado(LocalDate.now().minusMonths(11), EstadoEmpleado.ACTIVO));

		assertEquals(new BigDecimal("0.0"), resultado.getAcumulados());
		assertEquals(new BigDecimal("0.0"), resultado.getSaldo());
		assertEquals(11, resultado.getAntiguedadMeses());
		assertFalse(resultado.getPuedeSolicitar());
	}

	@Test
	void aniversarioIniciaUnCicloNuevoSinAcreditarFraccion() {
		VacacionesDTO resultado = service.calcular(empleado(LocalDate.now().minusMonths(12), EstadoEmpleado.ACTIVO));

		assertEquals(12, resultado.getAntiguedadMeses());
		assertEquals(new BigDecimal("0.0"), resultado.getAcumulados());
		assertFalse(resultado.getPuedeSolicitar());
	}

	@Test
	void acreditaDosDiasYMedioAlCompletarUnMesDelCiclo() {
		VacacionesDTO resultado = service.calcular(empleado(LocalDate.now().minusMonths(13), EstadoEmpleado.ACTIVO));

		assertEquals(new BigDecimal("2.5"), resultado.getAcumulados());
		assertEquals(new BigDecimal("2.5"), resultado.getSaldo());
		assertTrue(resultado.getPuedeSolicitar());
	}

	@Test
	void acumulacionDelCicloNoSuperaTreintaDias() {
		VacacionesDTO resultado = service.calcular(empleado(LocalDate.now().minusMonths(23), EstadoEmpleado.ACTIVO));

		assertTrue(resultado.getAcumulados().compareTo(new BigDecimal("30.0")) <= 0);
		assertEquals(new BigDecimal("27.5"), resultado.getAcumulados());
	}

	@Test
	void solicitudesAprobadasReducenElSaldoYSeRedondeanAUnDecimal() {
		Empleado empleado = empleado(LocalDate.now().minusMonths(14), EstadoEmpleado.ACTIVO);
		SolicitudAusencia solicitud = solicitud(LocalDate.now().minusMonths(1), LocalDate.now().minusMonths(1).plusDays(1));
		when(solicitudRepository.findByEmpleadoIdAndTipoAndEstadoAndFechaFinGreaterThanEqualAndFechaInicioLessThanEqual(
				org.mockito.ArgumentMatchers.eq(empleado.getId()),
				org.mockito.ArgumentMatchers.eq(TipoSolicitud.VACACIONES),
				org.mockito.ArgumentMatchers.eq(EstadoSolicitud.APROBADA),
				org.mockito.ArgumentMatchers.any(LocalDate.class),
				org.mockito.ArgumentMatchers.any(LocalDate.class)))
				.thenReturn(List.of(solicitud));

		VacacionesDTO resultado = service.calcular(empleado);

		assertEquals(new BigDecimal("5.0"), resultado.getAcumulados());
		assertEquals(new BigDecimal("2.0"), resultado.getUsados());
		assertEquals(new BigDecimal("3.0"), resultado.getSaldo());
		assertEquals(1, resultado.getSaldo().scale());
	}

	@Test
	void solicitudQueCruzaElAniversarioDescuentaSoloLosDiasDelCicloVigente() {
		LocalDate hoy = LocalDate.now();
		LocalDate inicioCiclo = hoy.minusMonths(1);
		Empleado empleado = empleado(hoy.minusMonths(13), EstadoEmpleado.ACTIVO);
		SolicitudAusencia solicitud = solicitud(inicioCiclo.minusDays(2), inicioCiclo.plusDays(2));
		when(solicitudRepository.findByEmpleadoIdAndTipoAndEstadoAndFechaFinGreaterThanEqualAndFechaInicioLessThanEqual(
				org.mockito.ArgumentMatchers.eq(empleado.getId()),
				org.mockito.ArgumentMatchers.eq(TipoSolicitud.VACACIONES),
				org.mockito.ArgumentMatchers.eq(EstadoSolicitud.APROBADA),
				org.mockito.ArgumentMatchers.any(LocalDate.class),
				org.mockito.ArgumentMatchers.any(LocalDate.class)))
				.thenReturn(List.of(solicitud));

		VacacionesDTO resultado = service.calcular(empleado);

		assertEquals(new BigDecimal("3.0"), resultado.getUsados());
		assertEquals(BigDecimal.ZERO.setScale(1), resultado.getSaldo());
	}

	@Test
	void solicitudAprobadaFueraDelCicloNoSeIncluye() {
		Empleado empleado = empleado(LocalDate.now().minusMonths(14), EstadoEmpleado.ACTIVO);
		SolicitudAusencia solicitud = solicitud(LocalDate.now().minusMonths(13), LocalDate.now().minusMonths(13));
		when(solicitudRepository.findByEmpleadoIdAndTipoAndEstadoAndFechaFinGreaterThanEqualAndFechaInicioLessThanEqual(
				org.mockito.ArgumentMatchers.eq(empleado.getId()),
				org.mockito.ArgumentMatchers.eq(TipoSolicitud.VACACIONES),
				org.mockito.ArgumentMatchers.eq(EstadoSolicitud.APROBADA),
				org.mockito.ArgumentMatchers.any(LocalDate.class),
				org.mockito.ArgumentMatchers.any(LocalDate.class)))
				.thenReturn(List.of());

		VacacionesDTO resultado = service.calcular(empleado);

		assertEquals(BigDecimal.ZERO.setScale(1), resultado.getUsados());
		assertEquals(new BigDecimal("5.0"), resultado.getSaldo());
	}

	@Test
	void empleadoInactivoConservaSaldoPeroNoPuedeSolicitar() {
		Empleado empleado = empleado(LocalDate.now().minusMonths(13), EstadoEmpleado.INACTIVO);
		VacacionesDTO resultado = service.calcular(empleado);

		assertEquals(new BigDecimal("2.5"), resultado.getSaldo());
		assertFalse(resultado.getEmpleadoActivo());
		assertFalse(resultado.getPuedeSolicitar());

		empleado.setEstado(EstadoEmpleado.ACTIVO);
		VacacionesDTO reincorporado = service.calcular(empleado);
		assertEquals(resultado.getSaldo(), reincorporado.getSaldo());
		assertTrue(reincorporado.getPuedeSolicitar());
	}

	@Test
	void corregirFechaDeIngresoRecalculaAntiguedadYCiclo() {
		Empleado empleado = empleado(LocalDate.now().minusMonths(13), EstadoEmpleado.ACTIVO);
		assertEquals(new BigDecimal("2.5"), service.calcular(empleado).getAcumulados());

		empleado.setFechaIngreso(LocalDate.now().minusMonths(11));

		VacacionesDTO resultado = service.calcular(empleado);
		assertEquals(11, resultado.getAntiguedadMeses());
		assertEquals(BigDecimal.ZERO.setScale(1), resultado.getSaldo());
	}

	@Test
	void sincronizacionRepetidaMantieneElMismoSaldo() {
		Empleado empleado = empleado(LocalDate.now().minusMonths(13), EstadoEmpleado.ACTIVO);
		when(empleadoRepository.findByEstado(EstadoEmpleado.ACTIVO)).thenReturn(List.of(empleado));

		int primera = service.sincronizarSaldosMensuales();
		BigDecimal saldoPrimero = empleado.getSaldoVacaciones();
		int segunda = service.sincronizarSaldosMensuales();

		assertEquals(1, primera);
		assertEquals(1, segunda);
		assertEquals(new BigDecimal("2.5"), saldoPrimero);
		assertEquals(saldoPrimero, empleado.getSaldoVacaciones());
		verify(empleadoRepository, times(2)).save(empleado);
	}

	private Empleado empleado(LocalDate fechaIngreso, EstadoEmpleado estado) {
		Empleado empleado = new Empleado();
		empleado.setId(1L);
		empleado.setFechaIngreso(fechaIngreso);
		empleado.setEstado(estado);
		return empleado;
	}

	private SolicitudAusencia solicitud(LocalDate inicio, LocalDate fin) {
		SolicitudAusencia solicitud = new SolicitudAusencia();
		solicitud.setFechaInicio(inicio);
		solicitud.setFechaFin(fin);
		return solicitud;
	}
}
