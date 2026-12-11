package GescolabHR.Backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import GescolabHR.Backend.model.EstadoSolicitudRestablecimiento;
import GescolabHR.Backend.model.SolicitudRestablecimientoContrasena;

public interface SolicitudRestablecimientoContrasenaRepository
		extends JpaRepository<SolicitudRestablecimientoContrasena, Long> {

	List<SolicitudRestablecimientoContrasena> findByEstadoOrderByFechaSolicitudAsc(
			EstadoSolicitudRestablecimiento estado);

	List<SolicitudRestablecimientoContrasena> findBySolicitanteIdOrderByFechaSolicitudDesc(Long idSolicitante);

	Optional<SolicitudRestablecimientoContrasena> findByIdAndEstado(Long id,
			EstadoSolicitudRestablecimiento estado);

	boolean existsByEmpleadoIdAndEstado(Long idEmpleado, EstadoSolicitudRestablecimiento estado);
}
