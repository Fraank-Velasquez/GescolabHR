package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Justificación aplicada a una marcación: tipo, motivo, descripción y evidencia PDF
@Getter
@Setter
public class JustificacionAsistenciaDTO {

	@NotNull(message = "El tipo de justificación es obligatorio")
	private String tipo;

	@NotBlank(message = "El motivo es obligatorio")
	@Size(min = 5, max = 500, message = "El motivo debe tener entre 5 y 500 caracteres")
	private String motivo;

	@Size(max = 2000, message = "La descripción no puede superar los 2000 caracteres")
	private String descripcion;

	// Ruta del PDF devuelto por POST /api/archivos/evidencias
	private String evidenciaRuta;
}
