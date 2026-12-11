package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CambiarContrasenaRequestDTO {

	@NotBlank(message = "La contraseña actual es obligatoria")
	private String contrasenaActual;

	@NotBlank(message = "La nueva contraseña es obligatoria")
	@Size(min = 8, max = 72, message = "La nueva contraseña debe tener entre 8 y 72 caracteres")
	@Pattern(regexp = "^(?=.*[A-Z])(?=.*\\d).+$", message = "La nueva contraseña debe incluir al menos una mayúscula y un número")
	private String contrasenaNueva;

	@NotBlank(message = "La confirmación de contraseña es obligatoria")
	private String confirmarContrasena;
}
