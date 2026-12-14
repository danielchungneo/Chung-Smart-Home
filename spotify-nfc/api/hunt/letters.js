// No NFC? POST { deviceToken, letters } with the 4 letters printed on the tag.
import { LETTERS, bad, deviceToken, postRoute, rpc } from '../_hunt.js';

export default postRoute(async (b) => {
  const letters = String(b.letters || '').trim().toUpperCase();
  if (!LETTERS.test(letters)) return bad('letters');
  const token = deviceToken(b);
  if (!token) return { status: 200, data: { result: 'nojoin' } };
  return rpc('hunt_checkin', { p_device_token: token, p_letters: letters });
});
