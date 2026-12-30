// One look for every clock in the game: a dark panel with stadium digits, red for the last seconds. Pure words here, drawing in css (.clock).
/** 75 -> "1:15"; with `tenths` the last ten seconds read "9.4". */
export function clockText(seconds, tenths = false) {
  const s = Math.max(0, Number(seconds) || 0);
  if (tenths && s < 10) return (Math.floor(s * 10) / 10).toFixed(1);
  const whole = Math.ceil(s - 1e-9);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
/** Puts the time in a clock element; touches the page only when it changes. No number: hidden. */
export function showClock(el, seconds, tenths = false) {
  const on = typeof seconds === 'number' && Number.isFinite(seconds), words = on ? clockText(seconds, tenths) : '', late = String(on && seconds < 10);
  if (el.hidden === on) el.hidden = !on;
  if (on && el.textContent !== words) el.textContent = words;
  if (el.dataset.late !== late) el.dataset.late = late;
}
