-- Vasudhaiva Tourism - Neon PostgreSQL Schema
-- Run this once against the Neon database to create all tables.

-- Site-wide settings (key/value): site_name, logo_url, etc.
CREATE TABLE IF NOT EXISTS site_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Pages (each webpage of the site)
CREATE TABLE IF NOT EXISTS pages (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    is_navbar BOOLEAN DEFAULT TRUE,
    navbar_order INTEGER DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sections / content blocks inside a page
CREATE TABLE IF NOT EXISTS sections (
    id SERIAL PRIMARY KEY,
    page_id INTEGER REFERENCES pages(id) ON DELETE CASCADE,
    section_type VARCHAR(50) NOT NULL, -- hero, text, image, gallery, features, cta, contact, map
    title VARCHAR(200),
    content TEXT,
    media_url TEXT,
    is_visible BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Media library (all website images)
CREATE TABLE IF NOT EXISTS media (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255),
    url TEXT NOT NULL,
    alt_text VARCHAR(255),
    content_type VARCHAR(100),
    image_data BYTEA,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Navbar menu items
CREATE TABLE IF NOT EXISTS navbar_items (
    id SERIAL PRIMARY KEY,
    page_id INTEGER REFERENCES pages(id) ON DELETE SET NULL,
    label VARCHAR(100) NOT NULL,
    url VARCHAR(255),
    is_visible BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Contact form submissions
CREATE TABLE IF NOT EXISTS contact_messages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(50),
    message TEXT,
    status VARCHAR(20) DEFAULT 'unsolved', -- unsolved | solved
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sections_page ON sections(page_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_pages_slug ON pages(slug);
CREATE INDEX IF NOT EXISTS idx_navbar_order ON navbar_items(sort_order);
CREATE INDEX IF NOT EXISTS idx_contact_status ON contact_messages(status);

ALTER TABLE media ADD COLUMN IF NOT EXISTS content_type VARCHAR(100);
ALTER TABLE media ADD COLUMN IF NOT EXISTS image_data BYTEA;
ALTER TABLE navbar_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS app_migrations (
    migration_name VARCHAR(120) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON public.admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
    remote_address VARCHAR(255) PRIMARY KEY,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    blocked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Team members displayed on About Us and managed from Admin Panel
CREATE TABLE IF NOT EXISTS team_members (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    position VARCHAR(160) NOT NULL,
    photo_url TEXT NOT NULL,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_team_members_order ON team_members(sort_order, id);
