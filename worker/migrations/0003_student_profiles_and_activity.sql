PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  native_language TEXT,
  timezone TEXT,
  learning_goal TEXT,
  level TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS user_activity (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_activity_user_created ON user_activity(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_user_activity_created ON user_activity(created_at);
ALTER TABLE courses ADD COLUMN language_code TEXT NOT NULL DEFAULT 'en';
ALTER TABLE courses ADD COLUMN delivery_mode TEXT NOT NULL DEFAULT 'online';
ALTER TABLE courses ADD COLUMN schedule_text TEXT;
ALTER TABLE courses ADD COLUMN meeting_url TEXT;
ALTER TABLE courses ADD COLUMN capacity INTEGER;
