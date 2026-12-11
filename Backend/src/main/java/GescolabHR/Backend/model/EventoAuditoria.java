package GescolabHR.Backend.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

// Registro inmutable de trazabilidad sobre acciones relevantes del sistema
@Entity
@Table(name = "eventos_auditoria", indexes = {
		@Index(name = "idx_auditoria_fecha", columnList = "fecha"),
		@Index(name = "idx_auditoria_usuario", columnList = "usuario"),
		@Index(name = "idx_auditoria_accion", columnList = "accion"),
		@Index(name = "idx_auditoria_entidad", columnList = "entidad")
})
@Getter
@Setter
public class EventoAuditoria {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(nullable = false, length = 120)
	private String usuario;

	@Column(nullable = false, length = 40)
	private String rol;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private AccionAuditoria accion;

	@Column(nullable = false, length = 60)
	private String entidad;

	private Long idEntidad;

	@Column(columnDefinition = "TEXT")
	private String detalle;

	@Column(length = 64)
	private String ip;
}
