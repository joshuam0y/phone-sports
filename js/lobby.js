// The plaza on this screen: builds the 3D park when the lobby opens, takes it down when a game starts,
// moves the people and keeps their names above their heads. plaza.js has the walking, plaza-scene.js the drawing.
import { CATALOG } from './catalog.js';
import { createLimiter } from './chat.js';
import { REACH, createPlaza, cleanPeople, liftTags } from './plaza.js';
import { createPlazaScene } from './plaza-scene.js';
import { cleanLook } from './playground.js';
import { cleanExtraSnapshot } from './plaza-drills.js';

/** players(): everyone in the room, with public or real ids. bumped(pair), jumped(), happened(event): for sounds. */
export function createLobby({ view, watching, players, shown = players, bumped, jumped, happened = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const plaza = createPlaza(CATALOG.map((s) => s.id));
  const limits = new Map();  // id -> limiter for emotes
  const tags = new Map();    // id -> element
  let look = null, scene = null, told = {}, eased = {}, insets = null, insetsFor = 0, burst = 0;
  let practice = [], practiceOwner = null;

  function measure() {
    const W = innerWidth, H = innerHeight, box = (q) => document.querySelector(q)?.getBoundingClientRect() ?? { left: W, top: H, bottom: 0 };
    const dock = H - box('#lobby .dock').top, ticket = box('#lobby .ticket');
    document.body.style.setProperty('--dock', `${Math.round(dock)}px`);
    insets = W / H > 1.1 ? { left: 0, right: W - ticket.left, top: Math.min(48, H * 0.07), bottom: dock } : { left: 0, right: 0, top: Math.max(ticket.bottom, box('#lobby .brand').bottom), bottom: dock };
  }

  function ease(dt) {
    const k = 1 - Math.exp(-dt * 14), next = {};
    for (const [id, t] of Object.entries(told)) {
      const p = eased[id];
      next[id] = p && Math.hypot(p.x - t.x, p.z - t.z) < 3 ? { ...t, x: p.x + (t.x - p.x) * k, z: p.z + (t.z - p.z) * k, h: p.h + (t.h - p.h) * k } : { ...t };
    }
    eased = next;
  }

  function paintTags(list, dt) {
    const seen = new Set(), shown = [];
    for (const p of list) {
      const spot = scene.above(p.id);
      if (!spot) continue;
      seen.add(p.id);
      let tag = tags.get(p.id);
      if (!tag) { tag = document.createElement('div'); tag.className = 'name-tag'; $('tags').append(tag); tags.set(p.id, tag); }
      if (tag.textContent !== p.name || tag.wide !== innerWidth) { tag.textContent = p.name; tag.wide = innerWidth; tag.size = null; }
      tag.style.background = p.color;
      tag.size ??= [tag.offsetWidth, tag.offsetHeight]; // measured once: asking every frame is slow
      const [w, h] = tag.size;
      shown.push({ tag, w, h, up: tag.up ?? 0, x: Math.max(w / 2 + 2, Math.min(innerWidth - w / 2 - 2, spot.x * innerWidth)), y: spot.y * innerHeight });
    }
    liftTags(shown).forEach((up, i) => {
      const { tag, x, y } = shown[i];
      tag.up = up;
      tag.lift = tag.lift === undefined ? up : tag.lift + (up - tag.lift) * (1 - Math.exp(-dt * 10));
      tag.style.transform = `translate(${x.toFixed(1)}px, ${(y - tag.lift).toFixed(1)}px) translate(-50%, -100%)`;
    });
    for (const [id, tag] of tags) if (!seen.has(id)) { tag.remove(); tags.delete(id); }
  }
  /** How many people stand at each game. */
  const counts = new Map(); // sport -> element
  function paintCounts(list, selected) {
    for (const s of plaza.spots) {
      const n = selected === null || s.soon ? 0 : list.filter((p) => Math.hypot(p.x - s.x, p.z - s.z) < REACH).length, spot = n ? scene.spotAt(s.id) : null;
      let tag = counts.get(s.id);
      if (!spot) { tag?.remove(); counts.delete(s.id); continue; }
      if (!tag) { tag = document.createElement('div'); tag.className = 'spot-count'; $('tags').append(tag); counts.set(s.id, tag); }
      const words = `${n} here`; if (tag.textContent !== words) tag.textContent = words;
      tag.toggleAttribute('data-picked', s.id === selected);
      tag.style.transform = `translate(${(spot.x * innerWidth).toFixed(1)}px, ${(spot.y * innerHeight).toFixed(1)}px) translate(-50%, 0)`;
    }
  }
  /** What goes on in the playground, in words at the top of the picture. */
  function paintNote(list) {
    const box = $('parkNote'), name = (id) => list.find((p) => p.id === id)?.name ?? '', r = look?.result, run = look?.runs?.[0];
    let head = '', words = '';
    if (r) { words = r.by ? (r.words === 'GOAL!' ? `GOAL! ${name(r.by)} scores` : `${name(r.by)} ${r.words}`) : r.words; if (r.words === 'GOAL!') head = `${look.score[1]} : ${look.score[0]}`; }
    else if (run) { head = `${run[1].toFixed(1)} s`; words = `${name(run[0])} climbs to the bell${look.best ? ` · best ${look.best.t.toFixed(1)} s` : ''}`; }
    if (practice.length && !(r?.words === 'GOAL!')) {
      const latest = practice[practice.length - 1];
      head = list.length > 1 ? name(practiceOwner ?? '') : '';
      words = latest.instruction;
    }
    box.hidden = !words;
    if (box.firstElementChild.textContent !== head) box.firstElementChild.textContent = head;
    if (box.lastElementChild.textContent !== words) box.lastElementChild.textContent = words;
  }
  const hideTags = () => { for (const tag of [...tags.values(), ...counts.values()]) tag.remove(); tags.clear(); counts.clear(); $('parkNote').hidden = true; };

  return {
    plaza,
    /** True when the message was about walking around. */
    input(id, msg, now) {
      if (msg.t === 'move') plaza.move(id, msg.x, msg.y, now);
      else if (msg.t === 'jump') { if (plaza.person(id)?.air === false) jumped(); plaza.jump(id); } else if (msg.t === 'emote') {
        if (!limits.has(id)) limits.set(id, createLimiter({ burst: 6, every: 500 }));
        if (limits.get(id)(now)) plaza.emote(id, msg.name, now);
      } else return false;
      return true;
    },
    /** People keep their places between games. */
    sync() { if (!watching) plaza.setMembers(players().map((p) => p.id)); },
    /** Winners dance when they are back. */
    celebrate(ids) { const now = performance.now(); for (const id of ids) plaza.emote(id, 'dance', now); burst = 1; },
    get calm() { return !burst && !practice.length && (watching ? !Object.values(told).some((p) => p.emote || p.speed > 0.05 || p.air) && !look?.result : plaza.calm); },
    /** ceremony: null or [{id, name, color, avatar, place}] from first to last. */
    frame(dt, { selected, choosing = false, ceremony = null, relaxed, practicing = null }) {
      if (!scene) { scene = createPlazaScene(view, plaza.spots); insets = null; }
      if (!insets || (insetsFor -= dt) <= 0) { measure(); insetsFor = 0.3; }
      if (watching) ease(dt);
      else {
        const events = [];
        for (const pair of plaza.update(dt, performance.now(), events)) bumped(pair);
        look = plaza.yard.look();
        for (const e of events) { happened(e); scene.event(e); }
      }
      const list = shown().map((p) => ({ ...(watching ? eased[p.id] : plaza.person(p.id)), id: p.id, name: p.name, color: p.color, avatar: p.avatar, handed: p.handed })).filter((p) => Number.isFinite(p.x));
      // Somebody who has already left still gets their place on the podium.
      for (const c of ceremony ?? []) if (!list.some((p) => p.id === c.id)) list.push({ ...c, x: 0, z: 5, h: 0, face: null, speed: 0, emote: null });
      if (!watching && practicing) {
        practice = practicing.visuals().filter((p) => list.some((q) => q.id === p.id));
        practiceOwner = practice.at(-1)?.id ?? null;
      } else if (watching) {
        for (const p of practice) {
          // Keep the little animations moving between snapshots from the host.
          if (p.sport !== 'karts') p.time += dt;
        }
      }
      if (burst) { scene.burst(1); burst = 0; }
      const roomForNames = ceremony ? { ...insets, top: Math.max(insets.top, Math.min(110, innerHeight * 0.15)) } : insets;
      scene.update({ people: list, selected, insets: roomForNames, ceremony, dt, relaxed, look, practice });
      paintTags(list, dt);
      paintCounts(list, choosing ? selected : null);
      if (ceremony) $('parkNote').hidden = true; else paintNote(list);
    },
    hideTags,
    /** Where somebody's head is, as shares of the picture, and how high their name is in pixels. */
    above(id) { const at = scene?.above(id), tag = tags.get(id); return at && { ...at, up: (tag?.lift ?? 0) + (tag?.size?.[1] ?? 0) + 4 }; },
    places: () => (watching ? eased : Object.fromEntries(players().map((p) => [p.id, plaza.person(p.id)]))),
    close() { hideTags(); scene?.dispose(); scene = null; if (!watching) { practice = []; practiceOwner = null; } },
    get open() { return Boolean(scene); },
    snapshot: (aliasOf) => ({ people: plaza.snapshot(aliasOf), look: plaza.yard.look(aliasOf), practice: practice.map(({ id, ...p }) => p), practiceOwner: practiceOwner ? aliasOf(practiceOwner) : null }),
    apply(raw) {
        told = cleanPeople(raw?.people); look = cleanLook(raw?.look);
        practice = cleanExtraSnapshot(raw?.practice);
        practiceOwner = typeof raw?.practiceOwner === 'string' && /^p[0-7]$/.test(raw.practiceOwner) ? raw.practiceOwner : null;
      },
    debug: () => ({ scene, plaza, eased }),
  };
}
