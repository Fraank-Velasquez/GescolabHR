package GescolabHR.Backend.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

// Solicitud de RR. HH. a TI para restablecer la contraseña de un colaborador con usuario activo
@Entity
@Table(name = "solicitudes_restablecimiento_contrasena")
@Getter
@Setter
public class SolicitudRestablecimientoContrasena {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "empleado_id", nullable = false)
	private Empleado empleado;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "solicitante_id", nullable = false)
	private Empleado solicitante;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private EstadoSolicitudRestablecimiento estado = EstadoSolicitudRestablecimiento.PENDIENTE;

	@Column(length = 500)
	private String motivoRechazo;

	@Column(nullable = false)
	private LocalDateTime fechaSolicitud;

	private LocalDateTime fechaResolucion;
}
