package GescolabHR.Backend.model;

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

// Catálogo de subtipos de solicitud con jerarquía por autoreferencia
@Entity
@Table(name = "subtipos_solicitud")
@Getter
@Setter
public class SubtipoSolicitud {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private TipoSolicitud tipo;

	@Column(nullable = false, length = 80)
	private String nombre;

	// Null = subtipo raíz; con valor = sub-subtipo
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "subtipo_padre_id")
	private SubtipoSolicitud subtipoPadre;

	@Column(nullable = false)
	private Boolean activo = Boolean.TRUE;
}
