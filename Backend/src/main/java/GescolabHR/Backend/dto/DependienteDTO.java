package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Datos de un hijo o beneficiario del colaborador
@Getter
@Setter
public class DependienteDTO {

	@NotBlank(message = "El tipo de documento del dependiente es obligatorio")
	@Pattern(regexp = "^(DNI|CE|PASAPORTE)$", message = "El tipo de documento debe ser DNI, CE o PASAPORTE")
	private String tipoDocumento;

	@NotBlank(message = "El número de documento del dependiente es obligatorio")
	@Size(max = 20, message = "El número de documento no puede superar los 20 caracteres")
	private String numeroDocumento;

	@NotBlank(message = "Los nombres del dependiente son obligatorios")
	@Size(min = 2, max = 80, message = "Los nombres deben tener entre 2 y 80 caracteres")
	private String nombres;

	@NotBlank(message = "Los apellidos del dependiente son obligatorios")
	@Size(min = 2, max = 80, message = "Los apellidos deben tener entre 2 y 80 caracteres")
	private String apellidos;

	@Size(max = 160, message = "El nombre del archivo no puede superar los 160 caracteres")
	private String nombreArchivoDni;

	private String archivoDniBase64;
}
