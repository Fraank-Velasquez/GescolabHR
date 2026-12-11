package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CambiarRolRequestDTO {

	@NotBlank(message = "El rol es obligatorio")
	@Pattern(regexp = "^ROLE_(EMPLEADO|ADMIN_RRHH|TI)$", message = "El rol indicado no es válido")
	private String rol;
}
