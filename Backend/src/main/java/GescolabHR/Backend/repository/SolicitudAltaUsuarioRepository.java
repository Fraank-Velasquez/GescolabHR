package GescolabHR.Backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import GescolabHR.Backend.model.EstadoSolicitudAlta;
import GescolabHR.Backend.model.SolicitudAltaUsuario;

public interface SolicitudAltaUsuarioRepository extends JpaRepository<SolicitudAltaUsuario, Long> {

	List<SolicitudAltaUsuario> findByEstadoOrderByFechaSolicitudAsc(EstadoSolicitudAlta estado);

	List<SolicitudAltaUsuario> findBySolicitanteIdOrderByFechaSolicitudDesc(Long idSolicitante);

	Optional<SolicitudAltaUsuario> findByIdAndEstado(Long id, EstadoSolicitudAlta estado);
}
