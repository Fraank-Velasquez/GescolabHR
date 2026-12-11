package GescolabHR.Backend.dto;

import java.time.LocalTime;
import java.time.DayOfWeek;
import java.util.LinkedHashSet;
import java.util.Set;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Datos de creación o edición de un turno (horario) de la empresa
@Getter
@Setter
public class TurnoRequestDTO {

	@NotBlank(message = "El nombre del turno es obligatorio")
	@Size(min = 3, max = 50, message = "El nombre debe tener entre 3 y 50 caracteres")
	private String nombre;

	@NotNull(message = "La hora de entrada es obligatoria")
	private LocalTime horaEntrada;

	@NotNull(message = "La hora de salida es obligatoria")
	private LocalTime horaSalida;

	private LocalTime horaRefrigerio;

	private String modalidad = "Presencial";

	private Set<DayOfWeek> diasDescanso = new LinkedHashSet<>();
}
