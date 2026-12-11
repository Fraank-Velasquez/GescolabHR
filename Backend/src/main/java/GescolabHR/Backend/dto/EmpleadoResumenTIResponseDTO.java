package GescolabHR.Backend.dto;

import java.time.LocalDate;

import lombok.AllArgsConstructor;
import lombok.Getter;

// Vista reducida del colaborador para los endpoints de TI: solo los datos autorizados
@Getter
@AllArgsConstructor
public class EmpleadoResumenTIResponseDTO {

	private Long id;
	private String dni;
	private String nombres;
	private String apellidos;
	private String nombreCompleto;
	private String correo;
	private String telefono;
	private String departamento;
	private String cargo;
	private LocalDate fechaIngreso;
	private String horario;
	private String jefeDirecto;
	private String rol;
}
