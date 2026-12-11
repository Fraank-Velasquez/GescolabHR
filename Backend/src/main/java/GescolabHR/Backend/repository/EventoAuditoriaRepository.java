package GescolabHR.Backend.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.model.EventoAuditoria;

public interface EventoAuditoriaRepository extends JpaRepository<EventoAuditoria, Long> {

	// Consulta paginada con filtros combinables por rango, usuario, acción y entidad
	@Query("""
			SELECT e FROM EventoAuditoria e
			WHERE (CAST(:fechaDesde AS timestamp) IS NULL OR e.fecha >= :fechaDesde)
			AND (CAST(:fechaHasta AS timestamp) IS NULL OR e.fecha <= :fechaHasta)
			AND (:usuario IS NULL OR LOWER(e.usuario) LIKE LOWER(CONCAT('%', CAST(:usuario AS text), '%')))
			AND (:accion IS NULL OR e.accion = :accion)
			AND (:entidad IS NULL OR LOWER(e.entidad) = LOWER(CAST(:entidad AS text)))
			AND (:buscar IS NULL
				OR LOWER(e.usuario) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%'))
				OR LOWER(e.entidad) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%'))
				OR LOWER(COALESCE(e.detalle, '')) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%'))
				OR LOWER(COALESCE(e.ip, '')) LIKE LOWER(CONCAT('%', CAST(:buscar AS text), '%')))
			""")
	Page<EventoAuditoria> buscar(
			@Param("fechaDesde") LocalDateTime fechaDesde,
			@Param("fechaHasta") LocalDateTime fechaHasta,
			@Param("usuario") String usuario,
			@Param("accion") AccionAuditoria accion,
			@Param("entidad") String entidad,
			@Param("buscar") String buscar,
			Pageable pageable);

	@Query("SELECT DISTINCT e.entidad FROM EventoAuditoria e ORDER BY e.entidad ASC")
	List<String> listarEntidadesDistintas();

	@Modifying
	@Query("DELETE FROM EventoAuditoria e WHERE e.fecha < :fechaLimite")
	int eliminarAnterioresA(@Param("fechaLimite") LocalDateTime fechaLimite);
}
