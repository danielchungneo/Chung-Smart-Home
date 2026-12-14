// Everything a phone needs to draw the hunt: POST { joinToken?, deviceToken? }.
// Never includes Moose's final code.
import { JOIN_TOKEN, deviceToken, postRoute, rpc } from '../_hunt.js';

export default postRoute(async (b) => {
  const joinToken = JOIN_TOKEN.test(String(b.joinToken || '')) ? b.joinToken : null;
  const token = deviceToken(b);
  if (!joinToken && !token) return { status: 200, data: { error: 'nojoin' } };
  return rpc('hunt_phone_state', { p_join_token: joinToken, p_device_token: token });
});
