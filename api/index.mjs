import app, { initializeBackend } from '../backend/server.js';

export default async function handler(req, res) {
  const incomingUrl = new URL(req.url || '/', 'http://vercel.local');
  const route = incomingUrl.searchParams.get('__route');
  if (route !== null) {
    incomingUrl.searchParams.delete('__route');
    req.url = `/${route.replace(/^\/+/, '')}${incomingUrl.search}`;
  }

  try {
    await initializeBackend();
  } catch (error) {
    console.error('[DB] Vercel request could not initialize the database:', error.message);
    return res.status(503).json({
      success: false,
      error: 'The website database is temporarily unavailable.',
    });
  }

  return app(req, res);
}
