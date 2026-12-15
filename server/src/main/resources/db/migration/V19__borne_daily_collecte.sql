CREATE TABLE borne_daily_collecte (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_id UUID NOT NULL REFERENCES subscriber(id) ON DELETE CASCADE,
    collect_date DATE NOT NULL,
    previous_index NUMERIC(14,2) NOT NULL DEFAULT 0,
    current_index NUMERIC(14,2) NOT NULL,
    volume NUMERIC(14,2) NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_borne_daily_collecte UNIQUE (subscriber_id, collect_date)
);

CREATE INDEX idx_borne_daily_collecte_date ON borne_daily_collecte(collect_date);
CREATE INDEX idx_borne_daily_collecte_sub ON borne_daily_collecte(subscriber_id);