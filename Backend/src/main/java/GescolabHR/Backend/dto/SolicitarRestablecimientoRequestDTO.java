package GescolabHR.Backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SolicitarRestablecimientoRequestDTO {

	@NotNull(message = "El colaborador es obligatorio")
	private Long idEmpleado;
}
