CREATE TABLE IF NOT EXISTS finishes (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_finishes_updated ON finishes;
CREATE TRIGGER trg_finishes_updated BEFORE UPDATE ON finishes
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO finishes (name) VALUES ('Light Grey walls - Epoxy Finish 02')
ON CONFLICT (name) DO NOTHING;