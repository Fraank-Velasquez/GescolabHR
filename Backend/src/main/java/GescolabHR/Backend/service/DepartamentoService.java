package GescolabHR.Backend.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import GescolabHR.Backend.dto.DetalleDepartamentoDTO;
import GescolabHR.Backend.dto.DepartamentoRequestDTO;
import GescolabHR.Backend.dto.DepartamentoResponseDTO;
import GescolabHR.Backend.model.Departamento;
import GescolabHR.Backend.exception.RecursoDuplicadoException;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.repository.CargoRepository;
import GescolabHR.Backend.repository.DepartamentoRepository;
import GescolabHR.Backend.repository.EmpleadoRepository;

// Gestiona el maestro-detalle de departamentos y sus métricas
@Service
public class DepartamentoService {

	private final DepartamentoRepository departamentoRepository;
	private final CargoRepository cargoRepository;
	private final EmpleadoRepository empleadoRepository;

	public DepartamentoService(DepartamentoRepository departamentoRepository,
			CargoRepository cargoRepository,
			EmpleadoRepository empleadoRepository) {
		this.departamentoRepository = departamentoRepository;
		this.cargoRepository = cargoRepository;
		this.empleadoRepository = empleadoRepository;
	}

	@Transactional(readOnly = true)
	public List<DepartamentoResponseDTO> listar(String buscar) {
		return departamentoRepository.buscar(normalizar(buscar)).stream()
				.filter(Departamento::getEstado)
				.map(this::convertir)
				.toList();
	}

	@Transactional(readOnly = true)
	public DetalleDepartamentoDTO obtenerDetalle(Long id) {
		Departamento departamento = buscarDepartamento(id);
		BigDecimal masaSalarial = cargoRepository.sumarMasaSalarial(id);
		return new DetalleDepartamentoDTO(
				departamento.getId(),
				departamento.getCodigo(),
				departamento.getNombre(),
				departamento.getDescripcion(),
				departamento.getResponsable(),
				empleadoRepository.contarActivosPorDepartamento(id),
				cargoRepository.contarCargosActivos(id),
				masaSalarial);
	}

	@Transactional
	public DepartamentoResponseDTO crear(DepartamentoRequestDTO peticion) {
		if (departamentoRepository.buscar(peticion.getNombre()).stream()
				.anyMatch(d -> d.getNombre().equalsIgnoreCase(peticion.getNombre()))) {
			throw new RecursoDuplicadoException("Ya existe un departamento con ese nombre");
		}

		Departamento departamento = new Departamento();
		departamento.setCodigo(generarCodigo());
		aplicarDatos(departamento, peticion);
		return convertir(departamentoRepository.save(departamento));
	}

	@Transactional
	public DepartamentoResponseDTO actualizar(Long id, DepartamentoRequestDTO peticion) {
		Departamento departamento = buscarDepartamento(id);

		departamentoRepository.findByNombreIgnoreCase(peticion.getNombre().trim())
				.filter(existente -> !existente.getId().equals(id))
				.ifPresent(existente -> {
					throw new RecursoDuplicadoException("Ya existe un departamento con ese nombre");
				});

		// El código no se edita: se conserva el generado en el alta
		aplicarDatos(departamento, peticion);
		return convertir(departamentoRepository.save(departamento));
	}

	@Transactional
	public void eliminar(Long id) {
		Departamento departamento = buscarDepartamento(id);
		departamento.setEstado(false);
		departamentoRepository.save(departamento);
	}

	private void aplicarDatos(Departamento departamento, DepartamentoRequestDTO peticion) {
		departamento.setNombre(peticion.getNombre());
		departamento.setDescripcion(peticion.getDescripcion());
		departamento.setResponsable(peticion.getResponsable());
		departamento.setEstado(peticion.getEstado() == null || peticion.getEstado());
	}

	// Genera el siguiente correlativo en el formato DEP-001, DEP-002, ...
	private String generarCodigo() {
		int maximo = departamentoRepository.findAll().stream()
				.map(Departamento::getCodigo)
				.filter(codigo -> codigo != null && codigo.startsWith("DEP-"))
				.map(codigo -> codigo.substring(4))
				.filter(sufijo -> sufijo.chars().allMatch(Character::isDigit))
				.mapToInt(Integer::parseInt)
				.max()
				.orElse(0);
		String generado;
		int intento = maximo;
		do {
			intento++;
			generado = String.format("DEP-%03d", intento);
		} while (departamentoRepository.findByCodigo(generado).isPresent());
		return generado;
	}

	private Departamento buscarDepartamento(Long id) {
		return departamentoRepository.findById(id)
				.orElseThrow(() -> new RecursoNoEncontradoException("Departamento no encontrado con id " + id));
	}

	private String normalizar(String buscar) {
		return buscar == null || buscar.isBlank() ? null : buscar.trim();
	}

	private DepartamentoResponseDTO convertir(Departamento departamento) {
		return new DepartamentoResponseDTO(
				departamento.getId(),
				departamento.getCodigo(),
				departamento.getNombre(),
				departamento.getDescripcion(),
				departamento.getResponsable(),
				departamento.getEstado(),
				empleadoRepository.contarActivosPorDepartamento(departamento.getId()),
				cargoRepository.contarCargosActivos(departamento.getId()));
	}
}
