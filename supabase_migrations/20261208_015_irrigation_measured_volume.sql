ALTER TABLE olivia.irrigation_events ADD COLUMN IF NOT EXISTS measured_liters numeric CHECK (measured_liters >= 0);
NOTIFY pgrst, 'reload schema';
