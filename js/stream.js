// What a phone tells all the time (steering, pointing). It goes over the channel that never waits for a lost packet,
// so one bad moment of Wi-Fi does not hold up everything after it. The last value is said again, in case it was the one that got lost.
const AGAIN = [70, 180]; // ms

export function createStream(send, { later = setTimeout, stop = clearTimeout } = {}) {
  let timers = [];
  return function stream(msg) {
    timers.forEach((t) => stop(t));
    send(msg);
    timers = AGAIN.map((ms) => later(() => send(msg), ms));
  };
}
