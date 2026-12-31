-- Per-user ad bypass control (admin-managed). Default off.
ALTER TABLE users ADD COLUMN ad_bypass INTEGER NOT NULL DEFAULT 0 CHECK (ad_bypass IN (0, 1));
CREATE INDEX idx_users_ad_bypass ON users (ad_bypass);
