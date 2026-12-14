// Piano suit lock: POST { deviceToken, code } → hunt_piano_lock.
import { bad, deviceToken, postRoute, rpc } from '../_hunt.js';

export default postRoute(async (b) => {
  const token = deviceToken(b);
  const code = String(b.code || '').trim();
  if (!token) return bad('device token');
  if (!/^[0-9]{4}$/.test(code)) return bad('code');
  return rpc('hunt_piano_lock', { p_device_token: token, p_code: code });
});
