-- İstifadəçilər cədvəli (Ad, Vəzifə, Departament, Email və aktivlik)
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  fullname TEXT NOT NULL,
  position TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,
  role_key TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tələblər (Əsas cədvəl)
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Normal',
  is_urgent BOOLEAN NOT NULL DEFAULT FALSE,
  execution_days INTEGER DEFAULT 7,
  due_date TEXT,
  budget NUMERIC(12, 2) NOT NULL DEFAULT 0,
  quantity TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Yaradılıb',
  workflow_started BOOLEAN NOT NULL DEFAULT FALSE,
  current_step_index INTEGER NOT NULL DEFAULT 0,
  created_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_by_position TEXT NOT NULL DEFAULT '',
  created_by_department TEXT NOT NULL DEFAULT '',
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tələb üzrə material sətirləri
CREATE TABLE IF NOT EXISTS request_materials (
  id BIGSERIAL PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Ədəd',
  qty TEXT NOT NULL DEFAULT '',
  stock_text TEXT NOT NULL DEFAULT '',
  stock_numeric NUMERIC(12, 2) NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT ''
);

-- Tələb üzrə şərhlər
CREATE TABLE IF NOT EXISTS request_comments (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  author_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_position TEXT NOT NULL DEFAULT '',
  author_department TEXT NOT NULL DEFAULT '',
  comment_text TEXT NOT NULL,
  created_at_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tələb üzrə əlavə olunan şəkillər
CREATE TABLE IF NOT EXISTS request_images (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL DEFAULT 'image',
  data_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8 mərhələlik təsdiq zənciri
CREATE TABLE IF NOT EXISTS request_approval_steps (
  id BIGSERIAL PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL CHECK (step_number BETWEEN 1 AND 8),
  step_code TEXT NOT NULL,
  role_name TEXT NOT NULL,
  approver_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  approver_name TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  acted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  acted_by TEXT,
  acted_at TIMESTAMPTZ,
  note TEXT NOT NULL DEFAULT '',
  UNIQUE (request_id, step_number)
);

-- Təsdiq, geri göndərmə, imtina və ləğv tarixçəsi
CREATE TABLE IF NOT EXISTS request_approval_history (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL DEFAULT 1,
  role_name TEXT NOT NULL DEFAULT '',
  actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  action_label TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_position ON users(position);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department);
CREATE INDEX IF NOT EXISTS idx_requests_created_by_user_id ON requests(created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_requests_created_by_email ON requests(created_by_email);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_request_materials_request_id ON request_materials(request_id);
CREATE INDEX IF NOT EXISTS idx_request_comments_request_id ON request_comments(request_id);
CREATE INDEX IF NOT EXISTS idx_request_images_request_id ON request_images(request_id);
CREATE INDEX IF NOT EXISTS idx_approval_steps_request_id ON request_approval_steps(request_id);
CREATE INDEX IF NOT EXISTS idx_approval_history_request_id ON request_approval_history(request_id);