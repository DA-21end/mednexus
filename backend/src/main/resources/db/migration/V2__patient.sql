CREATE TABLE patient (
    id                 BIGSERIAL PRIMARY KEY,
    institution_id     BIGINT       NOT NULL REFERENCES institution(id),
    mrn                VARCHAR(20)  NOT NULL,
    first_name         VARCHAR(60)  NOT NULL,
    last_name          VARCHAR(60)  NOT NULL,
    gender             VARCHAR(10)  NOT NULL,
    date_of_birth      DATE         NOT NULL,
    phone              VARCHAR(20)  NOT NULL,
    address            VARCHAR(200),
    blood_type         VARCHAR(3),
    emergency_contact  VARCHAR(120),
    is_active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at         TIMESTAMP    NOT NULL DEFAULT now(),
    CONSTRAINT uq_patient_institution_mrn UNIQUE (institution_id, mrn)
);

CREATE INDEX idx_patient_name  ON patient (institution_id, lower(last_name), lower(first_name));
CREATE INDEX idx_patient_phone ON patient (institution_id, phone);

-- One counter row per institution, used to generate MRNs safely under concurrency
CREATE TABLE mrn_counter (
    institution_id  BIGINT PRIMARY KEY REFERENCES institution(id),
    last_number     BIGINT NOT NULL
);