ALTER TABLE configurations DROP CONSTRAINT IF EXISTS configurations_status_check;
ALTER TABLE configurations ADD CONSTRAINT configurations_status_check
  CHECK (status IN ('draft', 'submitted', 'shared'));

UPDATE configurations SET status = 'shared'
WHERE share_id IS NOT NULL AND status = 'submitted';