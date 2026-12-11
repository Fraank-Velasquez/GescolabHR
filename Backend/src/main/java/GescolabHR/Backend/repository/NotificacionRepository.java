package GescolabHR.Backend.repository;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import GescolabHR.Backend.model.Notificacion;
import GescolabHR.Backend.model.TipoNotificacion;

public interface NotificacionRepository extends JpaRepository<Notificacion, Long> {

	@Query("""
			SELECT n FROM Notificacion n
			WHERE n.usuario.id = :empleadoId
			AND (:soloNoLeidas = false OR n.leida = false)
			AND (:tipo IS NULL OR n.tipo = :tipo)
			AND (:buscar IS NULL
				OR LOWER(n.titulo) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%'))
				OR LOWER(n.mensaje) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%')))
			""")
	Page<Notificacion> buscarPorUsuario(
			@Param("empleadoId") Long empleadoId,
			@Param("soloNoLeidas") boolean soloNoLeidas,
			@Param("tipo") TipoNotificacion tipo,
			@Param("buscar") String buscar,
			Pageable pageable);

	long countByUsuarioIdAndLeidaFalse(Long empleadoId);

	Optional<Notificacion> findByIdAndUsuarioId(Long id, Long empleadoId);

	@Modifying
	@Query("UPDATE Notificacion n SET n.leida = true WHERE n.usuario.id = :empleadoId AND n.leida = false")
	int marcarTodasComoLeidas(@Param("empleadoId") Long empleadoId);

	boolean existsByUsuarioIdAndEntidadRefAndIdRefAndFechaAfter(
			Long empleadoId, String entidadRef, Long idRef, LocalDateTime desde);

	boolean existsByUsuarioIdAndEntidadRefAndFechaAfter(
			Long empleadoId, String entidadRef, LocalDateTime desde);

	// Borra las contraseñas temporales vencidas para que no queden expuestas en la bandeja
	@Modifying
	@Query("UPDATE Notificacion n SET n.contrasenaTemporal = null, n.contrasenaExpira = null "
			+ "WHERE n.contrasenaExpira IS NOT NULL AND n.contrasenaExpira < :ahora")
	int purgarContrasenasExpiradas(@Param("ahora") LocalDateTime ahora);
}
