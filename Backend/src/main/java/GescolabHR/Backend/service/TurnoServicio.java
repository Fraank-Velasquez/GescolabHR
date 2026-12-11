package GescolabHR.Backend.service;

import java.time.Duration;
import java.time.LocalTime;
import java.util.LinkedHashSet;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.TurnoRequestDTO;
import GescolabHR.Backend.dto.TurnoResponseDTO;
import GescolabHR.Backend.exception.RecursoDuplicadoException;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.model.Turno;
import GescolabHR.Backend.repository.TurnoRepository;

// CRUD de turnos con las reglas de jornada de la empresa (8 h + 1 h de refrigerio)
@Service
public class TurnoServicio {

	private static final LocalTime HORA_MINIMA_EMPRESA = LocalTime.of(8, 0);
	private static final LocalTime HORA_MAXIMA_EMPRESA = LocalTime.of(22, 0);
	private static final long MINUTOS_JORNADA = 9 * 60;
	private static final long MINUTOS_REFRIGERIO_MINIMOS = 3 * 60;

	private final TurnoRepository turnoRepository;

	public TurnoServicio(TurnoRepository turnoRepository) {
		this.turnoRepository = turnoRepository;
	}

	@Transactional(readOnly = true)
	public List<TurnoResponseDTO> listar() {
		return turnoRepository.findAll().stream().map(this::convertir).toList();
	}

	@Transactional
	public TurnoResponseDTO crear(TurnoRequestDTO peticion) {
		validarNombreUnico(peticion.getNombre(), null);
		validarJornada(peticion);

		Turno turno = new Turno();
		aplicarDatos(turno, peticion);
		return convertir(turnoRepository.save(turno));
	}

	@Transactional
	public TurnoResponseDTO actualizar(Long id, TurnoRequestDTO peticion) {
		Turno turno = buscarTurno(id);
		validarNombreUnico(peticion.getNombre(), id);
		validarJornada(peticion);

		aplicarDatos(turno, peticion);
		return convertir(turnoRepository.save(turno));
	}

	private void aplicarDatos(Turno turno, TurnoRequestDTO peticion) {
		turno.setNombre(peticion.getNombre().trim());
		turno.setHoraEntrada(peticion.getHoraEntrada());
		turno.setHoraSalida(peticion.getHoraSalida());
		turno.setHoraRefrigerio(peticion.getHoraRefrigerio());
		turno.setDiasDescanso(peticion.getDiasDescanso() == null
				? new LinkedHashSet<>()
				: new LinkedHashSet<>(peticion.getDiasDescanso()));
		turno.setModalidad(peticion.getModalidad() == null || peticion.getModalidad().isBlank()
				? "Presencial"
				: peticion.getModalidad().trim());
	}

	// Ventana de la empresa, duración exacta de 9 h y refrigerio dentro de la jornada
	private void validarJornada(TurnoRequestDTO peticion) {
		LocalTime entrada = peticion.getHoraEntrada();
		LocalTime salida = peticion.getHoraSalida();
		LocalTime refrigerio = peticion.getHoraRefrigerio();

		if (entrada.isBefore(HORA_MINIMA_EMPRESA)) {
			throw new ReglaNegocioException("La hora de entrada no puede ser anterior a las 08:00");
		}
		if (salida.isAfter(HORA_MAXIMA_EMPRESA)) {
			throw new ReglaNegocioException("La hora de salida no puede ser posterior a las 22:00");
		}
		if (Duration.between(entrada, salida).toMinutes() != MINUTOS_JORNADA) {
			throw new ReglaNegocioException(
					"La jornada debe durar exactamente 9 horas (8 de trabajo más 1 de refrigerio)");
		}
		if (refrigerio != null
				&& (refrigerio.isBefore(entrada.plusMinutes(MINUTOS_REFRIGERIO_MINIMOS))
						|| refrigerio.isAfter(salida.minusMinutes(MINUTOS_REFRIGERIO_MINIMOS)))) {
			throw new ReglaNegocioException(
					"El refrigerio debe quedar dentro de la jornada: al menos 3 horas después de la entrada y 3 horas antes de la salida");
		}
	}

	private void validarNombreUnico(String nombre, Long idExcluir) {
		boolean duplicado = turnoRepository.findAll().stream()
				.anyMatch(turno -> turno.getNombre().equalsIgnoreCase(nombre.trim())
						&& !turno.getId().equals(idExcluir));
		if (duplicado) {
			throw new RecursoDuplicadoException("Ya existe un turno con el nombre " + nombre.trim());
		}
	}

	private Turno buscarTurno(Long id) {
		return turnoRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Turno no encontrado con id " + id));
	}

	private TurnoResponseDTO convertir(Turno turno) {
		return new TurnoResponseDTO(turno.getId(), turno.getNombre(), turno.getHoraEntrada(),
				turno.getHoraSalida(), turno.getHoraRefrigerio(), turno.getModalidad(),
				new LinkedHashSet<>(turno.getDiasDescanso()));
	}
}
