package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import GescolabHR.Backend.util.OrdenamientoUtil;

class OrdenamientoUtilTest {

	private static final Map<String, String> CAMPOS = Map.of(
			"dni", "dni",
			"departamento", "cargo.departamento.nombre");

	private static final Sort DEFECTO = Sort.by(Sort.Direction.ASC, "apellidos");

	@Test
	void devuelveOrdenPorDefectoCuandoColumnaEsNulaODesconocida() {
		assertEquals(DEFECTO, OrdenamientoUtil.construirOrden(null, "desc", CAMPOS, DEFECTO));
		assertEquals(DEFECTO, OrdenamientoUtil.construirOrden("noExiste", "desc", CAMPOS, DEFECTO));
	}

	@Test
	void mapeaColumnaPermitidaYDireccion() {
		Sort resultado = OrdenamientoUtil.construirOrden("departamento", "desc", CAMPOS, DEFECTO);
		assertEquals(Sort.by(Sort.Direction.DESC, "cargo.departamento.nombre"), resultado);

		Sort ascendente = OrdenamientoUtil.construirOrden("dni", "otro", CAMPOS, DEFECTO);
		assertEquals(Sort.by(Sort.Direction.ASC, "dni"), ascendente);
	}
}
