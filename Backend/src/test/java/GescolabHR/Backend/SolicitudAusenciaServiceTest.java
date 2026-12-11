package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import GescolabHR.Backend.dto.SolicitudAusenciaRequestDTO;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.repository.SolicitudAusenciaRepository;
import GescolabHR.Backend.repository.SubtipoSolicitudRepository;
import GescolabHR.Backend.service.SolicitudAusenciaService;
import GescolabHR.Backend.service.VacacionesServicio;

class SolicitudAusenciaServiceTest {

	private final SolicitudAusenciaService service = new SolicitudAusenciaService(
			mock(SolicitudAusenciaRepository.class),
			mock(EmpleadoRepository.class),
			mock(AsistenciaRepository.class),
			mock(SubtipoSolicitudRepository.class),
			mock(VacacionesServicio.class),
			mock(ApplicationEventPublisher.class));

	@Test
	void exigeEvidenciaParaDescansoMedico() {
		SolicitudAusenciaRequestDTO peticion = new SolicitudAusenciaRequestDTO();
		peticion.setTipo("DESCANSO_MEDICO");

		assertThrows(ReglaNegocioException.class, () -> service.crear(peticion, 1L));
	}
}
