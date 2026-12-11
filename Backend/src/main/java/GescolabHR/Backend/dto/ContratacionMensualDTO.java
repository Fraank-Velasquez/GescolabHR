package GescolabHR.Backend.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Altas de colaboradores por mes para el gráfico de barras del dashboard
@Getter
@Setter
@AllArgsConstructor
public class ContratacionMensualDTO {

	private String mes;
	private long total;
}
