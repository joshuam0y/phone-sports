// Automatic graphics quality, shared by every scene.
// Drops after sustained slow frames and climbs back after sustained smooth ones.
export const MIN_QUALITY = 0.75;

const NORMAL = 1000 / 60;
const DROP_AFTER = 800;
const RECOVER_AFTER = 4000;
const MAX_RECOVER = 32000;

export function createQuality({ slowMs = 21, fastMs = 19.5, down = 0.8, clock = () => performance.now() } = {}) {
  let quality = 1;
  let avg = NORMAL;
  let slow = 0, good = 0, sinceChange = 1500;
  let warmup = 15, outliers = 0;
  let recovery = RECOVER_AFTER;
  let direction = '';
  let last = null;

  function clear() {
    slow = 0; good = 0; avg = NORMAL;
  }

  function reset() {
    last = null; warmup = 15; outliers = 0; clear();
  }

  // For frames drawn on purpose at a lower rate, or not measured.
  function skip() {
    last = clock();
  }

  // ms is the actual time since the previous frame. True when the quality changed.
  function update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return false;

    const spike = ms > 250 || (ms >= 70 && ms > Math.max(avg, NORMAL) * 3);
    if (warmup > 0) {
      warmup--;
      return false;
    }
    if (spike) {
      outliers++;
      // One or two spikes are a loading hitch or a tab switch. A long run of them is a slow computer.
      if (outliers < 3) {
        return false;
      }
    } else {
      outliers = 0;
    }

    const sample = Math.min(ms, 250);
    sinceChange += sample;
    avg += (sample - avg) * (1 - Math.exp(-sample / 300));

    if (avg > slowMs) { slow += sample; good = 0; }
    else {
      slow = 0;
      good = avg <= fastMs ? good + sample : 0;
    }

    if (quality === 1 && sinceChange > 15000) recovery = RECOVER_AFTER;

    let next = quality;
    if (slow > DROP_AFTER && sinceChange >= 1500 && quality > MIN_QUALITY) {
      next = Math.max(MIN_QUALITY, quality * down);
      // Went back down soon after trying to go up: wait longer before trying again.
      if (direction === 'up' && sinceChange < 10000) recovery = Math.min(MAX_RECOVER, recovery * 2);
      direction = 'down';
    } else if (good >= recovery && sinceChange >= 1500 && quality < 1) {
      next = quality * 1.1;
      if (next >= 0.99) next = 1;
      direction = 'up';
    }

    if (Math.abs(next - quality) < 1e-9) return false;
    quality = next;
    clear();
    sinceChange = 0;
    outliers = 0;
    warmup = 2; // resizing can make the next frame or two uneven
    return true;
  }

  function tick() {
    const now = clock();
    const previous = last;
    last = now;
    if (previous === null) return false;
    if (globalThis.document?.hidden) {
      warmup = Math.max(warmup, 3);
      return false;
    }
    return update(now - previous);
  }

  return {
    get value() { return quality; },
    update, tick, reset, skip,
  };
}

export const createSportQuality = () => createQuality({ slowMs: 27, fastMs: 23, down: 0.85 });
