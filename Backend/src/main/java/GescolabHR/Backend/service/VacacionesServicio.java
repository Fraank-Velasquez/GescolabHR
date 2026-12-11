package GescolabHR.Backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.VacacionesDTO;
import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.EstadoSolicitud;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.SolicitudAusencia;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.model.TipoSolicitud;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;

// Motor de acumulación vacacional por aniversario de ingreso
@Service
public class VacacionesServicio {

	private static final Logger REGISTRO = LoggerFactory.getLogger(VacacionesServicio.class);
	private static final BigDecimal DIAS_POR_MES = new BigDecimal("2.5");
	private static final BigDecimal TOPE_CICLO = new BigDecimal("30");
	private static final int MESES_MINIMOS = 12;

	private final EmpleadoRepository empleadoRepository;
	private final SolicitudAusenciaRepository solicitudRepository;
	private final ApplicationEventPublisher publicadorEventos;

	public VacacionesServicio(EmpleadoRepository empleadoRepository,
			SolicitudAusenciaRepository solicitudRepository,
			ApplicationEventPublisher publicadorEventos) {
		this.empleadoRepository = empleadoRepository;
		this.solicitudRepository = solicitudRepository;
		this.publicadorEventos = publicadorEventos;
	}

	// Calcula el estado del ciclo vigente sin persistir (idempotente)
	@Transactional(readOnly = true)
	public VacacionesDTO calcular(Long idEmpleado) {
		Empleado empleado = empleadoRepository.findById(idEmpleado)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));
		return calcular(empleado);
	}

	@Transactional(readOnly = true)
	public VacacionesDTO calcular(Empleado empleado) {
		LocalDate hoy = LocalDate.now();
		LocalDate fechaIngreso = empleado.getFechaIngreso();
		int antiguedadMeses = mesesCompletados(fechaIngreso, hoy);

		LocalDate inicioCiclo = inicioCicloVigente(fechaIngreso, hoy);

		// El aniversario inicia ciclo nuevo; solo se acreditan meses completos, nunca fracciones.
		int mesesDelCiclo = mesesCompletados(inicioCiclo, hoy);
		BigDecimal acumulados = antiguedadMeses < MESES_MINIMOS
				? BigDecimal.ZERO
				: DIAS_POR_MES.multiply(BigDecimal.valueOf(mesesDelCiclo));
		// El saldo acumulado nunca supera 30 días por ciclo.
		if (acumulados.compareTo(TOPE_CICLO) > 0) {
			acumulados = TOPE_CICLO;
		}

		LocalDate finCiclo = inicioCiclo.plusYears(1).minusDays(1);
		List<SolicitudAusencia> solicitudesAprobadas =
				solicitudRepository.findByEmpleadoIdAndTipoAndEstadoAndFechaFinGreaterThanEqualAndFechaInicioLessThanEqual(
						empleado.getId(),
						TipoSolicitud.VACACIONES,
						EstadoSolicitud.APROBADA,
						inicioCiclo,
						finCiclo);
		// En solicitudes que cruzan el aniversario solo se descuentan los días dentro del ciclo vigente.
		BigDecimal usados = solicitudesAprobadas.stream()
				.map(solicitud -> {
					LocalDate desde = solicitud.getFechaInicio().isAfter(inicioCiclo)
							? solicitud.getFechaInicio()
							: inicioCiclo;
					LocalDate hasta = solicitud.getFechaFin().isBefore(finCiclo)
							? solicitud.getFechaFin()
							: finCiclo;
					long dias = ChronoUnit.DAYS.between(desde, hasta) + 1;
					return BigDecimal.valueOf(Math.max(0, dias));
				})
				.reduce(BigDecimal.ZERO, BigDecimal::add);
		BigDecimal saldo = acumulados.subtract(usados);
		if (saldo.compareTo(BigDecimal.ZERO) < 0) {
			saldo = BigDecimal.ZERO;
		}

		// Inactivar no reinicia el cálculo por fechaIngreso, pero bloquea solicitudes hasta la reactivación.
		boolean empleadoActivo = empleado.getEstado() == EstadoEmpleado.ACTIVO;
		boolean puedeSolicitar = empleadoActivo
				&& antiguedadMeses >= MESES_MINIMOS
				&& saldo.compareTo(BigDecimal.ZERO) > 0;
		return new VacacionesDTO(acumulados.setScale(1, RoundingMode.HALF_UP),
				usados.setScale(1, RoundingMode.HALF_UP),
				saldo.setScale(1, RoundingMode.HALF_UP),
				antiguedadMeses, puedeSolicitar, empleadoActivo);
	}

	// Persiste el saldo como respaldo del motor (job mensual y eventos de aprobación)
	@Transactional
	public VacacionesDTO sincronizarSaldo(Long idEmpleado) {
		Empleado empleado = empleadoRepository.findById(idEmpleado)
				.orElseThrow(() -> new RecursoNoEncontradoException("Colaborador no encontrado"));
		VacacionesDTO vacaciones = calcular(empleado);
		empleado.setSaldoVacaciones(vacaciones.getSaldo());
		empleadoRepository.save(empleado);
		return vacaciones;
	}

	// Inicio del ciclo vigente: último aniversario de ingreso no posterior a hoy
	private LocalDate inicioCicloVigente(LocalDate fechaIngreso, LocalDate hoy) {
		// Cada aniversario reinicia el ciclo, incluso cuando el aniversario cae en fin de mes.
		if (fechaIngreso.isAfter(hoy)) {
			return fechaIngreso;
		}
		long anios = hoy.getYear() - fechaIngreso.getYear();
		LocalDate aniversario = fechaIngreso.plusYears(anios);
		if (aniversario.isAfter(hoy)) {
			aniversario = aniversario.minusYears(1);
		}
		return aniversario;
	}

	// Cuenta meses calendario completos; por ejemplo, 31 de enero a 28 de febrero es un mes.
	private int mesesCompletados(LocalDate desde, LocalDate hasta) {
		if (desde.isAfter(hasta)) {
			return 0;
		}
		int meses = (hasta.getYear() - desde.getYear()) * 12
				+ hasta.getMonthValue() - desde.getMonthValue();
		if (desde.plusMonths(meses).isAfter(hasta)) {
			meses--;
		}
		return Math.max(0, meses);
	}

	// Job mensual de respaldo: recalcula, persiste y notifica el resumen a RR.HH.
	@Scheduled(cron = "0 0 3 1 * *")
	@Transactional
	public void sincronizarSaldosMensualesProgramado() {
		int actualizados = sincronizarSaldosMensuales();
		publicadorEventos.publishEvent(NotificacionEvento.paraRol(
				RolUsuario.ROLE_ADMIN_RRHH,
				"Saldos vacacionales actualizados",
				"Se ejecutó la sincronización mensual de saldos vacacionales para " + actualizados + " colaboradores activos.",
				TipoNotificacion.SISTEMA,
				"/vacaciones",
				"Vacaciones",
				null));
	}

	// Recalcula y persiste el saldo de todos los activos (usado también en arranque)
	@Transactional
	public int sincronizarSaldosMensuales() {
		List<Empleado> activos = empleadoRepository.findByEstado(EstadoEmpleado.ACTIVO);
		for (Empleado empleado : activos) {
			VacacionesDTO vacaciones = calcular(empleado);
			empleado.setSaldoVacaciones(vacaciones.getSaldo());
			empleadoRepository.save(empleado);
		}
		REGISTRO.info("Sincronización mensual de saldos vacacionales: {} colaboradores", activos.size());
		return activos.size();
	}
}
