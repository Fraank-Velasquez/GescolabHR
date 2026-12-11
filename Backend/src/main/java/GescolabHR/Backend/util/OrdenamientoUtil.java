package GescolabHR.Backend.util;

import java.util.Map;

import org.springframework.data.domain.Sort;

// Construye ordenamientos seguros a partir de columnas permitidas por cada endpoint
public final class OrdenamientoUtil {

	private OrdenamientoUtil() {
	}

	public static Sort construirOrden(String ordenarPor, String direccion,
			Map<String, String> camposPermitidos, Sort porDefecto) {
		if (ordenarPor == null || ordenarPor.isBlank()) {
			return porDefecto;
		}
		String campo = camposPermitidos.get(ordenarPor.trim());
		if (campo == null) {
			return porDefecto;
		}
		Sort.Direction dir = "desc".equalsIgnoreCase(direccion)
				? Sort.Direction.DESC
				: Sort.Direction.ASC;
		return Sort.by(dir, campo);
	}
}
