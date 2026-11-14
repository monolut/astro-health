CREATE TABLE IF NOT EXISTS chat_conversations (
    id BIGSERIAL PRIMARY KEY,
    astronaut_id BIGINT NOT NULL,
    doctor_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_chat_conversation_pair UNIQUE (astronaut_id, doctor_id)
);

ALTER TABLE chat_conversations ALTER COLUMN doctor_id DROP NOT NULL;

CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_id UUID NOT NULL,
    content VARCHAR(5000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_chat_conversation_doctor
    ON chat_conversations (doctor_id);
CREATE INDEX IF NOT EXISTS idx_chat_message_conversation_created
    ON chat_messages (conversation_id, created_at, id);

-- Only one unassigned initial conversation can exist for an astronaut. Assigned
-- astronaut/doctor conversations keep using the pair-level unique constraint.
CREATE UNIQUE INDEX IF NOT EXISTS uk_chat_initial_astronaut
    ON chat_conversations (astronaut_id) WHERE doctor_id IS NULL;

DO $$
BEGIN
    IF to_regclass('astronauts') IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'chat_conversations'::regclass
          AND contype = 'f' AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'chat_conversations'::regclass AND attname = 'astronaut_id')]
    ) THEN
        ALTER TABLE chat_conversations ADD CONSTRAINT fk_chat_astronaut
            FOREIGN KEY (astronaut_id) REFERENCES astronauts(id);
    END IF;
    IF to_regclass('users') IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'chat_conversations'::regclass
          AND contype = 'f' AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'chat_conversations'::regclass AND attname = 'doctor_id')]
    ) THEN
        ALTER TABLE chat_conversations ADD CONSTRAINT fk_chat_doctor
            FOREIGN KEY (doctor_id) REFERENCES users(id);
    END IF;
    IF to_regclass('chat_conversations') IS NOT NULL AND to_regclass('users') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conrelid = 'chat_messages'::regclass AND contype = 'f'
             AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'chat_messages'::regclass AND attname = 'sender_id')]
       ) THEN
        ALTER TABLE chat_messages ADD CONSTRAINT fk_chat_message_sender
            FOREIGN KEY (sender_id) REFERENCES users(id);
    END IF;
    IF to_regclass('chat_messages') IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'chat_messages'::regclass AND contype = 'f'
          AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'chat_messages'::regclass AND attname = 'conversation_id')]
    ) THEN
        ALTER TABLE chat_messages ADD CONSTRAINT fk_chat_message_conversation
            FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id);
    END IF;
END $$;
