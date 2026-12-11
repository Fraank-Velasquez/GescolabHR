BEGIN;

ALTER TABLE asistencias
	ADD COLUMN IF NOT EXISTS hora_refrigerio TIME;

CREATE TABLE IF NOT EXISTS turno_dias_descanso (
	turno_id BIGINT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
	dia_descanso VARCHAR(20) NOT NULL,
	PRIMARY KEY (turno_id, dia_descanso)
);

COMMIT;
