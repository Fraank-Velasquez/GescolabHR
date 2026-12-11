package GescolabHR.Backend.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Conteo genérico por estado para las donas del dashboard
@Getter
@Setter
@AllArgsConstructor
public class ConteoEstadoDTO {

	private String estado;
	private long total;
}
