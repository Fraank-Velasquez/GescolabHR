package GescolabHR.Backend.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.OrderColumn;
import lombok.Getter;
import lombok.Setter;

// Colaborador 
@Entity
@Table(name = "empleados")
@Getter
@Setter
public class Empleado {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true, length = 8)
	private String dni;

	@Column(nullable = false, length = 80)
	private String nombres;

	@Column(nullable = false, length = 80)
	private String apellidos;

	@Column(nullable = false, unique = true, length = 120)
	private String correo;

	@Column(name = "contrasena", nullable = false)
	private String contrasena;

	@Column
	private boolean debeCambiarContrasena;

	@Column
	private Boolean usuarioHabilitado = true;

	@Column(nullable = false)
	private LocalDate fechaIngreso;

	private LocalDate fechaNacimiento;

	@Column(length = 30)
	private String sexo;

	@Column(length = 80)
	private String nacionalidad;

	@Column(length = 40)
	private String estadoCivil;

	@Column(length = 240)
	private String direccion;

	@Column(length = 30)
	private String telefono;

	@Column(precision = 12, scale = 2)
	private BigDecimal remuneracionBasica;

	@ElementCollection
	@CollectionTable(name = "empleado_asignaciones", joinColumns = @JoinColumn(name = "empleado_id"))
	@OrderColumn(name = "orden")
	private List<AsignacionEmpleado> asignaciones = new ArrayList<>();

	@ElementCollection
	@CollectionTable(name = "empleado_dependientes", joinColumns = @JoinColumn(name = "empleado_id"))
	@OrderColumn(name = "orden")
	private List<Dependiente> dependientes = new ArrayList<>();

	@Column(length = 20)
	private String periodicidadPago;

	@Column(length = 100)
	private String entidadBancaria;

	@Column(length = 40)
	private String cuentaBancaria;

	@Column(length = 20)
	private String cci;

	@Column(length = 20)
	private String sistemaPensiones;

	@Column(length = 80)
	private String fondoPensiones;

	@Column(length = 30)
	private String tipoSeguro;

	@Column(length = 100)
	private String polizaSeguro;

	@Column
	private boolean asignacionFamiliar;

	private Integer numeroBeneficiarios;

	@Column(length = 120)
	private String contactoEmergencia;

	@Column(length = 60)
	private String parentescoEmergencia;

	@Column(length = 30)
	private String telefonoEmergencia;

	@Column(length = 30)
	private String nivelEducativo;

	@Column(length = 120)
	private String carrera;

	@Column(length = 160)
	private String centroEstudios;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private EstadoEmpleado estado = EstadoEmpleado.ACTIVO;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private RolUsuario rol = RolUsuario.ROLE_EMPLEADO;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "cargo_id", nullable = false)
	private Cargo cargo;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "turno_id")
	private Turno turno;

	// Saldo vacacional calculado del ciclo vigente
	@Column(nullable = false, precision = 5, scale = 1)
	private BigDecimal saldoVacaciones = BigDecimal.ZERO;

	// Nombre completo calculado para listados y respuestas
	public String obtenerNombreCompleto() {
		return nombres + " " + apellidos;
	}
}
