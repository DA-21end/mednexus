CREATE TABLE institution (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    type        VARCHAR(30),
    region      VARCHAR(60),
    city        VARCHAR(60),
    phone       VARCHAR(20),
    license_no  VARCHAR(50) UNIQUE,
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP NOT NULL DEFAULT now(),
    updated_at  TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE app_user (
    id              BIGSERIAL PRIMARY KEY,
    institution_id  BIGINT REFERENCES institution(id),
    username        VARCHAR(50)  NOT NULL UNIQUE,
    email           VARCHAR(120),
    password        VARCHAR(128) NOT NULL,
    full_name       VARCHAR(120) NOT NULL,
    role            VARCHAR(30)  NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT now(),
    updated_at      TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_user_institution ON app_user(institution_id);