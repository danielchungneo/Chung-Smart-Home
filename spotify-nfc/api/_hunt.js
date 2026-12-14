// House hunt helpers for the /api/hunt/* routes.
// Every write goes through a Supabase function that checks the phone's device token, so these
// routes only need the publishable key. The service-role key never lives on Vercel.

const SUPABASE_URL = () => (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = () => process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const TAG_ID = /^[a-z0-9]{10,40}$/;
export const LETTERS = /^[A-Za-z]{4}$/;
export const JOIN_TOKEN = /^[A-Za-z0-9_-]{8,80}$/;
export const DEVICE_TOKEN = /^[a-f0-9]{32,80}$/;
export const COLORS = ['moss', 'clay', 'honey', 'fjord', 'plum', 'pine', 'berry', 'sand', 'ocean', 'rose', 'slate'];

/** Call a public.hunt_* function over PostgREST. Returns its JSON result. */
export async function rpc(fn, args) {
  const url = SUPABASE_URL();
  const key = SUPABASE_KEY();
  if (!url || !key) throw new Error('Supabase URL or publishable key is not set on this deployment.');
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  if (!r.ok) {
    let message = text;
    try { message = JSON.parse(text).message || text; } catch { /* plain text */ }
    throw new Error(`${fn} failed (${r.status}): ${message}`);
  }
  return text ? JSON.parse(text) : null;
}

/** JSON body from a POST (Vercel parses JSON; fall back to the raw string). */
export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

export function json(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

/** POST-only JSON route with shared error handling. */
export function postRoute(handle) {
  return async (req, res) => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return json(res, 405, { error: 'method' });
    }
    try {
      const result = await handle(body(req));
      return json(res, result?.status || 200, result?.data ?? result);
    } catch (e) {
      console.error('[hunt]', e);
      return json(res, 502, { error: 'server', message: e.message });
    }
  };
}

export const bad = (what) => ({ status: 400, data: { error: 'bad_request', message: `Missing or invalid ${what}.` } });

export const deviceToken = (b) => (DEVICE_TOKEN.test(String(b.deviceToken || '')) ? b.deviceToken : null);

/** 302 into the phone app (the SPA under /hunt). */
export function redirect(res, location) {
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 302;
  res.setHeader('Location', location);
  res.end();
}
