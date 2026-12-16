// One Vercel function for every /api/hunt/* route (Hobby plan caps function count).
// GET  /api/hunt/join?s=  → phone join screen
// GET  /api/hunt/tag?t=   → phone tag check-in screen
// POST /api/hunt/{join,tag,letters,puzzle,hint,state,lock}
import {
  COLORS, JOIN_TOKEN, LETTERS, TAG_ID,
  bad, body, deviceToken, json, redirect, rpc,
} from '../_hunt.js';

const PHASE = /^[a-z]{1,8}$/;

async function postJson(res, work) {
  try {
    const result = await work();
    return json(res, result?.status || 200, result?.data ?? result);
  } catch (e) {
    console.error('[hunt]', e);
    return json(res, 502, { error: 'server', message: e.message });
  }
}

export default async function handler(req, res) {
  const action = String(req.query.action || '').toLowerCase();

  if (req.method === 'GET') {
    if (action === 'join') {
      const s = String(req.query.s || '');
      return redirect(res, JOIN_TOKEN.test(s) ? `/hunt/join?s=${encodeURIComponent(s)}` : '/hunt/join');
    }
    if (action === 'tag') {
      const t = String(req.query.t || '').trim().toLowerCase();
      return redirect(res, TAG_ID.test(t) ? `/hunt/tag/${t}` : '/hunt/play');
    }
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: 'method' });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: 'method' });
  }

  const b = body(req);

  if (action === 'join') {
    return postJson(res, async () => {
      const joinToken = String(b.joinToken || '');
      const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
      const color = COLORS.includes(b.color) ? b.color : 'honey';
      if (!JOIN_TOKEN.test(joinToken)) return bad('join code');
      if (!name) return { status: 200, data: { error: 'name' } };
      return rpc('hunt_join', {
        p_join_token: joinToken, p_name: name, p_color: color, p_device_token: deviceToken(b),
      });
    });
  }

  if (action === 'tag') {
    return postJson(res, async () => {
      const tagId = String(b.tagId || '').trim().toLowerCase();
      if (!TAG_ID.test(tagId)) return bad('tag');
      const token = deviceToken(b);
      if (!token) return { status: 200, data: { result: 'nojoin' } };
      return rpc('hunt_checkin', { p_device_token: token, p_tag_id: tagId });
    });
  }

  if (action === 'letters') {
    return postJson(res, async () => {
      const letters = String(b.letters || '').trim().toUpperCase();
      if (!LETTERS.test(letters)) return bad('letters');
      const token = deviceToken(b);
      if (!token) return { status: 200, data: { result: 'nojoin' } };
      return rpc('hunt_checkin', { p_device_token: token, p_letters: letters });
    });
  }

  if (action === 'puzzle') {
    return postJson(res, async () => {
      const token = deviceToken(b);
      const step = Number(b.step);
      const phase = b.phase == null ? null : String(b.phase);
      if (!token) return bad('device token');
      if (!Number.isInteger(step) || step < 1 || step > 50) return bad('step');
      if (phase !== null && !PHASE.test(phase)) return bad('phase');
      return rpc('hunt_puzzle_solved', { p_device_token: token, p_step: step, p_phase: phase });
    });
  }

  if (action === 'hint') {
    return postJson(res, async () => {
      const token = deviceToken(b);
      const step = Number(b.step);
      const phase = b.phase == null ? null : String(b.phase);
      if (!token) return bad('device token');
      if (!Number.isInteger(step) || step < 1 || step > 50) return bad('step');
      if (phase !== null && !PHASE.test(phase)) return bad('phase');
      return rpc('hunt_phone_hint', {
        p_device_token: token, p_step: step, p_phase: phase, p_peek: Boolean(b.peek),
      });
    });
  }

  if (action === 'state') {
    return postJson(res, async () => {
      const joinToken = JOIN_TOKEN.test(String(b.joinToken || '')) ? b.joinToken : null;
      const token = deviceToken(b);
      if (!joinToken && !token) return { status: 200, data: { error: 'nojoin' } };
      return rpc('hunt_phone_state', { p_join_token: joinToken, p_device_token: token });
    });
  }

  if (action === 'lock') {
    return postJson(res, async () => {
      const token = deviceToken(b);
      const code = String(b.code || '').trim();
      if (!token) return bad('device token');
      if (!/^[0-9]{4}$/.test(code)) return bad('code');
      return rpc('hunt_piano_lock', { p_device_token: token, p_code: code });
    });
  }

  // Selfie uploads need the service role (storage + doodle insert). That lives in the
  // hunt-selfie edge function — phones call it directly. This route is a clear pointer.
  if (action === 'selfie') {
    return json(res, 501, {
      error: 'use_edge',
      message: 'POST the selfie to the hunt-selfie Supabase edge function with x-device-token.',
    });
  }

  return json(res, 404, { error: 'unknown_action', message: `Unknown hunt action: ${action}` });
}
