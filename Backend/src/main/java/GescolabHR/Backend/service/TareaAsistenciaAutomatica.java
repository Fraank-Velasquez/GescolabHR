package GescolabHR.Backend.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.evento.NotificacionEvento;
import GescolabHR.Backend.model.Asistencia;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.model.EstadoAsistencia;
import GescolabHR.Backend.model.EstadoEmpleado;
import GescolabHR.Backend.model.MetodoMarcacion;
import GescolabHR.Backend.model.TipoNotificacion;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.NotificacionRepository;

// Asistencia automática: registra AUSENTE al llegar la hora de entrada, cierra jornadas y emite alertas
@Service
public class TareaAsistenciaAutomatica {

	private static final Logger REGISTRO = LoggerFactory.getLogger(TareaAsistenciaAutomatica.class);

	private final AsistenciaRepository asistenciaRepository;
	private final NotificacionRepository notificacionRepository;
	private final ApplicationEventPublisher publicadorEventos;

	public TareaAsistenciaAutomatica(AsistenciaRepository asistenciaRepository,
			NotificacionRepository notificacionRepository,
			ApplicationEventPublisher publicadorEventos) {
		this.asistenciaRepository = asistenciaRepository;
		this.notificacionRepository = notificacionRepository;
		this.publicadorEventos = publicadorEventos;
	}

	// A las 00:05 cierra ayer y completa las ausencias que quedaron sin registrar.
	@Scheduled(cron = "${asistencia.cierre.cron:0 5 0 * * *}")
	@Transactional
	public void cerrarJornadasDelDia() {
		LocalDate hoy = LocalDate.now();
		LocalDate ayer = hoy.minusDays(1);
		int cerradas = cerrarJornadasAbiertas(ayer);
		int ausentes = registrarAusentes(ayer);
		REGISTRO.info("Cierre de asistencia del {}: {} ausentes registrados, {} jornadas cerradas",
				ayer, ausentes, cerradas);
	}

	// Al llegar la hora de entrada de cada turno registra AUSENTE a quien no marcó (cada minuto)
	@Scheduled(cron = "${asistencia.ausentes.cron:0 * * * * *}")
	@Transactional
	public void detectarAusentesPorHorario() {
		LocalDate hoy = LocalDate.now();
		LocalDateTime ahora = LocalDateTime.now();
		List<Empleado> sinMarcacion = asistenciaRepository.buscarAusentes(hoy, EstadoEmpleado.ACTIVO);
		int registrados = 0;
		for (Empleado empleado : sinMarcacion) {
			if (estaEnDescanso(empleado, hoy)) {
				continue;
			}
			if (asistenciaRepository.existsByEmpleadoIdAndFecha(empleado.getId(), hoy)) {
				continue;
			}
			LocalTime horaInicio = empleado.getTurno() != null
					? empleado.getTurno().getHoraEntrada()
					: LocalTime.of(8, 0);
			if (ahora.toLocalTime().isBefore(horaInicio)) {
				continue;
			}
			Asistencia asistencia = new Asistencia();
			asistencia.setEmpleado(empleado);
			asistencia.setFecha(hoy);
			asistencia.setEstado(EstadoAsistencia.AUSENTE);
			asistencia.setMetodo(MetodoMarcacion.AUTOMATICO);
			asistenciaRepository.save(asistencia);
			registrados++;
		}
		if (registrados > 0) {
			REGISTRO.info("Ausentes detectados al iniciar jornada del {}: {}", hoy, registrados);
		}
	}

	// Crea registro AUSENTE con método AUTOMATICO para activos sin marcación (idempotente)
	private int registrarAusentes(LocalDate fecha) {
		List<Empleado> sinMarcacion = asistenciaRepository.buscarAusentes(fecha, EstadoEmpleado.ACTIVO);
		int registrados = 0;
		for (Empleado empleado : sinMarcacion) {
			if (estaEnDescanso(empleado, fecha)) {
				continue;
			}
			if (asistenciaRepository.existsByEmpleadoIdAndFecha(empleado.getId(), fecha)) {
				continue;
			}
			Asistencia asistencia = new Asistencia();
			asistencia.setEmpleado(empleado);
			asistencia.setFecha(fecha);
			asistencia.setEstado(EstadoAsistencia.AUSENTE);
			asistencia.setMetodo(MetodoMarcacion.AUTOMATICO);
			asistenciaRepository.save(asistencia);
			registrados++;
		}
		return registrados;
	}

	// Una jornada que sigue abierta al cambiar el día queda como SIN_REGISTRO.
	private int cerrarJornadasAbiertas(LocalDate fecha) {
		List<Asistencia> abiertas = asistenciaRepository.buscarAbiertasPorFecha(fecha);
		for (Asistencia asistencia : abiertas) {
			asistencia.setEstado(EstadoAsistencia.SIN_REGISTRO);
			asistenciaRepository.save(asistencia);
		}
		return abiertas.size();
	}

	// Avisa al colaborador cuando mantiene una falta sin justificar cumplidos 2 días
	@Scheduled(cron = "${asistencia.alerta-faltas.cron:0 0 9 * * *}")
	@Transactional(readOnly = true)
	public int notificarFaltasSinJustificar() {
		LocalDate fechaObjetivo = LocalDate.now().minusDays(2);
		LocalDateTime inicioDia = LocalDate.now().atStartOfDay();
		List<Asistencia> ausentes = asistenciaRepository.findByFechaAndEstado(fechaObjetivo, EstadoAsistencia.AUSENTE);
		int notificadas = 0;
		for (Asistencia asistencia : ausentes) {
			Long idEmpleado = asistencia.getEmpleado().getId();
			if (notificacionRepository.existsByUsuarioIdAndEntidadRefAndIdRefAndFechaAfter(
					idEmpleado, "FaltaSinJustificar", asistencia.getId(), inicioDia)) {
				continue;
			}
			publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
					idEmpleado,
					"Falta pendiente de justificación",
					"Tienes una falta sin justificar del " + fechaObjetivo + ". Regularízala desde Mi Asistencia.",
					TipoNotificacion.ASISTENCIA,
					"/mi-asistencia",
					"FaltaSinJustificar",
					asistencia.getId()));
			notificadas++;
		}
		return notificadas;
	}

	// Recordatorio de mediodía para colaboradores activos sin marcación de entrada del día
	@Scheduled(cron = "${asistencia.recordatorio-entrada.cron:0 0 12 * * MON-FRI}")
	@Transactional(readOnly = true)
	public int recordarMarcacionEntrada() {
		LocalDate hoy = LocalDate.now();
		LocalDateTime inicioDia = hoy.atStartOfDay();
		List<Empleado> sinMarcacion = asistenciaRepository.buscarAusentes(hoy, EstadoEmpleado.ACTIVO);
		int recordatorios = 0;
		for (Empleado empleado : sinMarcacion) {
			if (estaEnDescanso(empleado, hoy)) {
				continue;
			}
			if (notificacionRepository.existsByUsuarioIdAndEntidadRefAndFechaAfter(
					empleado.getId(), "RecordatorioEntrada", inicioDia)) {
				continue;
			}
			publicadorEventos.publishEvent(NotificacionEvento.paraUsuario(
					empleado.getId(),
					"Recordatorio de marcación",
					"Aún no has registrado tu entrada del día de hoy.",
					TipoNotificacion.ASISTENCIA,
					"/mi-asistencia",
					"RecordatorioEntrada",
					null));
			recordatorios++;
		}
		return recordatorios;
	}

	private boolean estaEnDescanso(Empleado empleado, LocalDate fecha) {
		return empleado.getTurno() != null
				&& empleado.getTurno().getDiasDescanso().contains(fecha.getDayOfWeek());
	}
}
