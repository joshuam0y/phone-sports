// How phones and the big screen find a way to reach each other.
// STUN comes first, so a direct connection is used whenever the networks allow it.
// TURN is a relay: it passes the traffic along when a strict network (school or work wifi,
// some phone carriers) blocks the direct route. Leave TURN empty and the game works as before,
// just without that fallback.
//
// To add a relay, put its details here, for example:
//   { urls: ['turn:example.com:3478', 'turn:example.com:443?transport=tcp', 'turns:example.com:443'], username: 'user', credential: 'pass' },
// Only use a login that the provider means to be public. A private key or API secret must never go in this file,
// because everyone who opens the game can read it.
export const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

export const TURN = [
];

const isTurn = (s) => s && [].concat(s.urls ?? []).some((u) => /^turns?:/i.test(String(u)));

/** STUN servers first, then any relay that is filled in properly. */
export function iceServers(stun = STUN, turn = TURN) {
  const relays = (Array.isArray(turn) ? turn : []).filter((s) => isTurn(s) && typeof s.username === 'string' && typeof s.credential === 'string');
  return [...stun, ...relays];
}

export const peerOptions = () => ({ config: { iceServers: iceServers() } });
