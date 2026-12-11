package GescolabHR.Backend.dto;

import java.time.LocalTime;
import java.time.DayOfWeek;
import java.util.Set;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Vista de un turno para las tablas y el perfil del colaborador
@Getter
@Setter
@AllArgsConstructor
public class TurnoResponseDTO {

	private Long id;
	private String nombre;
	private LocalTime horaEntrada;
	private LocalTime horaSalida;
	private LocalTime horaRefrigerio;
	private String modalidad;
	private Set<DayOfWeek> diasDescanso;
}
