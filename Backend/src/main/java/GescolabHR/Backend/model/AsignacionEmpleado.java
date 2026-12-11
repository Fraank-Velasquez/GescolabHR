package GescolabHR.Backend.model;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.Setter;

@Embeddable
@Getter
@Setter
public class AsignacionEmpleado {

	@Column(name = "concepto", nullable = false, length = 100)
	private String concepto;

	@Column(name = "monto", nullable = false, precision = 12, scale = 2)
	private BigDecimal monto;
}
