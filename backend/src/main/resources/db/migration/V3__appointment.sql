-- Lets the database forbid overlapping time ranges (trusted extension, PostgreSQL 13+)
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE appointment (
    id                BIGSERIAL PRIMARY KEY,
    institution_id    BIGINT       NOT NULL REFERENCES institution(id),
    patient_id        BIGINT       NOT NULL REFERENCES patient(id),
    doctor_id         BIGINT       NOT NULL REFERENCES app_user(id),
    scheduled_at      TIMESTAMP    NOT NULL,
    end_at            TIMESTAMP    NOT NULL,
    duration_minutes  INT          NOT NULL,
    status            VARCHAR(20)  NOT NULL,
    reason            VARCHAR(200),
    cancel_reason     VARCHAR(200),
    created_by        BIGINT       REFERENCES app_user(id),
    created_at        TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at        TIMESTAMP    NOT NULL DEFAULT now(),
    CONSTRAINT chk_appointment_time CHECK (end_at > scheduled_at),
    -- A doctor cannot have two active appointments that overlap in time
    CONSTRAINT ex_appointment_doctor_no_overlap
        EXCLUDE USING gist (doctor_id WITH =, tsrange(scheduled_at, end_at) WITH &&)
        WHERE (status IN ('SCHEDULED', 'CHECKED_IN'))
);

CREATE INDEX idx_appointment_day     ON appointment (institution_id, scheduled_at);
CREATE INDEX idx_appointment_patient ON appointment (patient_id, scheduled_at);