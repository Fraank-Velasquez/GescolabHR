package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ResolverSolicitudAltaDTO {

	@Pattern(regexp = "^ROLE_(EMPLEADO|ADMIN_RRHH)$", message = "El rol asignado no es válido")
	private String rol;

	@NotBlank(message = "La contraseña temporal es obligatoria")
	@Pattern(regexp = "^(?=.*[A-Z])(?=.*\\d).{8,72}$", message = "La contraseña debe tener 8–72 caracteres, una mayúscula y un número")
	private String contrasena;
}
