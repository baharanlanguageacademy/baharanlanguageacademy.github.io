PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS developer_accounts (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('primary','staff')),
  permissions_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO developer_accounts(user_id,account_type,permissions_json)
SELECT id,
       CASE WHEN id=(SELECT id FROM users WHERE role='developer' ORDER BY created_at,id LIMIT 1)
            THEN 'primary' ELSE 'staff' END,
       CASE WHEN id=(SELECT id FROM users WHERE role='developer' ORDER BY created_at,id LIMIT 1)
            THEN '["users.read","activity.read","audit.read","ai.use"]' ELSE '[]' END
FROM users WHERE role='developer';

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_primary_developer
ON developer_accounts(account_type) WHERE account_type='primary';

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT,
  description TEXT,
  file_url TEXT NOT NULL,
  cover_url TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','archived')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_books_status_created ON books(status,created_at);
