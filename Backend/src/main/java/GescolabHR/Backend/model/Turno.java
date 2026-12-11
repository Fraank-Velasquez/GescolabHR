package GescolabHR.Backend.model;

import java.time.LocalTime;
import java.time.DayOfWeek;
import java.util.LinkedHashSet;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

// Horario laboral definido que usan los colaboradores para marcar asistencia
@Entity
@Table(name = "turnos")
@Getter
@Setter
public class Turno {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 50)
	private String nombre;

	@Column(nullable = false)
	private LocalTime horaEntrada;

	@Column(nullable = false)
	private LocalTime horaSalida;

	private LocalTime horaRefrigerio;

	@Column(length = 30)
	private String modalidad = "Presencial";

	@ElementCollection
	@CollectionTable(name = "turno_dias_descanso", joinColumns = @JoinColumn(name = "turno_id"))
	@Column(name = "dia_descanso", nullable = false, length = 20)
	@Enumerated(EnumType.STRING)
	private Set<DayOfWeek> diasDescanso = new LinkedHashSet<>();
}
