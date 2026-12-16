-- Master tables for the Makerspace configurator.
-- Every master has: id, is_active, created_at, updated_at.

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Grades 1..12 (Students step, Modules grade matrix)
CREATE TABLE IF NOT EXISTS grades (
  id           SERIAL PRIMARY KEY,
  grade_number INTEGER NOT NULL UNIQUE CHECK (grade_number BETWEEN 1 AND 12),
  name         TEXT    NOT NULL UNIQUE,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Modules (Puppetry, Wood Working, AR / VR, ...)
CREATE TABLE IF NOT EXISTS modules (
  id                            SERIAL PRIMARY KEY,
  name                          TEXT NOT NULL UNIQUE,
  slug                          TEXT NOT NULL UNIQUE,
  description                   TEXT,
  image_url                     TEXT,
  recommended_students_per_kit  INTEGER CHECK (recommended_students_per_kit > 0),
  kit_unit_price                NUMERIC(12,2) CHECK (kit_unit_price >= 0),
  sort_order                    INTEGER NOT NULL DEFAULT 0,
  is_active                     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Which grades a module is curated for (the enabled cells of the grade matrix)
CREATE TABLE IF NOT EXISTS module_grades (
  module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  grade_id  INTEGER NOT NULL REFERENCES grades(id)  ON DELETE CASCADE,
  PRIMARY KEY (module_id, grade_id)
);

-- Kit ratio options: "1 kit per N student(s)"
CREATE TABLE IF NOT EXISTS kit_ratios (
  id                SERIAL PRIMARY KEY,
  students_per_kit  INTEGER NOT NULL UNIQUE CHECK (students_per_kit > 0),
  label             TEXT NOT NULL,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Faculty training modes (On-site / Off-site)
CREATE TABLE IF NOT EXISTS training_modes (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  code        TEXT NOT NULL UNIQUE,
  description TEXT,
  price       NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  price_unit  TEXT NOT NULL CHECK (price_unit IN ('session', 'teacher')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lab configuration items (Outer Wall, Theme Door, Internal Theme)
CREATE TABLE IF NOT EXISTS lab_config_items (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  code        TEXT NOT NULL UNIQUE,
  description TEXT,
  price       NUMERIC(12,2) CHECK (price >= 0),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Customer details dropdowns
CREATE TABLE IF NOT EXISTS roles (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS boards (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS timelines (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Global settings used by pricing / defaults (GST, free training sessions, room defaults)
CREATE TABLE IF NOT EXISTS settings (
  id          SERIAL PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,
  value       TEXT NOT NULL,
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['grades','modules','kit_ratios','training_modes','lab_config_items','roles','boards','timelines','settings']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_updated ON %1$s', t);
    EXECUTE format('CREATE TRIGGER trg_%1$s_updated BEFORE UPDATE ON %1$s FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;
