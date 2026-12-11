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
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

// Notificación in-app dirigida a un colaborador con enlace directo al módulo origen
@Entity
@Table(name = "notificaciones", indexes = {
		@Index(name = "idx_notificacion_usuario_leida", columnList = "empleado_id, leida"),
		@Index(name = "idx_notificacion_fecha", columnList = "fecha")
})
@Getter
@Setter
public class Notificacion {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "empleado_id", nullable = false)
	private Empleado usuario;

	@Column(nullable = false, length = 150)
	private String titulo;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String mensaje;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private TipoNotificacion tipo;

	@Column(nullable = false)
	private Boolean leida = false;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(length = 200)
	private String rutaDestino;

	@Column(length = 60)
	private String entidadRef;

	private Long idRef;

	// Contraseña temporal que TI entrega a RR. HH.; solo vive hasta su expiración
	@Column(length = 72)
	private String contrasenaTemporal;

	private LocalDateTime contrasenaExpira;
}
