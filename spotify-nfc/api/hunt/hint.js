// Next hint on the shared ladder: POST { deviceToken, step, phase, peek? }.
// Hints are free and unlimited; a press for a step the team already left is ignored.
import { bad, deviceToken, postRoute, rpc } from '../_hunt.js';

const PHASE = /^[a-z]{1,8}$/;

export default postRoute(async (b) => {
  const token = deviceToken(b);
  const step = Number(b.step);
  const phase = b.phase == null ? null : String(b.phase);
  if (!token) return bad('device token');
  if (!Number.isInteger(step) || step < 1 || step > 50) return bad('step');
  if (phase !== null && !PHASE.test(phase)) return bad('phase');
  return rpc('hunt_phone_hint', { p_device_token: token, p_step: step, p_phase: phase, p_peek: b.peek === true });
});
