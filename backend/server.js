import express from 'express';
import compression from 'compression';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';
import { notifyAdminActivity, notifyNewContact, sendCustomerReplyEmail, isSmtpConfigured } from './mailer.js';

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
app.use(compression({ threshold: 512 }));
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

// ---------- Fast in-memory public cache (invalidated immediately on admin mutations) ----------
const PUBLIC_CACHE_TTL_MS = 60 * 1000;
const publicCache = new Map();
const mediaCache = new Map();

function getCached(key) {
  const entry = publicCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    publicCache.delete(key);
    return null;
  }
  return entry.value;
}
function setCached(key, value) {
  publicCache.set(key, { value, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS });
}
function clearPublicCache() {
  publicCache.clear();
}
function invalidateMediaCache(id) {
  if (id != null) mediaCache.delete(String(id));
  else mediaCache.clear();
}

const staticCacheOptions = {
  maxAge: '1h',
  etag: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (/\.(css|js)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
    }
  },
};

// Ensure uploads dir exists
const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'vasudhaiva-uploads')
  : path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Serve uploaded media statically
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', etag: true }));

// Serve frontend (public-facing)
const frontendDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendDir, staticCacheOptions));

// Serve admin panel (backend/public/admin)
const adminDir = path.join(__dirname, 'public', 'admin');
app.use('/admin', express.static(adminDir, staticCacheOptions));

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
    const destContactMigrationName = 'vasudhaiva-destinations-and-contact-v1';
    const destContactMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [destContactMigrationName]
    );
    if (destContactMigration.rowCount === 0) {
      const destContactSql = fs.readFileSync(path.join(__dirname, 'db', 'destinations-and-contact.sql'), 'utf8');
      await client.query(destContactSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [destContactMigrationName]
      );
      console.log('[DB] Updated Destinations/Home regions and contact message workflow');
    }
    const teamPackagesMigrationName = 'vasudhaiva-team-and-packages-v1';
    const teamPackagesMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [teamPackagesMigrationName]
    );
    if (teamPackagesMigration.rowCount === 0) {
      const teamPackagesSql = fs.readFileSync(path.join(__dirname, 'db', 'team-and-packages.sql'), 'utf8');
      await client.query(teamPackagesSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [teamPackagesMigrationName]
      );
      console.log('[DB] Separated /team page and seeded 10 rich destination packages');
    }
    const andamanMigrationName = 'vasudhaiva-andaman-code-145-v1';
    const andamanMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [andamanMigrationName]
    );
    if (andamanMigration.rowCount === 0) {
      const andamanSql = fs.readFileSync(path.join(__dirname, 'db', 'andaman-code-145.sql'), 'utf8');
      await client.query(andamanSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [andamanMigrationName]
      );
      console.log('[DB] Updated Andaman Islands destination with CODE 145 brochure');
    }
    const fourPackagesMigrationName = 'vasudhaiva-four-new-packages-v1';
    const fourPackagesMigration = await client.query(
      'SELECT 1 FROM app_migrations WHERE migration_name = $1',
      [fourPackagesMigrationName]
    );
    if (fourPackagesMigration.rowCount === 0) {
      const fourPackagesSql = fs.readFileSync(path.join(__dirname, 'db', 'four-new-packages.sql'), 'utf8');
      await client.query(fourPackagesSql);
      await client.query(
        'INSERT INTO app_migrations (migration_name) VALUES ($1)',
        [fourPackagesMigrationName]
      );
      console.log('[DB] Added 4 new tour packages (CODE 154, CODE 162, K008, K009)');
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

// Combined fast bootstrap endpoint (reduces 5 HTTP calls to 1 cached response)
app.get('/api/bootstrap/:slug', async (req, res) => {
  const slug = String(req.params.slug || 'home').toLowerCase();
  const cacheKey = `bootstrap:${slug}`;
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    return res.json(cached);
  }
  try {
    const [settingsRows, navbarRows, pageRows, reviewsRows, summaryRows, teamRows, destRows] = await Promise.all([
      query('SELECT setting_key, setting_value FROM site_settings'),
      query('SELECT * FROM navbar_items WHERE is_visible = TRUE ORDER BY sort_order ASC, id ASC'),
      query('SELECT * FROM pages WHERE slug = $1 AND is_visible = TRUE LIMIT 1', [slug]),
      query(`SELECT id, name, place, rating, comment, review_month, review_year
             FROM customer_reviews WHERE is_visible = TRUE
             ORDER BY created_at DESC, id DESC`),
      query(`SELECT COUNT(*)::INTEGER AS count,
                    COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0)::NUMERIC(2, 1) AS average
             FROM customer_reviews WHERE is_visible = TRUE`),
      query(`SELECT id, name, position, photo_url, tagline, bio, experience, specialities, languages, quote, phone, whatsapp_url, email, sort_order
             FROM team_members WHERE is_visible = TRUE
             ORDER BY sort_order ASC, id ASC`),
      query(`SELECT * FROM destinations WHERE is_visible = TRUE ORDER BY sort_order ASC, id ASC`),
    ]);
    const settings = {};
    for (const r of settingsRows) settings[r.setting_key] = r.setting_value;
    let page = null;
    if (pageRows.length) {
      const sections = await query(
        'SELECT * FROM sections WHERE page_id = $1 AND is_visible = TRUE ORDER BY sort_order ASC, id ASC',
        [pageRows[0].id]
      );
      page = { ...pageRows[0], sections };
    }
    const payload = {
      success: true,
      settings,
      items: navbarRows,
      page,
      reviews: reviewsRows,
      summary: summaryRows[0] || { count: 0, average: 0 },
      members: teamRows,
      destinations: destRows,
    };
    setCached(cacheKey, payload);
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(payload);
  } catch (e) {
    if (!dbAvailable) {
      return res.json({
        success: true,
        settings: fallbackSettings,
        items: fallbackNavbar,
        page: fallbackPages[slug] || null,
        reviews: [],
        summary: { count: 0, average: 0 },
        members: [],
      });
    }
    sendPublicError(res, e);
  }
});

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
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM team_members WHERE is_visible = TRUE),
        (SELECT COUNT(*)::text || ':' || COALESCE(MAX(updated_at)::text, '') FROM destinations WHERE is_visible = TRUE)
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
      `SELECT id, name, position, photo_url, tagline, bio, experience, specialities, languages, quote, phone, whatsapp_url, email, sort_order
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

// Destinations packages (public)
app.get('/api/destinations', async (_req, res) => {
  try {
    const destinations = await query(
      'SELECT * FROM destinations WHERE is_visible = TRUE ORDER BY sort_order ASC, id ASC'
    );
    res.json({ success: true, destinations });
  } catch (error) {
    if (!dbAvailable) return res.json({ success: true, destinations: [] });
    sendPublicError(res, error);
  }
});

app.get('/api/destinations/:slug', async (req, res) => {
  try {
    const rows = await query(
      'SELECT * FROM destinations WHERE slug = $1 AND is_visible = TRUE LIMIT 1',
      [String(req.params.slug || '').toLowerCase()]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Destination not found.' });
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json({ success: true, destination: rows[0] });
  } catch (error) {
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
    const inserted = await query(
      'INSERT INTO contact_messages (name, email, phone, message, status) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [name.trim(), email.trim(), (phone || '').trim(), message.trim(), 'unread']
    );
    notifyNewContact({
      id: inserted[0]?.id,
      name: name.trim(),
      email: email.trim(),
      phone: (phone || '').trim(),
      message: message.trim(),
    });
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
      notifyAdminActivity({
        action: 'Failed admin login attempt',
        category: 'Security',
        severity: 'warning',
        summary: 'Someone entered an incorrect administrator password on the Verified Member Portal.',
        ip: address,
      });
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
    notifyAdminActivity({
      action: 'Admin logged in',
      category: 'Login',
      severity: 'login',
      summary: 'An administrator successfully signed in to the Vasudhaiva Tourism Pvt. Ltd. Admin Panel.',
      details: [['Session Duration', '8 hours']],
      ip: address,
    });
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
    notifyAdminActivity({
      action: 'Admin logged out',
      category: 'Login',
      severity: 'info',
      summary: 'An administrator signed out of the Admin Panel.',
      ip: req.ip || req.socket.remoteAddress || 'unknown',
    });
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
    const contacts = await query("SELECT COUNT(*) AS c FROM contact_messages WHERE status IN ('unread', 'unsolved', 'seen')");
    const unreadContacts = await query("SELECT COUNT(*) AS c FROM contact_messages WHERE status IN ('unread', 'unsolved')");
    const reviews = await query('SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE is_visible = FALSE) AS pending FROM customer_reviews');
    const team = await query('SELECT COUNT(*) AS c FROM team_members');
    const dests = await query('SELECT COUNT(*) AS c FROM destinations');
    res.json({
      success: true,
      stats: {
        pages: parseInt(pages[0].c, 10),
        sections: parseInt(sections[0].c, 10),
        media: parseInt(media[0].c, 10),
        unsolved_contacts: parseInt(contacts[0].c, 10),
        unread_contacts: parseInt(unreadContacts[0].c, 10),
        reviews: parseInt(reviews[0].total, 10),
        pending_reviews: parseInt(reviews[0].pending, 10),
        team: parseInt(team[0].c, 10),
        destinations: parseInt(dests[0].c, 10),
        smtp_active: isSmtpConfigured(),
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated setting: ${req.params.key}`,
      category: 'Site Settings',
      severity: 'success',
      summary: `The website setting "${req.params.key}" was updated in the live database.`,
      details: [['Setting Key', req.params.key], ['New Value', setting_value || '(empty)']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Created page: ${page.title}`,
      category: 'Pages',
      severity: 'success',
      summary: `A new page "${page.title}" (/${page.slug}) was added to the website.`,
      details: [['Title', page.title], ['URL Slug', `/${page.slug}`], ['Visible', page.is_visible ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated page: ${page.title}`,
      category: 'Pages',
      severity: 'info',
      summary: `The page "${page.title}" (/${page.slug}) was updated.`,
      details: [['Title', page.title], ['URL Slug', `/${page.slug}`], ['Visible', page.is_visible ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.delete('/admin/api/pages/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid page ID.' });
    const existing = await query('SELECT title, slug FROM pages WHERE id = $1', [req.params.id]);
    await query('DELETE FROM navbar_items WHERE page_id = $1', [req.params.id]);
    await query('DELETE FROM pages WHERE id = $1', [req.params.id]);
    clearPublicCache();
    notifyAdminActivity({
      action: `Deleted page: ${existing[0]?.title || '#' + req.params.id}`,
      category: 'Pages',
      severity: 'danger',
      summary: `A page was permanently removed from the website.`,
      details: [['Page ID', req.params.id], ['Slug', existing[0]?.slug || 'unknown']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Added section: ${section.title || section.section_type}`,
      category: 'Sections',
      severity: 'success',
      summary: `A new "${section.section_type}" content section was added to page #${section.page_id}.`,
      details: [['Type', section.section_type], ['Title', section.title || '(untitled)'], ['Visible', section.is_visible ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated section: ${section.title || section.section_type}`,
      category: 'Sections',
      severity: 'info',
      summary: `Section #${req.params.id} ("${section.section_type}") was updated and published live.`,
      details: [['Section ID', req.params.id], ['Type', section.section_type], ['Title', section.title || '(untitled)']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Reordered section #${req.params.id}`,
      category: 'Sections',
      severity: 'info',
      summary: `Section #${req.params.id} was moved ${direction}.`,
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Deleted section #${req.params.id}`,
      category: 'Sections',
      severity: 'danger',
      summary: `Section #${req.params.id} was deleted.`,
      ip: req.ip || '',
    });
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
    const id = req.params.id;
    let entry = mediaCache.get(id);
    if (!entry) {
      const rows = await query('SELECT content_type, image_data, uploaded_at FROM media WHERE id = $1 LIMIT 1', [id]);
      if (!rows.length || !rows[0].image_data) return res.status(404).end();
      const buffer = rows[0].image_data;
      const etag = `"${crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16)}"`;
      entry = { contentType: rows[0].content_type || 'application/octet-stream', buffer, etag };
      if (mediaCache.size > 40) mediaCache.delete(mediaCache.keys().next().value);
      mediaCache.set(id, entry);
    }
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('ETag', entry.etag);
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    if (req.headers['if-none-match'] === entry.etag) return res.status(304).end();
    res.end(entry.buffer);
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
      clearPublicCache();
      notifyAdminActivity({
        action: `Uploaded image: ${media.rows[0].filename}`,
        category: 'Media Library',
        severity: 'success',
        summary: `A new image (${contentType}) was uploaded to the Media Library.`,
        details: [['Media ID', id], ['URL', url], ['Alt Text', media.rows[0].alt_text || '(none)']],
        ip: req.ip || '',
      });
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
      clearPublicCache();
      invalidateMediaCache(req.params.id);
      notifyAdminActivity({
        action: `Updated media: ${filename.trim()}`,
        category: 'Media Library',
        severity: 'info',
        summary: `Media item #${req.params.id} metadata${req.file ? ' and image file were' : ' was'} updated.`,
        details: [['Media ID', req.params.id], ['Alt Text', alt_text.trim() || '(none)']],
        ip: req.ip || '',
      });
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
    clearPublicCache();
    invalidateMediaCache(req.params.id);
    notifyAdminActivity({
      action: `Deleted media #${req.params.id}`,
      category: 'Media Library',
      severity: 'danger',
      summary: `Media item #${req.params.id} was deleted from the database.`,
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: req.body.is_visible ? `Approved review #${req.params.id}` : `Hidden review #${req.params.id}`,
      category: 'Traveller Reviews',
      severity: req.body.is_visible ? 'success' : 'warning',
      summary: `Review #${req.params.id} visibility was set to ${req.body.is_visible ? 'Published' : 'Hidden'}.`,
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Deleted review #${req.params.id}`,
      category: 'Traveller Reviews',
      severity: 'danger',
      summary: `Traveller review #${req.params.id} was permanently deleted.`,
      ip: req.ip || '',
    });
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
      clearPublicCache();
      notifyAdminActivity({
        action: `Added menu item: ${label.trim()}`,
        category: 'Navbar Menu',
        severity: 'success',
        summary: `A new navigation item "${label.trim()}" (${url || '/'}) was added.`,
        ip: req.ip || '',
      });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated menu item: ${label.trim()}`,
      category: 'Navbar Menu',
      severity: 'info',
      summary: `Menu item #${req.params.id} was updated to "${label.trim()}" (${url || '/'}).`,
      ip: req.ip || '',
    });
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
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const position = typeof b.position === 'string' ? b.position.trim() : '';
  const rawPhotoUrl = typeof b.photo_url === 'string' ? b.photo_url.trim() : '';
  const tagline = typeof b.tagline === 'string' ? b.tagline.trim().slice(0, 200) : '';
  const bio = typeof b.bio === 'string' ? b.bio.trim().slice(0, 4000) : '';
  const experience = typeof b.experience === 'string' ? b.experience.trim().slice(0, 120) : '';
  const specialities = typeof b.specialities === 'string' ? b.specialities.trim().slice(0, 500) : '';
  const languages = typeof b.languages === 'string' ? b.languages.trim().slice(0, 160) : '';
  const quote = typeof b.quote === 'string' ? b.quote.trim().slice(0, 400) : '';
  const phone = (typeof b.phone === 'string' && b.phone.trim()) ? b.phone.trim().slice(0, 60) : '+91 8584071770';
  const whatsappUrl = (typeof b.whatsapp_url === 'string' && b.whatsapp_url.trim())
    ? b.whatsapp_url.trim().slice(0, 500)
    : 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0';
  const email = (typeof b.email === 'string' && b.email.trim()) ? b.email.trim().slice(0, 160) : 'info@vasudhaivatourism.com';
  const isVisible = b.is_visible !== 'false' && b.is_visible !== false;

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
      `INSERT INTO team_members (name, position, photo_url, tagline, bio, experience, specialities, languages, quote, phone, whatsapp_url, email, is_visible, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
      [name, position, photoUrl, tagline, bio, experience, specialities, languages, quote, phone, whatsappUrl, email, isVisible, Number(nextOrder.rows[0].value)]
    );
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: `Added team member: ${name}`,
      category: 'Team Members',
      severity: 'success',
      summary: `${name} (${position}) was added to the /team page.`,
      details: [['Name', name], ['Position', position], ['Experience', experience || '—'], ['Visible', isVisible ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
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
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const position = typeof b.position === 'string' ? b.position.trim() : '';
  const rawPhotoUrl = typeof b.photo_url === 'string' ? b.photo_url.trim() : '';
  const tagline = typeof b.tagline === 'string' ? b.tagline.trim().slice(0, 200) : '';
  const bio = typeof b.bio === 'string' ? b.bio.trim().slice(0, 4000) : '';
  const experience = typeof b.experience === 'string' ? b.experience.trim().slice(0, 120) : '';
  const specialities = typeof b.specialities === 'string' ? b.specialities.trim().slice(0, 500) : '';
  const languages = typeof b.languages === 'string' ? b.languages.trim().slice(0, 160) : '';
  const quote = typeof b.quote === 'string' ? b.quote.trim().slice(0, 400) : '';
  const phone = (typeof b.phone === 'string' && b.phone.trim()) ? b.phone.trim().slice(0, 60) : '+91 8584071770';
  const whatsappUrl = (typeof b.whatsapp_url === 'string' && b.whatsapp_url.trim())
    ? b.whatsapp_url.trim().slice(0, 500)
    : 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0';
  const email = (typeof b.email === 'string' && b.email.trim()) ? b.email.trim().slice(0, 160) : 'info@vasudhaivatourism.com';
  const isVisible = b.is_visible !== 'false' && b.is_visible !== false;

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
       SET name = $1, position = $2, photo_url = $3, tagline = $4, bio = $5, experience = $6,
           specialities = $7, languages = $8, quote = $9, phone = $10, whatsapp_url = $11, email = $12,
           is_visible = $13, updated_at = NOW()
       WHERE id = $14 RETURNING *`,
      [name, position, photoUrl, tagline, bio, experience, specialities, languages, quote, phone, whatsappUrl, email, isVisible, req.params.id]
    );
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated team member: ${name}`,
      category: 'Team Members',
      severity: 'info',
      summary: `Team member profile #${req.params.id} (${name}) was updated.`,
      details: [['Name', name], ['Position', position], ['Photo Changed', req.file ? 'Yes' : 'No'], ['Visible', isVisible ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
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
    clearPublicCache();
    notifyAdminActivity({
      action: `Reordered team member #${req.params.id}`,
      category: 'Team Members',
      severity: 'info',
      summary: `Team member #${req.params.id} was moved ${direction}.`,
      ip: req.ip || '',
    });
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
    const rows = await query('DELETE FROM team_members WHERE id = $1 RETURNING id, name', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Team member not found.' });
    clearPublicCache();
    notifyAdminActivity({
      action: `Deleted team member: ${rows[0].name}`,
      category: 'Team Members',
      severity: 'danger',
      summary: `Team member "${rows[0].name}" (#${req.params.id}) was deleted.`,
      ip: req.ip || '',
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ----- Destinations (rich package CRUD) -----
function parseJsonArrayField(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function slugifyDestination(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

app.get('/admin/api/destinations', requireAdmin, async (_req, res) => {
  try {
    const rows = await query('SELECT * FROM destinations ORDER BY sort_order ASC, id ASC');
    res.json({ success: true, destinations: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/destinations', requireAdmin, upload.single('hero_file'), async (req, res) => {
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const slug = slugifyDestination(b.slug || name);
  const code = typeof b.code === 'string' ? b.code.trim().slice(0, 40) : '';
  const region = typeof b.region === 'string' ? b.region.trim().slice(0, 100) : 'India';
  const duration = typeof b.duration === 'string' ? b.duration.trim().slice(0, 80) : '';
  const nightsSummary = typeof b.nights_summary === 'string' ? b.nights_summary.trim().slice(0, 220) : '';
  const tripType = typeof b.trip_type === 'string' && b.trip_type.trim() ? b.trip_type.trim().slice(0, 80) : 'Responsible Journey';
  const priceDisplay = typeof b.price_display === 'string' && b.price_display.trim() ? b.price_display.trim().slice(0, 80) : 'On Request';
  const priceNote = typeof b.price_note === 'string' && b.price_note.trim() ? b.price_note.trim().slice(0, 160) : 'Varies by travel date & season';
  const shortDesc = typeof b.short_description === 'string' ? b.short_description.trim().slice(0, 2000) : '';
  const notesPolicy = typeof b.notes_policy === 'string' ? b.notes_policy.trim().slice(0, 4000) : '';
  const paymentTerms = typeof b.payment_terms === 'string' ? b.payment_terms.trim().slice(0, 4000) : '';
  const rawHero = typeof b.hero_image === 'string' ? b.hero_image.trim() : '';
  const isFeatured = b.is_featured_home === 'true' || b.is_featured_home === true;
  const isVisible = b.is_visible !== 'false' && b.is_visible !== false;

  if (!name || !slug) {
    return res.status(400).json({ success: false, error: 'Enter a valid destination name and URL slug.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-dest-order'))");
    const heroImage = req.file ? await saveTeamPhotoToMedia(client, req.file, name) : (isSafeMediaUrl(rawHero) ? rawHero : '');
    const nextOrder = await client.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM destinations');
    const inserted = await client.query(
      `INSERT INTO destinations (
        slug, code, name, region, duration, nights_summary, trip_type,
        price_display, price_note, short_description, hero_image,
        gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
        notes_policy, payment_terms, is_featured_home, is_visible, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18,$19,$20,$21,$22)
      RETURNING *`,
      [
        slug, code, name, region, duration, nightsSummary, tripType,
        priceDisplay, priceNote, shortDesc, heroImage,
        JSON.stringify(parseJsonArrayField(b.gallery_images, [])),
        JSON.stringify(parseJsonArrayField(b.highlights, [])),
        JSON.stringify(parseJsonArrayField(b.glance_rows, [])),
        JSON.stringify(parseJsonArrayField(b.inclusions, [])),
        JSON.stringify(parseJsonArrayField(b.exclusions, [])),
        JSON.stringify(parseJsonArrayField(b.itinerary, [])),
        notesPolicy, paymentTerms, isFeatured, isVisible, Number(nextOrder.rows[0].value),
      ]
    );
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: `Added destination package: ${name}`,
      category: 'Destinations',
      severity: 'success',
      summary: `New destination "${name}" (/destination/${slug}) was added.`,
      details: [['Code', code || '—'], ['Region', region], ['Duration', duration || '—'], ['Price', priceDisplay]],
      ip: req.ip || '',
    });
    res.status(201).json({ success: true, destination: inserted.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    const isDup = e?.code === '23505';
    res.status(isDup ? 409 : (e.status || 500)).json({
      success: false,
      error: isDup ? 'That URL slug is already used by another destination. Please choose a unique slug.' : e.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.put('/admin/api/destinations/:id', requireAdmin, upload.single('hero_file'), async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid destination ID.' });
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const slug = slugifyDestination(b.slug || name);
  const code = typeof b.code === 'string' ? b.code.trim().slice(0, 40) : '';
  const region = typeof b.region === 'string' ? b.region.trim().slice(0, 100) : 'India';
  const duration = typeof b.duration === 'string' ? b.duration.trim().slice(0, 80) : '';
  const nightsSummary = typeof b.nights_summary === 'string' ? b.nights_summary.trim().slice(0, 220) : '';
  const tripType = typeof b.trip_type === 'string' && b.trip_type.trim() ? b.trip_type.trim().slice(0, 80) : 'Responsible Journey';
  const priceDisplay = typeof b.price_display === 'string' && b.price_display.trim() ? b.price_display.trim().slice(0, 80) : 'On Request';
  const priceNote = typeof b.price_note === 'string' && b.price_note.trim() ? b.price_note.trim().slice(0, 160) : 'Varies by travel date & season';
  const shortDesc = typeof b.short_description === 'string' ? b.short_description.trim().slice(0, 2000) : '';
  const notesPolicy = typeof b.notes_policy === 'string' ? b.notes_policy.trim().slice(0, 4000) : '';
  const paymentTerms = typeof b.payment_terms === 'string' ? b.payment_terms.trim().slice(0, 4000) : '';
  const rawHero = typeof b.hero_image === 'string' ? b.hero_image.trim() : '';
  const clearHero = b.clear_hero_image === 'true' || b.clear_hero_image === true;
  const isFeatured = b.is_featured_home === 'true' || b.is_featured_home === true;
  const isVisible = b.is_visible !== 'false' && b.is_visible !== false;

  if (!name || !slug) return res.status(400).json({ success: false, error: 'Enter a valid destination name and URL slug.' });

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const existing = await client.query('SELECT * FROM destinations WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!existing.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Destination not found.' });
    }
    const heroImage = req.file
      ? await saveTeamPhotoToMedia(client, req.file, name)
      : (clearHero ? '' : (isSafeMediaUrl(rawHero) && rawHero ? rawHero : existing.rows[0].hero_image));
    const updated = await client.query(
      `UPDATE destinations SET
        slug=$1, code=$2, name=$3, region=$4, duration=$5, nights_summary=$6, trip_type=$7,
        price_display=$8, price_note=$9, short_description=$10, hero_image=$11,
        gallery_images=$12::jsonb, highlights=$13::jsonb, glance_rows=$14::jsonb,
        inclusions=$15::jsonb, exclusions=$16::jsonb, itinerary=$17::jsonb,
        notes_policy=$18, payment_terms=$19, is_featured_home=$20, is_visible=$21, updated_at=NOW()
       WHERE id=$22 RETURNING *`,
      [
        slug, code, name, region, duration, nightsSummary, tripType,
        priceDisplay, priceNote, shortDesc, heroImage,
        JSON.stringify(parseJsonArrayField(b.gallery_images, existing.rows[0].gallery_images)),
        JSON.stringify(parseJsonArrayField(b.highlights, existing.rows[0].highlights)),
        JSON.stringify(parseJsonArrayField(b.glance_rows, existing.rows[0].glance_rows)),
        JSON.stringify(parseJsonArrayField(b.inclusions, existing.rows[0].inclusions)),
        JSON.stringify(parseJsonArrayField(b.exclusions, existing.rows[0].exclusions)),
        JSON.stringify(parseJsonArrayField(b.itinerary, existing.rows[0].itinerary)),
        notesPolicy, paymentTerms, isFeatured, isVisible, req.params.id,
      ]
    );
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated destination package: ${name}`,
      category: 'Destinations',
      severity: 'info',
      summary: `Destination package "${name}" (/destination/${slug}) was updated.`,
      details: [['Code', code || '—'], ['Region', region], ['Duration', duration || '—'], ['Price', priceDisplay]],
      ip: req.ip || '',
    });
    res.json({ success: true, destination: updated.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    const isDup = e?.code === '23505';
    res.status(isDup ? 409 : (e.status || 500)).json({
      success: false,
      error: isDup ? 'That URL slug is already used by another destination. Please choose a unique slug.' : e.message,
    });
  } finally {
    if (client) client.release();
  }
});

app.patch('/admin/api/destinations/:id/quick', requireAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid destination ID.' });
  const b = req.body || {};
  const updates = [];
  const params = [];
  if (typeof b.is_visible === 'boolean') {
    params.push(b.is_visible);
    updates.push(`is_visible = $${params.length}`);
  }
  if (typeof b.is_featured_home === 'boolean') {
    params.push(b.is_featured_home);
    updates.push(`is_featured_home = $${params.length}`);
  }
  if (!updates.length) return res.status(400).json({ success: false, error: 'Nothing to update.' });
  params.push(req.params.id);
  try {
    const rows = await query(
      `UPDATE destinations SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Destination not found.' });
    clearPublicCache();
    notifyAdminActivity({
      action: `Updated destination flags: ${rows[0].name}`,
      category: 'Destinations',
      severity: 'info',
      summary: `Quick status updated for "${rows[0].name}".`,
      details: [['Live', rows[0].is_visible ? 'Yes' : 'No'], ['Home Featured', rows[0].is_featured_home ? 'Yes' : 'No']],
      ip: req.ip || '',
    });
    res.json({ success: true, destination: rows[0] });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/destinations/:id/duplicate', requireAdmin, async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid destination ID.' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-dest-order'))");
    const existing = await client.query('SELECT * FROM destinations WHERE id = $1', [req.params.id]);
    if (!existing.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Destination not found.' });
    }
    const src = existing.rows[0];
    let candidate = `${src.slug}-copy`.slice(0, 100);
    let suffix = 2;
    while (true) {
      const check = await client.query('SELECT 1 FROM destinations WHERE slug = $1', [candidate]);
      if (!check.rowCount) break;
      candidate = `${src.slug}-copy-${suffix++}`.slice(0, 100);
    }
    const nextOrder = await client.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS value FROM destinations');
    const inserted = await client.query(
      `INSERT INTO destinations (
        slug, code, name, region, duration, nights_summary, trip_type,
        price_display, price_note, short_description, hero_image,
        gallery_images, highlights, glance_rows, inclusions, exclusions, itinerary,
        notes_policy, payment_terms, is_featured_home, is_visible, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18,$19,$20,$21,$22)
      RETURNING *`,
      [
        candidate, src.code, `${src.name} (Copy)`.slice(0, 180), src.region, src.duration, src.nights_summary, src.trip_type,
        src.price_display, src.price_note, src.short_description, src.hero_image,
        JSON.stringify(src.gallery_images || []),
        JSON.stringify(src.highlights || []),
        JSON.stringify(src.glance_rows || []),
        JSON.stringify(src.inclusions || []),
        JSON.stringify(src.exclusions || []),
        JSON.stringify(src.itinerary || []),
        src.notes_policy || '', src.payment_terms || '', false, false, Number(nextOrder.rows[0].value),
      ]
    );
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: `Duplicated destination: ${src.name}`,
      category: 'Destinations',
      severity: 'info',
      summary: `Created draft copy "${inserted.rows[0].name}" (/destination/${candidate}).`,
      ip: req.ip || '',
    });
    res.status(201).json({ success: true, destination: inserted.rows[0] });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.post('/admin/api/destinations/reorder', requireAdmin, async (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => /^\d+$/.test(String(id)))) {
    return res.status(400).json({ success: false, error: 'Provide a valid ordered list of destination IDs.' });
  }
  const uniqueIds = [...new Set(ids.map(id => Number(id)))];
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-dest-order'))");
    const existingRows = await client.query('SELECT id FROM destinations ORDER BY sort_order ASC, id ASC FOR UPDATE');
    const existingSet = new Set(existingRows.rows.map(r => Number(r.id)));
    const orderedIds = uniqueIds.filter(id => existingSet.has(id));
    for (const r of existingRows.rows) {
      const id = Number(r.id);
      if (!orderedIds.includes(id)) orderedIds.push(id);
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await client.query('UPDATE destinations SET sort_order = $1, updated_at = NOW() WHERE id = $2', [i + 1, orderedIds[i]]);
    }
    await client.query('COMMIT');
    clearPublicCache();
    notifyAdminActivity({
      action: 'Reordered destination packages',
      category: 'Destinations',
      severity: 'info',
      summary: `Updated display order for ${orderedIds.length} destination packages.`,
      ip: req.ip || '',
    });
    res.json({ success: true });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.post('/admin/api/destinations/:id/move', requireAdmin, async (req, res) => {
  const { direction } = req.body || {};
  if (!/^\d+$/.test(req.params.id) || !['up', 'down', 'top', 'bottom'].includes(direction)) {
    return res.status(400).json({ success: false, error: 'Choose a valid destination and direction.' });
  }
  const targetId = Number(req.params.id);
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vasudhaiva-dest-order'))");
    const rowsResult = await client.query('SELECT id FROM destinations ORDER BY sort_order ASC, id ASC FOR UPDATE');
    const ids = rowsResult.rows.map(r => Number(r.id));
    const idx = ids.indexOf(targetId);
    if (idx === -1) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Destination not found.' });
    }
    if (direction === 'up' && idx > 0) {
      [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
    } else if (direction === 'down' && idx < ids.length - 1) {
      [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
    } else if (direction === 'top' && idx > 0) {
      ids.splice(idx, 1);
      ids.unshift(targetId);
    } else if (direction === 'bottom' && idx < ids.length - 1) {
      ids.splice(idx, 1);
      ids.push(targetId);
    }
    for (let i = 0; i < ids.length; i++) {
      await client.query('UPDATE destinations SET sort_order = $1, updated_at = NOW() WHERE id = $2', [i + 1, ids[i]]);
    }
    await client.query('COMMIT');
    clearPublicCache();
    res.json({ success: true });
  } catch (e) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ success: false, error: e.message });
  } finally {
    if (client) client.release();
  }
});

app.delete('/admin/api/destinations/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid destination ID.' });
    const rows = await query('DELETE FROM destinations WHERE id = $1 RETURNING id, name', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Destination not found.' });
    clearPublicCache();
    notifyAdminActivity({
      action: `Deleted destination: ${rows[0].name}`,
      category: 'Destinations',
      severity: 'danger',
      summary: `Destination package "${rows[0].name}" (#${req.params.id}) was deleted.`,
      ip: req.ip || '',
    });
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
    if (!/^\d+$/.test(req.params.id) || !['unread', 'seen', 'unsolved', 'solved'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Choose a valid message status.' });
    }
    const normalized = status === 'unsolved' ? 'seen' : status;
    const rows = await query(
      `UPDATE contact_messages
       SET status = $1,
           seen_at = CASE WHEN $1 IN ('seen', 'solved') THEN COALESCE(seen_at, NOW()) ELSE NULL END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, email, status`,
      [normalized, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Contact message not found.' });
    const labelMap = { unread: 'Unread', seen: 'Unsolved (Seen)', solved: 'Solved' };
    notifyAdminActivity({
      action: `Marked enquiry #${req.params.id} as ${labelMap[normalized] || normalized}`,
      category: 'Contact Messages',
      severity: normalized === 'solved' ? 'success' : 'info',
      summary: `Contact enquiry from ${rows[0].name} (${rows[0].email}) was marked as ${labelMap[normalized] || normalized}.`,
      ip: req.ip || '',
    });
    res.json({ success: true, status: normalized });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/admin/api/contacts/:id/reply', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid message ID.' });
    }
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const replyMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const markSolved = req.body?.mark_solved !== false;
    if (!subject || subject.length > 200 || !replyMessage || replyMessage.length > 10000) {
      return res.status(400).json({ success: false, error: 'Enter a valid email subject and reply message.' });
    }
    const rows = await query('SELECT * FROM contact_messages WHERE id = $1 LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Contact message not found.' });
    const contact = rows[0];
    if (!contact.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
      return res.status(400).json({ success: false, error: 'This enquiry does not have a valid customer email.' });
    }

    await sendCustomerReplyEmail({
      toEmail: contact.email,
      toName: contact.name,
      subject,
      replyMessage,
      originalMessage: contact.message,
    });

    const newStatus = markSolved ? 'solved' : 'seen';
    const updated = await query(
      `UPDATE contact_messages
       SET status = $1,
           seen_at = COALESCE(seen_at, NOW()),
           replied_at = NOW(),
           reply_subject = $2,
           reply_message = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newStatus, subject, replyMessage, req.params.id]
    );

    notifyAdminActivity({
      action: `Replied to customer: ${contact.name}`,
      category: 'Customer Reply',
      severity: 'success',
      summary: `A reply email was sent from tourismvasudhaiva@gmail.com to ${contact.email}.`,
      details: [
        ['Customer', `${contact.name} <${contact.email}>`],
        ['Subject', subject],
        ['Status', newStatus === 'solved' ? 'Solved' : 'Unsolved (Seen)'],
        ['Reply Sent', replyMessage],
      ],
      ip: req.ip || '',
    });

    res.json({ success: true, contact: updated[0] });
  } catch (e) {
    console.error('[SMTP] Failed to reply to contact:', e);
    res.status(500).json({ success: false, error: e.message || 'Unable to send email reply.' });
  }
});

app.delete('/admin/api/contacts/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ success: false, error: 'Invalid message ID.' });
    const rows = await query('DELETE FROM contact_messages WHERE id = $1 RETURNING id, name, email', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Contact message not found.' });
    notifyAdminActivity({
      action: `Deleted enquiry #${req.params.id}`,
      category: 'Contact Messages',
      severity: 'danger',
      summary: `Contact message from ${rows[0].name} (${rows[0].email}) was permanently deleted.`,
      ip: req.ip || '',
    });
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
