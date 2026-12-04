-- AI CV Helper Relational Schema
-- Compatible with SQLite (local development) and PostgreSQL (production migration)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_guest INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  default_template TEXT NOT NULL DEFAULT 'modern-professional',
  default_accent TEXT NOT NULL DEFAULT '#6366F1',
  default_font TEXT NOT NULL DEFAULT 'sans',
  default_font_size TEXT NOT NULL DEFAULT 'md',
  target_role TEXT NOT NULL DEFAULT '',
  ai_tone TEXT NOT NULL DEFAULT 'professional',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cv_documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  template_id TEXT NOT NULL DEFAULT 'modern-professional',
  accent_color TEXT NOT NULL DEFAULT '#6366F1',
  font_family TEXT NOT NULL DEFAULT 'sans',
  font_size TEXT NOT NULL DEFAULT 'md',
  layout_mode TEXT NOT NULL DEFAULT 'two-column',
  section_order_json TEXT NOT NULL,
  data_json TEXT NOT NULL,
  completion_score INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cv_sections (
  id TEXT PRIMARY KEY,
  cv_id TEXT NOT NULL REFERENCES cv_documents(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  content_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cover_letters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cv_id TEXT REFERENCES cv_documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  job_title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'professional',
  job_description TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cv_analysis_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL,
  source_filename TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  overall_score INTEGER NOT NULL DEFAULT 0,
  report_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  attached_cv_id TEXT REFERENCES cv_documents(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cv_documents_user ON cv_documents(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_cv_sections_cv ON cv_sections(cv_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_cover_letters_user ON cover_letters(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_reports_user ON cv_analysis_reports(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_conv_user ON chat_conversations(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_chat_msg_conv ON chat_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id, created_at);
