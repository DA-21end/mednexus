CREATE TABLE lab_test (
    id              BIGSERIAL PRIMARY KEY,
    institution_id  BIGINT         NOT NULL REFERENCES institution(id),
    name            VARCHAR(100)   NOT NULL,
    code            VARCHAR(20),
    result_type     VARCHAR(10)    NOT NULL,
    unit            VARCHAR(20),
    ref_low         NUMERIC(12,3),
    ref_high        NUMERIC(12,3),
    reference_text  VARCHAR(100),
    price           NUMERIC(10,2)  NOT NULL DEFAULT 0,
    is_active       BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP      NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP      NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_lab_test_name ON lab_test (institution_id, lower(name));

CREATE TABLE lab_order (
    id              BIGSERIAL PRIMARY KEY,
    institution_id  BIGINT         NOT NULL REFERENCES institution(id),
    encounter_id    BIGINT         NOT NULL REFERENCES encounter(id),
    patient_id      BIGINT         NOT NULL REFERENCES patient(id),
    test_id         BIGINT         NOT NULL REFERENCES lab_test(id),
    test_name       VARCHAR(100)   NOT NULL,
    price           NUMERIC(10,2)  NOT NULL,
    priority        VARCHAR(10)    NOT NULL,
    status          VARCHAR(20)    NOT NULL,
    clinical_note   VARCHAR(200),
    cancel_reason   VARCHAR(200),
    ordered_by      BIGINT         NOT NULL REFERENCES app_user(id),
    ordered_at      TIMESTAMP      NOT NULL,
    collected_at    TIMESTAMP,
    collected_by    BIGINT         REFERENCES app_user(id),
    created_at      TIMESTAMP      NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP      NOT NULL DEFAULT now()
);
CREATE INDEX idx_lab_order_status    ON lab_order (institution_id, status, ordered_at);
CREATE INDEX idx_lab_order_encounter ON lab_order (encounter_id);
CREATE INDEX idx_lab_order_patient   ON lab_order (patient_id, ordered_at DESC);
-- The same test cannot be ordered twice in one consultation while an order is still active
CREATE UNIQUE INDEX uq_lab_order_active ON lab_order (encounter_id, test_id)
    WHERE status IN ('ORDERED', 'SAMPLE_COLLECTED');

CREATE TABLE lab_result (
    id               BIGSERIAL PRIMARY KEY,
    institution_id   BIGINT        NOT NULL REFERENCES institution(id),
    lab_order_id     BIGINT        NOT NULL UNIQUE REFERENCES lab_order(id),
    result_value     VARCHAR(200)  NOT NULL,
    unit             VARCHAR(20),
    reference_range  VARCHAR(100),
    flag             VARCHAR(10),
    comments         VARCHAR(500),
    technician_id    BIGINT        NOT NULL REFERENCES app_user(id),
    resulted_at      TIMESTAMP     NOT NULL,
    created_at       TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP     NOT NULL DEFAULT now()
);