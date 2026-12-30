// How different Android browsers let a page feel the phone move. Kept apart from phone.js so it can be tested without a phone.
const DEG = 180 / Math.PI;
const num = Number.isFinite;

/** Android, also when the browser is set to "Desktop site" and calls itself a Linux computer: a small touch screen gives it away. */
export function isAndroid(ua, touches = 0, shortSide = Infinity) {
  return /Android/.test(ua) || (/X11; Linux/.test(ua) && touches > 1 && shortSide < 600);
}

const CHROME = { name: 'Chrome', pack: 'com.android.chrome' };
const SAMSUNG = { name: 'Samsung Internet', pack: 'com.sec.android.app.sbrowser' };
/** The browser to try when this one keeps the motion sensors to itself, or null when there is none to suggest. */
export function otherBrowser(ua, model = '') {
  if (/SamsungBrowser|Firefox|EdgA|OPR|DuckDuckGo|; wv\)|FBAN|FBAV|Instagram/.test(ua)) return CHROME;
  return /^SM-/i.test(model) || /SM-[A-Z]/.test(ua) ? SAMSUNG : null;
}

/** A link that opens this page in that browser. */
export const linkFor = (url, { pack }) => `intent://${url.replace(/^https?:\/\//, '').replace(/#.*/, '')}#Intent;scheme=https;package=${pack};end`;

/**
 * Asks to use the sensors. Some browsers never show the question, never answer it, or say no and pass the sensors on anyway,
 * so what counts is whether the phone can be felt. `ask` is null in browsers without a question.
 */
export async function askAndroid(ask, feel, { wait = 20000, last = 1200 } = {}) {
  if (!ask) return 'granted'; // whoever listens next finds out
  let answer;
  try { answer = Promise.resolve(ask()).catch(() => 'denied'); } catch { answer = Promise.resolve('denied'); }
  const said = answer.then((a) => (a === 'granted' ? 'granted' : feel(last).then((yes) => (yes ? 'granted' : 'denied'))));
  const felt = feel(wait).then((yes) => (yes ? 'granted' : 'denied'));
  return Promise.race([said, felt]);
}

/**
 * The second way in: the separate gyroscope and accelerometer, for browsers whose motion events stay silent.
 * Samples have the same shape and signs as Android motion events. Returns a function that stops it.
 */
export function openSensors(onSample, scope = globalThis) {
  const { Gyroscope, Accelerometer } = scope;
  if (!Gyroscope || !Accelerometer) return () => {};
  const open = [];
  const stop = () => open.splice(0).forEach((s) => { try { s.stop(); } catch { /* never started */ } });
  try {
    const pull = new Accelerometer({ frequency: 60 });
    const turn = new Gyroscope({ frequency: 60 });
    turn.addEventListener('reading', () => {
      if (![turn.x, turn.y, turn.z].every(num)) return;
      onSample({ t: turn.timestamp ?? performance.now(), rx: turn.x * DEG, ry: turn.y * DEG, rz: turn.z * DEG, gx: pull.x, gy: pull.y, gz: pull.z });
    });
    for (const s of [pull, turn]) { s.addEventListener('error', stop); open.push(s); }
    for (const s of [...open]) s.start();
  } catch { stop(); }
  return stop;
}
