// The hub's lobby QR points here:  /api/hunt/join?s=JOIN_TOKEN
// GET  → into the phone app's join screen.
// POST { joinToken, name, color, deviceToken? } → join (or rename) this phone.
import { COLORS, JOIN_TOKEN, bad, deviceToken, json, postRoute, redirect, rpc } from '../_hunt.js';

const join = postRoute(async (b) => {
  const joinToken = String(b.joinToken || '');
  const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const color = COLORS.includes(b.color) ? b.color : 'honey';
  if (!JOIN_TOKEN.test(joinToken)) return bad('join code');
  if (!name) return { status: 200, data: { error: 'name' } };
  return rpc('hunt_join', { p_join_token: joinToken, p_name: name, p_color: color, p_device_token: deviceToken(b) });
});

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const s = String(req.query.s || '');
    return redirect(res, JOIN_TOKEN.test(s) ? `/hunt/join?s=${encodeURIComponent(s)}` : '/hunt/join');
  }
  if (req.method === 'POST') return join(req, res);
  res.setHeader('Allow', 'GET, POST');
  return json(res, 405, { error: 'method' });
}
