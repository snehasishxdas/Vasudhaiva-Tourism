import express from 'express';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
let dbInitialization;
let dbAvailable = false;

const fallbackSettings = {
  site_name: 'Vasudhaiva Tourism Pvt. Ltd.',
  site_tagline: 'Expeditions for the conscious soul',
  logo_url: '/assets/vasudhaiva-logo.png',
  footer_statement: 'Thoughtfully designed journeys across India and beyond, shaped around the people, places and moments you will remember.',
  contact_email: '',
  contact_phone: '',
  address: '',
};

const fallbackNavbar = [
  { id: 1, label: 'Home', url: '/', is_visible: true, sort_order: 1 },
  { id: 2, label: 'Destinations', url: '/destinations', is_visible: true, sort_order: 2 },
  { id: 3, label: 'Our Story', url: '/about', is_visible: true, sort_order: 3 },
  { id: 4, label: 'Contact', url: '/contact', is_visible: true, sort_order: 4 },
];

const fallbackPages = {
  home: {
    id: 0,
    slug: 'home',
    title: 'Home',
    is_visible: true,
    sections: [
      {
        section_type: 'hero',
        title: 'Travel deeper. Feel more.',
        content: 'Thoughtfully designed journeys across India and beyond, shaped around the people, places and moments you will remember.',
        media_url: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=2000&q=85',
        is_visible: true,
        sort_order: 1,
      },
      {
        section_type: 'gallery',
        title: 'Journeys worth taking',
        content: 'Kerala Backwaters|Glide past palm-fringed villages and still waters on a slow, restorative escape.|https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=85\nRajasthan Heritage|Explore rose-coloured cities, desert forts and the artistry of Rajasthan.|https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=85\nHimalayan Trails|Find fresh perspective among mountain paths, quiet monasteries and alpine air.|https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1000&q=85\nCoastal Goa|Balance heritage lanes, uncrowded shores and the easy rhythm of the Konkan coast.|https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=85',
        media_url: '',
        is_visible: true,
        sort_order: 2,
      },
    ],
  },
};

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured.');
if (!process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD must be configured.');

// ---------- Neon DB Pool ----------
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 2 : 10,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
});
pool.on('error', error => {
  console.error('[DB] Idle PostgreSQL connection was dropped:', error.message);
});

const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

// ---------- Middleware ----------
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' https: data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
  );
  if (req.path.startsWith('/admin/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Ensure uploads dir exists
const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'vasudhaiva-uploads')
  : path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Serve uploaded media statically
app.use('/uploads', express.static(uploadsDir));

// Serve frontend (public-facing)
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

// Serve admin panel (backend/public/admin)
const adminDir = path.join(__dirname, 'public', 'admin');
app.use('/admin', express.static(adminDir));

// ---------- Helpers ----------
async function query(text, params = []) {
  const client = await pool.connect();
  try {
    const res = await client.query(text, params);
    return res.rows;
  } finally {
    client.release();
  }
}

let adminAuthSchemaInitialization;
function ensureAdminAuthSchema() {
  if (!adminAuthSchemaInitialization) {
    adminAuthSchemaInitialization = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.admin_sessions (
          token_hash CHAR(64) PRIMARY KEY,
          expires_at TIMESTAMPTZ NOT NULL
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
          remote_address VARCHAR(255) PRIMARY KEY,
          failed_attempts INTEGER NOT NULL DEFAULT 0,
          blocked_until TIMESTAMPTZ,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await pool.query(
        'CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON public.admin_sessions(expires_at)'
      );
    })().catch(error => {
      adminAuthSchemaInitialization = undefined;
      throw error;
    });
  }
  return adminAuthSchemaInitialization;
}

function sendPublicError(res, error) {
  console.error('[API] Public request failed:', error);
  res.status(500).json({ success: false, error: 'The request could not be completed.' });
}

async function initDb() {
  const sql = fs.readFileSync(path.join(__dirname, 'db', 'init.sql'), 'utf8');
  await pool.query(sql);
  await ensureAdminAuthSchema();
  console.log('[DB] Schema initialized');

  const seed = fs.readFileSync(path.join(__dirname, 'db', 'seed.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-starter-content-v1'))");
    const migration = await client.query(
      "SELECT 1 FROM app_migrations WHERE migration_name = 'vasudhaiva-starter-content-v1'"
    );
    if (migration.rowCount === 0) {
      await client.query(seed);
      await client.query(
        "INSERT INTO app_migrations (migration_name) VALUES ('vasudhaiva-starter-content-v1')"
      );
      console.log('[DB] Vasudhaiva Tourism starter content is ready');
    }
    const logoMigrationName = 'vasudhaiva-logo-default-v1';
    const logoMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [logoMigrationName]
    );
    if (logoMigration.rowCount === 0) {
      await client.query(
        `UPDATE site_settings
         SET setting_value = $1, updated_at = NOW()
         WHERE setting_key = 'logo_url' AND setting_value IN ($2, $3)`,
        ['/assets/vasudhaiva-logo.png', '/assets/logo.svg', '/frontend/assets/logo.svg']
      );
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [logoMigrationName]
      );
    }
    const designMigrationName = 'vasudhaiva-expedition-design-v1';
    const designMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [designMigrationName]
    );
    if (designMigration.rowCount === 0) {
      const designSql = fs.readFileSync(path.join(__dirname, 'db', 'redesign.sql'), 'utf8');
      await client.query(designSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [designMigrationName]
      );
      console.log('[DB] Expedition site redesign content is ready');
    }
    const managementMigrationName = 'vasudhaiva-site-management-v1';
    const managementMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [managementMigrationName]
    );
    if (managementMigration.rowCount === 0) {
      const managementSql = fs.readFileSync(path.join(__dirname, 'db', 'site-management.sql'), 'utf8');
      await client.query(managementSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [managementMigrationName]
      );
      console.log('[DB] Site management and customer reviews are ready');
    }
    const reviewUpdatesMigrationName = 'vasudhaiva-review-live-updates-v1';
    const reviewUpdatesMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [reviewUpdatesMigrationName]
    );
    if (reviewUpdatesMigration.rowCount === 0) {
      const reviewUpdatesSql = fs.readFileSync(path.join(__dirname, 'db', 'review-live-updates.sql'), 'utf8');
      await client.query(reviewUpdatesSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [reviewUpdatesMigrationName]
      );
    }
    const adminWorkflowMigrationName = 'vasudhaiva-admin-workflow-v1';
    const adminWorkflowMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [adminWorkflowMigrationName]
    );
    if (adminWorkflowMigration.rowCount === 0) {
      const adminWorkflowSql = fs.readFileSync(path.join(__dirname, 'db', 'admin-workflow.sql'), 'utf8');
      await client.query(adminWorkflowSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [adminWorkflowMigrationName]
      );
    }
    const contactActionsMigrationName = 'vasudhaiva-contact-actions-v1';
    const contactActionsMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [contactActionsMigrationName]
    );
    if (contactActionsMigration.rowCount === 0) {
      const contactActionsSql = fs.readFileSync(path.join(__dirname, 'db', 'contact-actions.sql'), 'utf8');
      await client.query(contactActionsSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [contactActionsMigrationName]
      );
    }
    const websiteEnhancementsMigrationName = 'vasudhaiva-website-enhancements-v1';
    const websiteEnhancementsMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [websiteEnhancementsMigrationName]
    );
    if (websiteEnhancementsMigration.rowCount === 0) {
      const websiteEnhancementsSql = fs.readFileSync(path.join(__dirname, 'db', 'website-enhancements.sql'), 'utf8');
      await client.query(websiteEnhancementsSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [websiteEnhancementsMigrationName]
      );
    }
    const pagesAndTeamMigrationName = 'vasudhaiva-pages-and-team-v1';
    const pagesAndTeamMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [pagesAndTeamMigrationName]
    );
    if (pagesAndTeamMigration.rowCount === 0) {
      const pagesAndTeamSql = fs.readFileSync(path.join(__dirname, 'db', 'pages-and-team.sql'), 'utf8');
      await client.query(pagesAndTeamSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [pagesAndTeamMigrationName]
      );
      console.log('[DB] Updated Why Us, Our Story, About Us pages and seeded team members');
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export function initializeBackend() {
  if (!dbInitialization) {
    dbInitialization = initDb().catch(error => {
      dbInitialization = undefined;
      throw error;
    });
  }
  return dbInitialization;
}

// =====================================================================
// PUBLIC API (frontend consumes these)
// =====================================================================

// Settings
app.get('/api/settings', async (_req, res) => {
  try {
    const rows = await query('SELECT setting_key, setting_value FROM site_settings');
    const settings = {};
    for (const r of rows) settings[r.setting_key] = r.setting_value;
    res.json({ success: true, settings });
  } catch (e) {
    if (!dbAvailable) return res.json({ success: true, settings: fallbackSettings });
    sendPublicError(res, e);
  }
});

app.get('/api/version', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT md5(concat_ws('|',
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM site_settings),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM pages),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM sections),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM navbar_items),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(uploaded_at)::text, '') FROM media),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM customer_reviews WHERE is_visible = TRUE),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM team_members WHERE is_visible = TRUE)
      )) AS revision
    `);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, revision: rows[0].revision });
  } catch (error) {
    console.error('[API] Site revision check failed:', error);
    res.status(500).json({ success: false, error: 'Unable to check for website updates.' });
  }
});

// Navbar items
app.get('/api/navbar', async (_req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM navbar_items WHERE is_visible = TRUE ORDER BY sort_order ASC, id ASC'
    );
    res.json({ success: true, items: rows });
  } catch (e) {
    if (!dbAvailable) return res.json({ success: true, items: fallbackNavbar });
    sendPublicError(res, e);
  }
});

// Pages (public list)
app.get('/api/pages', async (_req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM pages WHERE is_visible = TRUE ORDER BY navbar_order ASC, id ASC'
    );
    res.json({ success: true, pages: rows });
  } catch (e) {
    if (!dbAvailable) return res.json({ success: true, pages: Object.values(fallbackPages) });
    sendPublicError(res, e);
  }
});

// Single page by slug
app.get('/api/pages/:slug', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM pages WHERE slug = $1 AND is_visible = TRUE LIMIT 1', [req.params.slug]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'Page not found' });
    const page = rows[0];
    const sections = await query(
      'SELECT * FROM sections WHERE page_id = $1 AND is_visible = TRUE ORDER BY sort_order ASC, id ASC',
      [page.id]
    );
    page.sections = sections;
    res.json({ success: true, page });
  } catch (e) {
    if (!dbAvailable && fallbackPages[req.params.slug]) {
      return res.json({ success: true, page: fallbackPages[req.params.slug] });
    }
    sendPublicError(res, e);
  }
});

// Media library (public)
app.get('/api/media', async (_req, res) => {
  try {
    const rows = await query(
      'SELECT id, filename, url, alt_text, content_type, uploaded_at FROM media ORDER BY uploaded_at DESC'
    );
    res.json({ success: true, media: rows });
  } catch (e) {
    sendPublicError(res, e);
  }
});

app.get('/api/reviews', async (_req, res) => {
  try {
    const [reviews, summary] = await Promise.all([
      query(
        `SELECT id, name, review_month, review_year, place, rating, comment, created_at
         FROM customer_reviews
         WHERE is_visible = TRUE
         ORDER BY created_at DESC, id DESC`
      ),
      query(
        `SELECT COUNT(*)::INTEGER AS count,
                COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0)::NUMERIC(2, 1) AS average
         FROM customer_reviews
         WHERE is_visible = TRUE`
      ),
    ]);
    res.json({ success: true, reviews, summary: summary[0] });
  } catch (error) {
    sendPublicError(res, error);
  }
});

app.post('/api/reviews', (req, res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({ success: false, error: 'Cross-origin submissions are not allowed.' });
  }
  next();
}, async (req, res) => {
  try {
    const { name, phone, email, place, rating, comment } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim() : '';
    const normalizedRating = Number(rating);
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
        typeof phone !== 'string' || phone.trim().length < 5 || phone.trim().length > 50 ||
        (normalizedEmail && (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))) ||
        typeof place !== 'string' || !place.trim() || place.trim().length > 180 ||
        !Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5 ||
        typeof comment !== 'string' || !comment.trim() || comment.trim().length > 5000) {
      return res.status(400).json({ success: false, error: 'Enter your name, phone, place, a 1–5 star rating and a comment. Email is optional.' });
    }
    await query(
      `INSERT INTO customer_reviews (name, phone, email, place, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [name.trim(), phone.trim(), normalizedEmail || null, place.trim(), normalizedRating, comment.trim()]
    );
    res.status(201).json({ success: true, message: 'Thank you. Your review has been sent for approval.' });
  } catch (error) {
    sendPublicError(res, error);
  }
});

// Team members (public)
app.get('/api/team', async (_req, res) => {
  try {
    const members = await query(
      `SELECT id, name, position, photo_url, sort_order
       FROM team_members
       WHERE is_visible = TRUE
       ORDER BY sort_order ASC, id ASC`
    );
    res.json({ success: true, members });
  } catch (error) {
    if (!dbAvailable) return res.json({ success: true, members: [] });
    sendPublicError(res, error);
  }
});

// Contact form submit
app.post('/api/contact', (req, res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({ success: false, error: 'Cross-origin submissions are not allowed.' });
  }
  next();
}, async (req, res) => {
  try {
    const { name, email, phone, message } = req.body;
    if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string' ||
        !name.trim() || !message.trim() || name.length > 100 || email.length > 254 ||
        message.trim().length > 10000 || (phone != null && (typeof phone !== 'string' || phone.length > 50)) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: 'Name, email and message are required' });
    }
    await query(
      'INSERT INTO contact_messages (name, email, phone, message, status) VALUES ($1, $2, $3, $4, $5)',
      [name.trim(), email.trim(), (phone || '').trim(), message.trim(), 'unsolved']
    );
    res.json({ success: true, message: 'Message received. We will get back to you.' });
  } catch (e) {
    sendPublicError(res, e);
  }
});

// =====================================================================
// ADMIN API (protected)
// =====================================================================

async function requireAdmin(req, res, next) {
  const token = getCookie(req, 'vt_admin_session');
  if (!token) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  try {
    await ensureAdminAuthSchema();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const rows = await query(
      'SELECT 1 FROM public.admin_sessions WHERE token_hash = $1 AND expires_at > NOW()',
      [tokenHash]
    );
    if (!rows.length) return res.status(401).json({ success: false, error: 'Unauthorized' });
    next();
  } catch (error) {
    next(error);
  }
}

function getCookie(req, name) {
  const cookies = (req.headers.cookie || '').split(';');
  const entry = cookies.map(value => value.trim()).find(value => value.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : '';
}

function setSessionCookie(req, res, clear = false) {
  const secure = process.env.NODE_ENV === 'production';
  const value = clear ? '' : `vt_admin_session=${req.sessionToken}`;
  const attributes = `Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : SESSION_TTL_MS / 1000}`;
  res.setHeader('Set-Cookie', `${value}; ${attributes}${secure ? '; Secure' : ''}`);
}

// Login verify
app.post('/admin/api/login', async (req, res) => {
  try {
    await ensureAdminAuthSchema();
    const address = req.ip || req.socket.remoteAddress || 'unknown';
    const blocked = await query(
      'SELECT blocked_until FROM public.admin_login_attempts WHERE remote_address = $1 AND blocked_until > NOW()',
      [address]
    );
    if (blocked.length) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((new Date(blocked[0].blocked_until).getTime() - Date.now()) / 1000)));
      return res.status(429).json({ success: false, error: 'Too many attempts. Try again later.' });
    }

    const { password } = req.body || {};
    if (typeof password !== 'string' || !(await bcrypt.compare(password, adminHash))) {
      await query(
        `INSERT INTO public.admin_login_attempts AS attempts (remote_address, failed_attempts, blocked_until, updated_at)
         VALUES ($1, 1, NULL, NOW())
         ON CONFLICT (remote_address) DO UPDATE SET
           failed_attempts = CASE
             WHEN attempts.blocked_until IS NOT NULL
               AND attempts.blocked_until <= NOW() THEN 1
             ELSE attempts.failed_attempts + 1
           END,
           blocked_until = CASE
             WHEN attempts.blocked_until IS NOT NULL
               AND attempts.blocked_until <= NOW() THEN NULL
             WHEN attempts.failed_attempts + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
             ELSE NULL
           END,
           updated_at = NOW()`,
        [address]
      );
      return res.status(401).json({ success: false, error: 'Invalid password' });
    }

    await query('DELETE FROM public.admin_login_attempts WHERE remote_address = $1', [address]);
    await query('DELETE FROM public.admin_sessions WHERE expires_at <= NOW()');
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await query(
      'INSERT INTO public.admin_sessions (token_hash, expires_at) VALUES ($1, NOW() + INTERVAL \'8 hours\')',
      [tokenHash]
    );
    req.sessionToken = token;
    setSessionCookie(req, res);
    res.json({ success: true });
  } catch (error) {
    console.error('[Admin] Login failed:', error);
    res.status(500).json({ success: false, error: 'Unable to sign in right now.' });
  }
});

app.post('/admin/api/logout', async (req, res) => {
  try {
    const token = getCookie(req, 'vt_admin_session');
    if (token) {
      await ensureAdminAuthSchema();
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await query('DELETE FROM public.admin_sessions WHERE token_hash = $1', [tokenHash]);
    }
    setSessionCookie(req, res, true);
    res.json({ success: true });
  } catch (error) {
    console.error('[Admin] Logout failed:', error);
    res.status(500).json({ success: false, error: 'Unable to sign out right now.' });
  }
});

// Dashboard stats
app.get('/admin/api/stats', requireAdmin, async (_req, res) => {
  try {
    const pages = await query('SELECT COUNT(*) AS c FROM pages');
    const sections = await query('SELECT COUNT(*) AS c FROM sections');
    const media = await query('SELECT COUNT(*) AS c FROM media');
    const contacts = await query("SELECT COUNT(*) AS c FROM contact_messages WHERE status='unsolved'");
    const reviews = await query('SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE is_visible = FALSE) AS pending FROM customer_reviews');
    const team = await query('SELECT COUNT(*) AS c FROM team_members');
    res.json({
      success: true,
      stats: {
        pages: parseInt(pages[0].c, 10),
        sections: parseInt(sections[0].c, 10),
        media: parseInt(media[0].c, 10),
        unsolved_contacts: parseInt(contacts[0].c, 10),
        reviews: parseInt(reviews[0].total, 10),
        pending_reviews: parseInt(reviews[0].pending, 10),
        team: parseInt(team[0].c, 10),
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Settings -----
app.get('/admin/api/settings', requireAdmin, async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM site_settings ORDER BY setting_key');
    res.json({ success: true, settings: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

function isValidSocialSetting(key, value) {
  if (!key.startsWith('social_') || !key.endsWith('_url') || value === '') return true;
  if (key === 'social_email_url') return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value);
  if (key === 'social_phone_url') return /^tel:\+?[\d().\-\s]+$/i.test(value);
  const allowedHosts = {
    social_instagram_url: new Set(['instagram.com', 'www.instagram.com']),
    social_facebook_url: new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com']),
    social_whatsapp_url: new Set(['wa.me', 'www.whatsapp.com', 'api.whatsapp.com']),
  };
  if (!allowedHosts[key]) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && allowedHosts[key].has(url.hostname.toLowerCase()) && url.pathname !== '/';
  } catch {
    return false;
  }
}

app.put('/admin/api/settings/:key', requireAdmin, async (req, res) => {
  try {
    let { setting_value } = req.body;
    if (typeof setting_value !== 'string' || req.params.key.length > 100) {
      return res.status(400).json({ success: false, error: 'A setting value is required.' });
    }
    setting_value = setting_value.trim();
    if (req.params.key === 'social_links_order') {
      const order = setting_value.split(',').map(value => value.trim());
      const allowed = new Set(['instagram', 'facebook', 'whatsapp', 'email', 'phone']);
      if (order.length !== allowed.size || new Set(order).size !== allowed.size ||
          order.some(value => !allowed.has(value))) {
        return res.status(400).json({ success: false, error: 'Choose each social/contact icon once to set its order.' });
      }
    }
    if (req.params.key === 'contact_email' && setting_value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(setting_value)) {
      return res.status(400).json({ success: false, error: 'Enter a valid contact email address.' });
    }
    if (['contact_phone', 'contact_phone_2', 'contact_phone_3'].includes(req.params.key) && setting_value) {
      const digits = setting_value.replace(/\D/g, '');
      if (!/^\+?[\d().\-\s]+$/.test(setting_value) || digits.length < 5 || digits.length > 20) {
        return res.status(400).json({ success: false, error: 'Enter a valid phone number, including country code if needed.' });
      }
    }
    if (req.params.key === 'social_email_url' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(setting_value)) {
      setting_value = `mailto:${setting_value}`;
    }
    if (!isValidSocialSetting(req.params.key, setting_value)) {
      return res.status(400).json({ success: false, error: 'Enter a valid link for this social or contact icon.' });
    }
    await query(
      `INSERT INTO site_settings (setting_key, setting_value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()`,
      [req.params.key, setting_value]
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Pages -----
async function syncPageMenu(page) {
  const rows = await query(
    'SELECT id FROM navbar_items WHERE page_id = $1 ORDER BY id ASC',
    [page.id]
  );
  const visible = page.is_navbar && page.is_visible;
  const url = page.slug === 'home' ? '/' : `/${page.slug}`;
  if (!visible) {
    await query('UPDATE navbar_items SET is_visible = FALSE, updated_at = NOW() WHERE page_id = $1', [page.id]);
  } else if (rows.length) {
    await query(
      'UPDATE navbar_items SET label = $1, url = $2, is_visible = TRUE, updated_at = NOW() WHERE id = $3',
      [page.title, url, rows[0].id]
    );
    if (rows.length > 1) {
      await query('UPDATE navbar_items SET is_visible = FALSE, updated_at = NOW() WHERE page_id = $1 AND id <> $2', [page.id, rows[0].id]);
    }
  } else {
    const nextOrder = await query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM navbar_items');
    const order = Number(nextOrder[0].value);
    await query(
      'INSERT INTO navbar_items (page_id, label, url, is_visible, sort_order) VALUES ($1, $2, $3, TRUE, $4)',
      [page.id, page.title, url, order]
    );
    await query('UPDATE pages SET navbar_order = $1 WHERE id = $2', [order, page.id]);
  }
}

function validPageInput(body) {
  if (!body || typeof body !== 'object') return null;
  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const navbarOrder = Number(body.navbar_order);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      ['api', 'admin', 'uploads', 'assets', 'css', 'js'].includes(slug) || slug.length > 100 ||
      !title || title.length > 200 || !Number.isInteger(navbarOrder) || navbarOrder < 0) {
    return null;
  }
  return {
    slug,
    title,
    is_navbar: body.is_navbar !== false,
    navbar_order: navbarOrder,
    is_visible: body.is_visible !== false,
  };
}

app.get('/admin/api/pages', requireAdmin, async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM pages ORDER BY navbar_order ASC, id ASC');
    res.json({ success: true, pages: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/pages', requireAdmin, async (req, res) => {
  try {
    const page = validPageInput(req.body);
    if (!page) return res.status(400).json({ success: false, error: 'Enter a valid page title, URL slug and order.' });
    const row = await query(
      `INSERT INTO pages (slug, title, is_navbar, navbar_order, is_visible)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [page.slug, page.title, page.is_navbar, page.navbar_order, page.is_visible]
    );
    await syncPageMenu(row[0]);
    res.json({ success: true, page: row[0] });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.put('/admin/api/pages/:id', requireAdmin, async (req, res) => {
  try {
    const page = validPageInput(req.body);
    if (!page || !/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Enter a valid page title, URL slug and order.' });
    }
    const rows = await query(
      `UPDATE pages SET slug=$1, title=$2, is_navbar=$3, navbar_order=$4, is_visible=$5, updated_at=NOW()
       WHERE id=$6 RETURNING *`,
      [page.slug, page.title, page.is_navbar, page.navbar_order, page.is_visible, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Page not found.' });
    await syncPageMenu(rows[0]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.delete('/admin/api/pages/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid page ID.' });
    await query('DELETE FROM navbar_items WHERE page_id = $1', [req.params.id]);
    await query('DELETE FROM pages WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Sections -----
const SECTION_TYPES = new Set([
  'hero', 'text', 'image', 'gallery', 'features', 'contact', 'cta',
  'story', 'stats', 'process', 'reviews', 'why',
]);

function validSectionInput(body) {
  if (!body || typeof body !== 'object') return null;
  const pageId = Number(body.page_id);
  const sectionType = typeof body.section_type === 'string' ? body.section_type : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const content = typeof body.content === 'string' ? body.content : '';
  const mediaUrl = typeof body.media_url === 'string' ? body.media_url.trim() : '';
  if (!Number.isInteger(pageId) || pageId < 1 || !SECTION_TYPES.has(sectionType) ||
      title.length > 200 || content.length > 50000 || !isSafeMediaUrl(mediaUrl)) {
    return null;
  }
  return {
    page_id: pageId,
    section_type: sectionType,
    title,
    content,
    media_url: mediaUrl,
    is_visible: body.is_visible !== false,
  };
}

function isSafeMediaUrl(value) {
  if (!value) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

app.get('/admin/api/sections', requireAdmin, async (req, res) => {
  try {
    const page_id = req.query.page_id;
    if (!/^\d+$/.test(String(page_id || ''))) {
      return res.status(400).json({ success: false, error: 'Select a valid page.' });
    }
    const rows = await query(
      'SELECT * FROM sections WHERE page_id = $1 ORDER BY sort_order ASC, id ASC',
      [page_id]
    );
    res.json({ success: true, sections: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/sections', requireAdmin, async (req, res) => {
  let client;
  try {
    const section = validSectionInput(req.body);
    if (!section) return res.status(400).json({ success: false, error: 'Enter valid section content and ordering.' });
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-section-order'))");
    const page = await client.query('SELECT 1 FROM pages WHERE id = $1', [section.page_id]);
    if (!page.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Select a valid page.' });
    }
    const nextOrder = await client.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM sections WHERE page_id = $1',
      [section.page_id]
    );
    const row = await client.query(
      `INSERT INTO sections (page_id, section_type, title, content, media_url, is_visible, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [section.page_id, section.section_type, section.title, section.content, section.media_url, section.is_visible, Number(nextOrder.rows[0].value)]
    );
    await client.query('COMMIT');
    res.json({ success: true, section: row.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.put('/admin/api/sections/:id', requireAdmin, async (req, res) => {
  let client;
  try {
    const section = validSectionInput(req.body);
    if (!section || !/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Enter valid section content and ordering.' });
    }
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-section-order'))");
    const current = await client.query(
      'SELECT page_id, sort_order FROM sections WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (!current.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Section not found.' });
    }
    const page = await client.query('SELECT 1 FROM pages WHERE id = $1', [section.page_id]);
    if (!page.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'Select a valid page.' });
    }
    let order = Number(current.rows[0].sort_order);
    if (Number(current.rows[0].page_id) !== section.page_id) {
      const nextOrder = await client.query(
        'SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM sections WHERE page_id = $1',
        [section.page_id]
      );
      order = Number(nextOrder.rows[0].value);
    }
    await client.query(
      `UPDATE sections SET page_id=$1, section_type=$2, title=$3, content=$4, media_url=$5, is_visible=$6, sort_order=$7, updated_at=NOW()
       WHERE id=$8`,
      [section.page_id, section.section_type, section.title, section.content, section.media_url, section.is_visible, order, req.params.id]
    );
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.post('/admin/api/sections/:id/move', requireAdmin, async (req, res) => {
  const { direction } = req.body || {};
  if (!/^\d+$/.test(req.params.id) || !['up', 'down'].includes(direction)) {
    return res.status(400).json({ success: false, error: 'Choose a valid section and direction.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-section-order'))");
    const currentResult = await client.query(
      'SELECT id, page_id, sort_order FROM sections WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (!currentResult.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Section not found.' });
    }
    const current = currentResult.rows[0];
    const comparison = direction === 'up' ? '<' : '>';
    const ordering = direction === 'up' ? 'DESC' : 'ASC';
    const neighborResult = await client.query(
      `SELECT id, sort_order FROM sections
       WHERE page_id = $1 AND sort_order ${comparison} $2
       ORDER BY sort_order ${ordering}, id ${ordering}
       LIMIT 1 FOR UPDATE`,
      [current.page_id, current.sort_order]
    );
    if (neighborResult.rowCount) {
      const neighbor = neighborResult.rows[0];
      const maximum = await client.query(
        'SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM sections WHERE page_id = $1',
        [current.page_id]
      );
      await client.query('UPDATE sections SET sort_order = $1 WHERE id = $2', [Number(maximum.rows[0].value), current.id]);
      await client.query(
        'UPDATE sections SET sort_order = $1, updated_at = NOW() WHERE id = $2',
        [current.sort_order, neighbor.id]
      );
      await client.query(
        'UPDATE sections SET sort_order = $1, updated_at = NOW() WHERE id = $2',
        [neighbor.sort_order, current.id]
      );
    }
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.delete('/admin/api/sections/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid section ID.' });
    await query('DELETE FROM sections WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Media -----
const allowedImageTypes = new Set(['image/jpeg', 'image/png']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      return cb(new Error('Upload a JPG, JPEG or PNG image.'));
    }
    cb(null, true);
  },
});

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  return '';
}

app.get('/api/media/:id/image', async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).end();
    const rows = await query('SELECT content_type, image_data FROM media WHERE id = $1 LIMIT 1', [req.params.id]);
    if (!rows.length || !rows[0].image_data) return res.status(404).end();
    res.setHeader('Content-Type', rows[0].content_type || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(rows[0].image_data);
  } catch (error) {
    console.error('[Media] Image retrieval failed:', error);
    res.status(500).end();
  }
});

app.get('/admin/api/media', requireAdmin, async (_req, res) => {
  try {
    const rows = await query(
      `SELECT m.id, m.filename, m.url, m.alt_text, m.content_type, m.uploaded_at,
              p.title AS page_title, s.title AS section_title
       FROM media m
       LEFT JOIN pages p ON p.slug = m.page_slug
       LEFT JOIN sections s ON s.id = m.section_id
       ORDER BY p.navbar_order NULLS LAST, s.sort_order NULLS LAST, m.uploaded_at DESC`
    );
    res.json({ success: true, media: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/media', requireAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
    const contentType = detectImageType(req.file.buffer);
    if (!contentType || contentType !== req.file.mimetype) {
      return res.status(400).json({ success: false, error: 'The uploaded file is not a supported image.' });
    }
    const ext = { 'image/jpeg': '.jpg', 'image/png': '.png' }[contentType];
    const filename = `${uuidv4()}${ext}`;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO media (filename, url, alt_text, content_type, image_data, page_slug, section_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          filename,
          '',
          typeof req.body.alt_text === 'string' ? req.body.alt_text.slice(0, 255) : '',
          contentType,
          req.file.buffer,
          typeof req.body.page_slug === 'string' && req.body.page_slug ? req.body.page_slug : null,
          /^\d+$/.test(String(req.body.section_id || '')) ? Number(req.body.section_id) : null,
        ]
      );
      const id = inserted.rows[0].id;
      const url = `/api/media/${id}/image`;
      await client.query('UPDATE media SET url = $1 WHERE id = $2', [url, id]);
      const media = await client.query('SELECT id, filename, url, alt_text, uploaded_at FROM media WHERE id = $1', [id]);
      await client.query('COMMIT');
      res.json({ success: true, media: media.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.put('/admin/api/media/:id', requireAdmin, upload.single('file'), async (req, res) => {
  try {
    const { filename, alt_text } = req.body || {};
    if (!/^\d+$/.test(req.params.id) ||
        typeof filename !== 'string' || !filename.trim() || filename.trim().length > 255 ||
        typeof alt_text !== 'string' || alt_text.length > 255) {
      return res.status(400).json({ success: false, error: 'Enter a valid filename and alt text.' });
    }
    const contentType = req.file ? detectImageType(req.file.buffer) : '';
    if (req.file && (!contentType || contentType !== req.file.mimetype)) {
      return res.status(400).json({ success: false, error: 'The uploaded file is not a supported image.' });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query('SELECT url FROM media WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!existing.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'Image not found.' });
      }
      const oldUrl = existing.rows[0].url;
      const newUrl = req.file ? `/api/media/${req.params.id}/image` : oldUrl;
      await client.query(
        `UPDATE media
         SET filename = $1, alt_text = $2, url = $3,
             content_type = COALESCE($4, content_type),
             image_data = COALESCE($5, image_data),
             uploaded_at = CASE WHEN $5 IS NULL THEN uploaded_at ELSE NOW() END
         WHERE id = $6`,
        [filename.trim(), alt_text.trim(), newUrl, contentType || null, req.file ? req.file.buffer : null, req.params.id]
      );
      if (req.file && oldUrl !== newUrl) {
        await client.query(
          'UPDATE sections SET media_url = $1, updated_at = NOW() WHERE media_url = $2',
          [newUrl, oldUrl]
        );
        await client.query(
          `UPDATE sections SET content = replace(content, $1, $2), updated_at = NOW()
           WHERE position($1 IN content) > 0`,
          [oldUrl, newUrl]
        );
        await client.query(
          `UPDATE site_settings SET setting_value = $1, updated_at = NOW()
           WHERE setting_key = 'logo_url' AND setting_value = $2`,
          [newUrl, oldUrl]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/admin/api/media/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid media ID.' });
    const rows = await query('SELECT url FROM media WHERE id = $1', [req.params.id]);
    if (rows.length && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(rows[0].url)) {
      const filePath = path.join(uploadsDir, path.basename(rows[0].url));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await query('DELETE FROM media WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.get('/admin/api/reviews', requireAdmin, async (_req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM customer_reviews ORDER BY created_at DESC, id DESC'
    );
    res.json({ success: true, reviews: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.patch('/admin/api/reviews/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id) || typeof req.body?.is_visible !== 'boolean') {
      return res.status(400).json({ success: false, error: 'Choose whether this review should be displayed.' });
    }
    const rows = await query(
      'UPDATE customer_reviews SET is_visible = $1, updated_at = NOW() WHERE id = $2 RETURNING id',
      [req.body.is_visible, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Review not found.' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/admin/api/reviews/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid review ID.' });
    const rows = await query('DELETE FROM customer_reviews WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Review not found.' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ----- Navbar -----
function isSafeNavUrl(value) {
  if (typeof value !== 'string' || value.length > 255) return false;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  if (value.startsWith('#')) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

app.get('/admin/api/navbar', requireAdmin, async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM navbar_items ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, items: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/navbar', requireAdmin, async (req, res) => {
  try {
    const { label, url, is_visible } = req.body;
    if (typeof label !== 'string' || !label.trim() || label.trim().length > 100 ||
        !isSafeNavUrl(url || '')) {
      return res.status(400).json({ success: false, error: 'Enter a valid menu label and link.' });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-navbar-order'))");
      const nextOrder = await client.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM navbar_items');
      const row = await client.query(
        `INSERT INTO navbar_items (label, url, is_visible, sort_order)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [label.trim(), url || '', is_visible !== false, Number(nextOrder.rows[0].value)]
      );
      await client.query('COMMIT');
      res.json({ success: true, item: row.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.put('/admin/api/navbar/:id', requireAdmin, async (req, res) => {
  try {
    const { label, url, is_visible } = req.body;
    if (!/^\d+$/.test(req.params.id) || typeof label !== 'string' || !label.trim() ||
        label.trim().length > 100 || !isSafeNavUrl(url || '')) {
      return res.status(400).json({ success: false, error: 'Enter a valid menu label and link.' });
    }
    await query(
      `UPDATE navbar_items SET label=$1, url=$2, is_visible=$3, updated_at=NOW() WHERE id=$4`,
      [label.trim(), url || '', is_visible !== false, req.params.id]
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/navbar/:id/move', requireAdmin, async (req, res) => {
  const { direction } = req.body || {};
  if (!/^\d+$/.test(req.params.id) || !['up', 'down'].includes(direction)) {
    return res.status(400).json({ success: false, error: 'Choose a valid menu item and direction.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-navbar-order'))");
    const currentResult = await client.query(
      'SELECT id, page_id, sort_order FROM navbar_items WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (!currentResult.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Menu item not found.' });
    }
    const current = currentResult.rows[0];
    const comparison = direction === 'up' ? '<' : '>';
    const ordering = direction === 'up' ? 'DESC' : 'ASC';
    const neighborResult = await client.query(
      `SELECT id, page_id, sort_order FROM navbar_items
       WHERE sort_order ${comparison} $1
       ORDER BY sort_order ${ordering}, id ${ordering}
       LIMIT 1 FOR UPDATE`,
      [current.sort_order]
    );
    if (neighborResult.rowCount) {
      const neighbor = neighborResult.rows[0];
      const maximum = await client.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM navbar_items');
      const temporaryOrder = Number(maximum.rows[0].value);
      await client.query('UPDATE navbar_items SET sort_order = $1 WHERE id = $2', [temporaryOrder, current.id]);
      await client.query('UPDATE navbar_items SET sort_order = $1, updated_at = NOW() WHERE id = $2', [current.sort_order, neighbor.id]);
      await client.query('UPDATE navbar_items SET sort_order = $1, updated_at = NOW() WHERE id = $2', [neighbor.sort_order, current.id]);
      if (current.page_id) {
        await client.query('UPDATE pages SET navbar_order = $1, updated_at = NOW() WHERE id = $2', [neighbor.sort_order, current.page_id]);
      }
      if (neighbor.page_id) {
        await client.query('UPDATE pages SET navbar_order = $1, updated_at = NOW() WHERE id = $2', [current.sort_order, neighbor.page_id]);
      }
    }
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: error.message });
  } finally {
    if (client) client.release();
  }
});

app.delete('/admin/api/navbar/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid menu item ID.' });
    await query('DELETE FROM navbar_items WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Team Members -----
app.get('/admin/api/team', requireAdmin, async (_req, res) => {
  try {
    const members = await query(
      'SELECT * FROM team_members ORDER BY sort_order ASC, id ASC'
    );
    res.json({ success: true, members });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

function isSafeTeamPhotoUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

async function saveTeamPhotoToMedia(client, file, altText) {
  const contentType = detectImageType(file.buffer);
  if (!contentType || contentType !== file.mimetype) {
    throw Object.assign(new Error('Upload a valid JPG, JPEG, or PNG photo.'), { status: 400 });
  }
  const ext = { 'image/jpeg': '.jpg', 'image/png': '.png' }[contentType];
  const filename = `${uuidv4()}${ext}`;
  const inserted = await client.query(
    `INSERT INTO media (filename, url, alt_text, content_type, image_data, page_slug)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [filename, '', String(altText || 'Team member photo').slice(0, 255), contentType, file.buffer, 'about']
  );
  const id = inserted.rows[0].id;
  const url = `/api/media/${id}/image`;
  await client.query('UPDATE media SET url = $1 WHERE id = $2', [url, id]);
  return url;
}

app.post('/admin/api/team', requireAdmin, upload.single('photo'), async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const position = typeof req.body?.position === 'string' ? req.body.position.trim() : '';
  const rawPhotoUrl = typeof req.body?.photo_url === 'string' ? req.body.photo_url.trim() : '';
  const isVisible = req.body?.is_visible !== 'false' && req.body?.is_visible !== false;

  if (!name || name.length > 120 || !position || position.length > 160) {
    return res.status(400).json({ success: false, error: 'Enter a valid member name and position.' });
  }
  if (!req.file && !isSafeTeamPhotoUrl(rawPhotoUrl)) {
    return res.status(400).json({ success: false, error: 'Upload a JPG, JPEG, or PNG photo (or provide a valid image URL).' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-team-order'))");
    const photoUrl = req.file ? await saveTeamPhotoToMedia(client, req.file, name) : rawPhotoUrl;
    const nextOrder = await client.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM team_members');
    const inserted = await client.query(
      `INSERT INTO team_members (name, position, photo_url, is_visible, sort_order)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, position, photoUrl, isVisible, Number(nextOrder.rows[0].value)]
    );
    await client.query('COMMIT');
    res.status(201).json({ success: true, member: inserted.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(e.status || 500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.put('/admin/api/team/:id', requireAdmin, upload.single('photo'), async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ success: false, error: 'Invalid team member ID.' });
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const position = typeof req.body?.position === 'string' ? req.body.position.trim() : '';
  const rawPhotoUrl = typeof req.body?.photo_url === 'string' ? req.body.photo_url.trim() : '';
  const isVisible = req.body?.is_visible !== 'false' && req.body?.is_visible !== false;

  if (!name || name.length > 120 || !position || position.length > 160) {
    return res.status(400).json({ success: false, error: 'Enter a valid member name and position.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const existing = await client.query('SELECT * FROM team_members WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!existing.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Team member not found.' });
    }
    let photoUrl = existing.rows[0].photo_url;
    if (req.file) {
      photoUrl = await saveTeamPhotoToMedia(client, req.file, name);
    } else if (rawPhotoUrl && isSafeTeamPhotoUrl(rawPhotoUrl)) {
      photoUrl = rawPhotoUrl;
    }
    const updated = await client.query(
      `UPDATE team_members
       SET name = $1, position = $2, photo_url = $3, is_visible = $4, updated_at = NOW()
       WHERE id = $5 RETURNING *`,
      [name, position, photoUrl, isVisible, req.params.id]
    );
    await client.query('COMMIT');
    res.json({ success: true, member: updated.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(e.status || 500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.post('/admin/api/team/:id/move', requireAdmin, async (req, res) => {
  const { direction } = req.body || {};
  if (!/^\d+$/.test(req.params.id) || !['up', 'down'].includes(direction)) {
    return res.status(400).json({ success: false, error: 'Choose a valid team member and direction.' });
  }
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-team-order'))");
    const currentResult = await client.query(
      'SELECT id, sort_order FROM team_members WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (!currentResult.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Team member not found.' });
    }
    const current = currentResult.rows[0];
    const comparison = direction === 'up' ? '<' : '>';
    const ordering = direction === 'up' ? 'DESC' : 'ASC';
    const neighborResult = await client.query(
      `SELECT id, sort_order FROM team_members
       WHERE sort_order ${comparison} $1
       ORDER BY sort_order ${ordering}, id ${ordering}
       LIMIT 1 FOR UPDATE`,
      [current.sort_order]
    );
    if (neighborResult.rowCount) {
      const neighbor = neighborResult.rows[0];
      await client.query('UPDATE team_members SET sort_order = $1, updated_at = NOW() WHERE id = $2', [neighbor.sort_order, current.id]);
      await client.query('UPDATE team_members SET sort_order = $1, updated_at = NOW() WHERE id = $2', [current.sort_order, neighbor.id]);
    }
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: error.message });
  } finally {
    if (client) client.release();
  }
});

app.delete('/admin/api/team/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid team member ID.' });
    const rows = await query('DELETE FROM team_members WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Team member not found.' });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Contact Messages -----
app.get('/admin/api/contacts', requireAdmin, async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM contact_messages ORDER BY created_at DESC');
    res.json({ success: true, contacts: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.patch('/admin/api/contacts/:id', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!/^\d+$/.test(req.params.id) || !['solved', 'unsolved'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Choose a valid message status.' });
    }
    await query(
      'UPDATE contact_messages SET status = $1, updated_at = NOW() WHERE id = $2',
      [status, req.params.id]
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.delete('/admin/api/contacts/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid message ID.' });
    const rows = await query('DELETE FROM contact_messages WHERE id = $1 RETURNING id', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Contact message not found.' });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('[HTTP] Request failed:', error);
  const isUploadError = error instanceof multer.MulterError || /upload a jpg|supported image/i.test(error.message || '');
  const status = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE' ? 413 : (isUploadError ? 400 : 500);
  res.status(status).json({
    success: false,
    error: status === 500 ? 'The request could not be completed.' : error.message,
  });
});

// =====================================================================
// Frontend routes (serve index.html for any non-API path so client-side routing works)
// =====================================================================
app.get(/^\/(?!api|admin|uploads).*/, (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

// =====================================================================
// Start
// =====================================================================
const invokedFile = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (invokedFile === import.meta.url) {
  try {
    await initializeBackend();
    dbAvailable = true;
  } catch (error) {
    console.error('[DB] Failed to initialize the live database:', error.message);
    console.error('[DB] Starting the frontend in offline fallback mode.');
  }
  app.listen(PORT, () => {
    console.log(`\n==========================================`);
    console.log(`  Vasudhaiva Tourism Server running`);
    console.log(`  Frontend : http://localhost:${PORT}/`);
    console.log(`  Admin    : http://localhost:${PORT}/admin`);
    console.log(`  Public API: http://localhost:${PORT}/api`);
    console.log(`  Neon DB  : ${dbAvailable ? 'Connected' : 'Offline fallback active'}`);
    console.log(`==========================================\n`);
  });
}

export default app;
