package GescolabHR.Backend.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Resultado de la verificación de un DNI contra Decolecta / RENIEC
@Getter
@Setter
@AllArgsConstructor
public class VerificacionDniDTO {

	private String dni;
	private String nombres;
	private String apellidos;
	private String nombreCompleto;
}
