package GescolabHR.Backend.dto;

import java.math.BigDecimal;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Estado del ciclo vacacional de un colaborador
@Getter
@Setter
@AllArgsConstructor
public class VacacionesDTO {

	private BigDecimal acumulados;
	private BigDecimal usados;
	private BigDecimal saldo;
	private Integer antiguedadMeses;
	private Boolean puedeSolicitar;
	private Boolean empleadoActivo;
}
