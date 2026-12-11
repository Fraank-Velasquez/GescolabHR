package GescolabHR.Backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.Setter;

// Hijo o beneficiario del colaborador con su documento de identidad
@Embeddable
@Getter
@Setter
public class Dependiente {

	@Column(name = "tipo_documento", nullable = false, length = 20)
	private String tipoDocumento;

	@Column(name = "numero_documento", nullable = false, length = 20)
	private String numeroDocumento;

	@Column(name = "nombres", nullable = false, length = 80)
	private String nombres;

	@Column(name = "apellidos", nullable = false, length = 80)
	private String apellidos;

	@Column(name = "nombre_archivo_dni", length = 160)
	private String nombreArchivoDni;

	@Column(name = "archivo_dni_base64", columnDefinition = "text")
	private String archivoDniBase64;
}
