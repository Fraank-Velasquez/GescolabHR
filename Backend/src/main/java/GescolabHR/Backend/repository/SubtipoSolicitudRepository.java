package GescolabHR.Backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import GescolabHR.Backend.model.SubtipoSolicitud;
import GescolabHR.Backend.model.TipoSolicitud;

public interface SubtipoSolicitudRepository extends JpaRepository<SubtipoSolicitud, Long> {

	List<SubtipoSolicitud> findByTipoAndActivoTrueAndSubtipoPadreIsNullOrderByNombre(TipoSolicitud tipo);

	List<SubtipoSolicitud> findBySubtipoPadreIdAndActivoTrueOrderByNombre(Long idPadre);
}
