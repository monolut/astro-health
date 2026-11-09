CREATE TABLE users (
                       id UUID PRIMARY KEY,

                       email VARCHAR(255) NOT NULL UNIQUE,

                       password_hash VARCHAR(255) NOT NULL,

                       role VARCHAR(20) NOT NULL,

                       astronaut_id BIGINT UNIQUE,

                       crew_id VARCHAR(100),

                       created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

                       CONSTRAINT fk_users_astronaut
                           FOREIGN KEY (astronaut_id)
                               REFERENCES astronauts(id)
                               ON DELETE SET NULL,

                       CONSTRAINT chk_users_role
                           CHECK (role IN ('ASTRONAUT', 'DOCTOR')),

                       CONSTRAINT chk_users_astronaut_role
                           CHECK (
                               (role = 'ASTRONAUT' AND astronaut_id IS NOT NULL)
                                   OR
                               (role = 'DOCTOR' AND astronaut_id IS NULL)
                               )
);

CREATE INDEX idx_users_crew_id ON users(crew_id);