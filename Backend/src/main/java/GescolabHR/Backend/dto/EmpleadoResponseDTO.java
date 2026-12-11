package GescolabHR.Backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Set;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Vista de un colaborador para el directorio y las tablas
@Getter
@Setter
@AllArgsConstructor
public class EmpleadoResponseDTO {

	private Long id;
	private String dni;
	private String nombres;
	private String apellidos;
	private String nombreCompleto;
	private String correo;
	private String departamento;
	private String cargo;
	private LocalDate fechaIngreso;
	private String estado;
	private String rol;
	private BigDecimal sueldoBase;
	private String nivelCargo;
	private Long idTurno;
	private String nombreTurno;
	private LocalTime horaEntrada;
	private LocalTime horaSalida;
	private LocalTime horaRefrigerio;
	private String modalidadTurno;
	private Set<DayOfWeek> diasDescanso;
	private BigDecimal saldoVacaciones;
	private Integer antiguedadMeses;
	private boolean debeCambiarContrasena;
	private LocalDate fechaNacimiento;
	private String sexo;
	private String nacionalidad;
	private String estadoCivil;
	private String direccion;
	private String telefono;
	private BigDecimal remuneracionBasica;
	private List<AsignacionEmpleadoDTO> asignaciones;
	private String periodicidadPago;
	private String entidadBancaria;
	private String cuentaBancaria;
	private String cci;
	private String sistemaPensiones;
	private String fondoPensiones;
	private String tipoSeguro;
	private String polizaSeguro;
	private boolean asignacionFamiliar;
	private Integer numeroBeneficiarios;
	private String contactoEmergencia;
	private String parentescoEmergencia;
	private String telefonoEmergencia;
	private String nivelEducativo;
	private String carrera;
	private String centroEstudios;
	private List<DependienteDTO> dependientes;
}
