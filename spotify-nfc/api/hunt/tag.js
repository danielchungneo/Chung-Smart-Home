// The URL on every hunt NFC tag:  /api/hunt/tag?t=TAG_ID
// GET  → into the phone app, which checks in with this phone's device token.
// POST { deviceToken, tagId } → check in. The server decides if this tag answers the current step.
import { TAG_ID, bad, deviceToken, json, postRoute, redirect, rpc } from '../_hunt.js';

const checkin = postRoute(async (b) => {
  const tagId = String(b.tagId || '').trim().toLowerCase();
  if (!TAG_ID.test(tagId)) return bad('tag');
  const token = deviceToken(b);
  if (!token) return { status: 200, data: { result: 'nojoin' } };
  return rpc('hunt_checkin', { p_device_token: token, p_tag_id: tagId });
});

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const t = String(req.query.t || '').trim().toLowerCase();
    return redirect(res, TAG_ID.test(t) ? `/hunt/tag/${t}` : '/hunt/play');
  }
  if (req.method === 'POST') return checkin(req, res);
  res.setHeader('Allow', 'GET, POST');
  return json(res, 405, { error: 'method' });
}
