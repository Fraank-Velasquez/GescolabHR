package GescolabHR.Backend.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AsignacionEmpleadoDTO {

	@NotBlank(message = "El concepto de la asignación es obligatorio")
	@Size(max = 100, message = "El concepto no puede superar los 100 caracteres")
	private String concepto;

	@NotNull(message = "El monto de la asignación es obligatorio")
	@Positive(message = "El monto de la asignación debe ser positivo")
	private BigDecimal monto;
}
