PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  model TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user_created ON ai_messages(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_status ON enrollments(course_id, status);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);

INSERT OR IGNORE INTO site_settings(setting_key,setting_value) VALUES
 ('academy_name','آکادمی زبان بهاران'),
 ('contact_phone','+989904684080'),
 ('contact_email','baharanlanguage@gmail.com'),
 ('theme_default','light'),
 ('course_notice','برای دریافت اطلاعات دوره‌ها با آکادمی تماس بگیرید.');
