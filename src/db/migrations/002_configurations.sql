-- A saved quote produced by the configurator wizard.
-- `state` is the wizard input (students, modules, labs, faculty, infrastructure);
-- `quote` is the priced snapshot computed by the server at save time.

CREATE TABLE IF NOT EXISTS configurations (
  id              SERIAL PRIMARY KEY,
  status          TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('draft', 'submitted')),

  first_name      TEXT NOT NULL,
  last_name       TEXT,
  email           TEXT NOT NULL,
  phone           TEXT,
  role_id         INTEGER REFERENCES roles(id) ON DELETE SET NULL,
  institution     TEXT NOT NULL,
  school_domain   TEXT,
  board_id        INTEGER REFERENCES boards(id) ON DELETE SET NULL,
  location        TEXT,
  timeline_id     INTEGER REFERENCES timelines(id) ON DELETE SET NULL,
  comments        TEXT,

  total_students  INTEGER NOT NULL DEFAULT 0,
  total_modules   INTEGER NOT NULL DEFAULT 0,
  total_labs      INTEGER NOT NULL DEFAULT 0,
  subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0,
  gst_percent     NUMERIC(5,2)  NOT NULL DEFAULT 0,
  gst_amount      NUMERIC(14,2) NOT NULL DEFAULT 0,
  total           NUMERIC(14,2) NOT NULL DEFAULT 0,

  state           JSONB NOT NULL,
  quote           JSONB NOT NULL,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_configurations_created ON configurations (created_at DESC);

DROP TRIGGER IF EXISTS trg_configurations_updated ON configurations;
CREATE TRIGGER trg_configurations_updated BEFORE UPDATE ON configurations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
