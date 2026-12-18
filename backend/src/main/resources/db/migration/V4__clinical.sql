CREATE TABLE encounter (
    id               BIGSERIAL PRIMARY KEY,
    institution_id   BIGINT       NOT NULL REFERENCES institution(id),
    patient_id       BIGINT       NOT NULL REFERENCES patient(id),
    doctor_id        BIGINT       NOT NULL REFERENCES app_user(id),
    appointment_id   BIGINT       REFERENCES appointment(id),
    status           VARCHAR(20)  NOT NULL,
    visit_date       TIMESTAMP    NOT NULL,
    chief_complaint  VARCHAR(500),
    diagnosis        VARCHAR(500),
    notes            VARCHAR(4000),
    completed_at     TIMESTAMP,
    created_by       BIGINT       REFERENCES app_user(id),
    created_at       TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP    NOT NULL DEFAULT now()
);

-- One consultation per appointment
CREATE UNIQUE INDEX uq_encounter_appointment ON encounter (appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX idx_encounter_patient ON encounter (institution_id, patient_id, visit_date DESC);
CREATE INDEX idx_encounter_doctor_status ON encounter (institution_id, doctor_id, status);

CREATE TABLE vital_sign (
    id                 BIGSERIAL PRIMARY KEY,
    institution_id     BIGINT       NOT NULL REFERENCES institution(id),
    encounter_id       BIGINT       NOT NULL REFERENCES encounter(id),
    temperature        NUMERIC(4,1),
    pulse              INT,
    bp_systolic        INT,
    bp_diastolic       INT,
    respiratory_rate   INT,
    oxygen_saturation  INT,
    weight_kg          NUMERIC(5,2),
    height_cm          NUMERIC(5,1),
    recorded_by        BIGINT       REFERENCES app_user(id),
    created_at         TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP    NOT NULL DEFAULT now(),
    CONSTRAINT chk_vital_not_empty CHECK (
        temperature IS NOT NULL OR pulse IS NOT NULL OR bp_systolic IS NOT NULL OR
        bp_diastolic IS NOT NULL OR respiratory_rate IS NOT NULL OR oxygen_saturation IS NOT NULL OR
        weight_kg IS NOT NULL OR height_cm IS NOT NULL)
);

CREATE INDEX idx_vital_encounter ON vital_sign (encounter_id);