CREATE TABLE medication (
    id               BIGSERIAL PRIMARY KEY,
    institution_id   BIGINT        NOT NULL REFERENCES institution(id),
    name             VARCHAR(120)  NOT NULL,
    strength         VARCHAR(40),
    form             VARCHAR(20)   NOT NULL,
    dispensing_unit  VARCHAR(20)   NOT NULL,
    reorder_level    INT           NOT NULL DEFAULT 0,
    unit_price       NUMERIC(10,2) NOT NULL DEFAULT 0,
    is_active        BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at       TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT chk_medication_reorder CHECK (reorder_level >= 0)
);
CREATE UNIQUE INDEX uq_medication
    ON medication (institution_id, lower(name), lower(coalesce(strength, '')), form);

CREATE TABLE stock_batch (
    id                  BIGSERIAL PRIMARY KEY,
    institution_id      BIGINT        NOT NULL REFERENCES institution(id),
    medication_id       BIGINT        NOT NULL REFERENCES medication(id),
    batch_no            VARCHAR(50)   NOT NULL,
    expiry_date         DATE          NOT NULL,
    quantity_received   INT           NOT NULL,
    quantity_remaining  INT           NOT NULL,
    unit_cost           NUMERIC(10,2),
    supplier            VARCHAR(120),
    received_at         TIMESTAMP     NOT NULL,
    received_by         BIGINT        REFERENCES app_user(id),
    created_at          TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP     NOT NULL DEFAULT now(),
    -- The database itself refuses negative stock
    CONSTRAINT chk_batch_qty CHECK (quantity_received > 0
        AND quantity_remaining >= 0 AND quantity_remaining <= quantity_received),
    CONSTRAINT uq_batch UNIQUE (institution_id, medication_id, batch_no)
);
CREATE INDEX idx_batch_fefo ON stock_batch (institution_id, medication_id, expiry_date)
    WHERE quantity_remaining > 0;

CREATE TABLE stock_movement (
    id              BIGSERIAL PRIMARY KEY,
    institution_id  BIGINT       NOT NULL REFERENCES institution(id),
    medication_id   BIGINT       NOT NULL REFERENCES medication(id),
    batch_id        BIGINT       NOT NULL REFERENCES stock_batch(id),
    type            VARCHAR(20)  NOT NULL,
    quantity        INT          NOT NULL,
    reference_id    BIGINT,
    reason          VARCHAR(200),
    created_by      BIGINT       REFERENCES app_user(id),
    created_at      TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP    NOT NULL DEFAULT now(),
    CONSTRAINT chk_movement_qty CHECK (quantity > 0)
);
CREATE INDEX idx_movement_batch ON stock_movement (batch_id, created_at);

CREATE TABLE prescription (
    id              BIGSERIAL PRIMARY KEY,
    institution_id  BIGINT       NOT NULL REFERENCES institution(id),
    encounter_id    BIGINT       NOT NULL REFERENCES encounter(id),
    patient_id      BIGINT       NOT NULL REFERENCES patient(id),
    doctor_id       BIGINT       NOT NULL REFERENCES app_user(id),
    status          VARCHAR(20)  NOT NULL,
    notes           VARCHAR(300),
    prescribed_at   TIMESTAMP    NOT NULL,
    dispensed_by    BIGINT       REFERENCES app_user(id),
    dispensed_at    TIMESTAMP,
    cancel_reason   VARCHAR(200),
    created_at      TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP    NOT NULL DEFAULT now()
);
CREATE INDEX idx_rx_status    ON prescription (institution_id, status, prescribed_at);
CREATE INDEX idx_rx_encounter ON prescription (encounter_id);
CREATE INDEX idx_rx_patient   ON prescription (patient_id, prescribed_at DESC);

CREATE TABLE prescription_item (
    id                  BIGSERIAL PRIMARY KEY,
    institution_id      BIGINT        NOT NULL REFERENCES institution(id),
    prescription_id     BIGINT        NOT NULL REFERENCES prescription(id),
    medication_id       BIGINT        NOT NULL REFERENCES medication(id),
    medication_name     VARCHAR(200)  NOT NULL,
    dosage              VARCHAR(100)  NOT NULL,
    frequency           VARCHAR(100)  NOT NULL,
    duration            VARCHAR(50)   NOT NULL,
    instructions        VARCHAR(200),
    quantity            INT           NOT NULL,
    quantity_dispensed  INT           NOT NULL DEFAULT 0,
    unit_price          NUMERIC(10,2) NOT NULL,
    created_at          TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT chk_rx_item_qty CHECK (quantity > 0 AND quantity_dispensed >= 0
        AND quantity_dispensed <= quantity)
);
CREATE INDEX idx_rx_item_rx ON prescription_item (prescription_id);