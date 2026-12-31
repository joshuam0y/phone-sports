// The "how to hold it" screen on the phone: before a sport this phone has not played yet, and whenever somebody asks.
// The words come from lessons.js and the moving player from coach.js, which is loaded when it is first needed.
import { clockText } from './clock.js';
import { iconOf, sportById } from './catalog.js';
import { LESSONS, lessonsFor } from './lessons.js';
import { pressWords } from './tips.js';

/** Which way the glass looks when you take hold of it, from the first picture of the lesson. */
export function faceWords(lesson) {
  const [, up, ahead] = lesson.frames[0].scr;
  return up > 0.6 ? 'Screen faces up' : ahead < 0 ? 'Screen faces you' : 'Screen faces away from you';
}

/** look(): this player's {avatar, color}. onReady(n): they have seen it. onStart(), onBack(): the leader's buttons. */
export function createLessonSheet({ make, setText, look, refresh, onReady, onStart, onBack, onHand }) {
  const $ = (id) => document.getElementById(id);
  const box = make(`<section id="lesson" role="dialog" aria-modal="true" aria-labelledby="lessonTitle" hidden>
    <header><button type="button" id="lessonBack" class="quiet" hidden>‹ Back</button><i id="lessonIcon" aria-hidden="true"></i><div><h2 id="lessonTitle"></h2><p id="lessonPart"></p></div><button type="button" id="lessonHand" class="quiet"></button></header>
    <p id="lessonFace"></p>
    <div id="lessonStage" aria-hidden="true"></div>
    <p id="lessonPress"></p>
    <ol id="lessonSteps"></ol><p id="lessonDots" aria-hidden="true"></p>
    <p id="lessonTip" hidden></p>
    <p id="lessonWait" role="status" hidden></p>
    <button type="button" id="lessonDone" class="big"></button></section>`);
  $('settings').before(box);

  let what = null;    // {sport, mode, kinds}
  let part = 0;       // which of the kinds is showing
  let brief = null;   // the big screen is waiting for this phone: {n, done, list}
  let leading = false, hand = 'right';
  let coach = null, ticket = 0;

  // One step at a time, the one the player is showing.
  const light = (n) => { for (const id of ['lessonSteps', 'lessonDots']) [...$(id).children].forEach((li, i) => li.classList.toggle('on', i === n)); };

  async function play() {
    const mine = ++ticket;
    stopCoach();
    const lesson = LESSONS[what.kinds[part]], left = hand === 'left';
    try {
      const { createCoach } = await import('./coach.js');
      if (mine !== ticket) return;
      const canvas = document.createElement('canvas');
      $('lessonStage').replaceChildren(canvas);
      coach = createCoach(canvas, { ...look(), onStep: light });
      coach.show(lesson, left);
    } catch (err) { // no 3D on this phone: the words and the icon do the job
      console.warn(err);
      if (mine !== ticket) return;
      stopCoach();
      $('lessonStage').innerHTML = iconOf(sportById(what.sport)); // our own drawing
      $('lessonSteps').dataset.all = 'true'; // nothing moves: all the steps at once
    }
  }
  function stopCoach() {
    try { coach?.dispose(); } catch { /* half built */ }
    coach = null;
    $('lessonStage').replaceChildren();
  }

  function show(next, isLeft) {
    const kinds = lessonsFor(next?.sport, next?.mode);
    if (!kinds.length) return;
    const sport = sportById(next.sport);
    what = { sport: sport.id, mode: next.mode, kinds };
    part = 0;
    hand = isLeft;
    box.style.setProperty('--c', sport.color);
    $('lessonIcon').innerHTML = iconOf(sport); // our own drawing
    box.hidden = false;
    fill();
    refresh();
  }
  function fill() {
    const lesson = LESSONS[what.kinds[part]];
    const short = Boolean(brief?.short); // seen before: only a look, a tip and the button
    setText($('lessonTitle'), sportById(what.sport).name);
    setText($('lessonFace'), faceWords(lesson));
    setText($('lessonPress'), pressWords(what.kinds[part]));
    setText($('lessonTip'), brief?.tip ? `Tip: ${String(brief.tip).slice(0, 90)}` : '');
    $('lessonTip').hidden = !short;
    $('lessonSteps').hidden = short;
    setText($('lessonPart'), what.kinds.length > 1 ? `${lesson.title} · ${part + 1} of ${what.kinds.length}` : '');
    setText($('lessonHand'), hand === 'left' ? 'Lefty' : 'Righty');
    $('lessonHand').setAttribute('aria-label', `${hand === 'left' ? 'Left' : 'Right'}-handed. Tap to change`);
    $('lessonSteps').replaceChildren(...lesson.steps.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
    $('lessonDots').replaceChildren(...lesson.steps.map(() => document.createElement('i')));
    $('lessonDots').hidden = short; $('lessonSteps').dataset.all = 'false';
    light(0);
    paint();
    play();
  }

  function paint() {
    const more = part < what.kinds.length - 1 && !brief?.short, waiting = Boolean(brief?.done);
    const names = waiting && Array.isArray(brief.list) ? brief.list.filter((p) => !p.done).map((p) => String(p.name).slice(0, 14)) : [];
    $('lessonWait').hidden = !names.length;
    setText($('lessonWait'), names.length ? `Waiting for ${names.join(' and ')}${Number.isFinite(brief.left) ? ` · ${clockText(brief.left)}` : ''}` : '');
    $('lessonDone').disabled = waiting && !leading;
    setText($('lessonDone'), more && !waiting ? 'Next' : !brief ? 'Done' : !waiting ? (brief.short ? 'I’m ready' : 'Got it') : leading ? 'Start now' : 'Ready!');
    $('lessonBack').hidden = !brief || !leading; $('lessonIcon').hidden = !$('lessonBack').hidden;
  }

  function close() {
    if (box.hidden) return;
    ticket++;
    stopCoach();
    box.hidden = true;
    what = brief = null;
  }

  $('lessonDone').onclick = () => {
    if (brief?.done) { if (leading) onStart(); return; }
    if (part < what.kinds.length - 1 && !brief?.short) { part++; fill(); return; }
    if (brief) { onReady(brief.n); return; } // the big screen answers with a new state
    close();
    refresh();
  };
  $('lessonHand').onclick = () => { hand = hand === 'left' ? 'right' : 'left'; onHand(hand); fill(); };
  $('lessonBack').onclick = () => onBack();
  addEventListener('resize', () => { try { coach?.resize(); } catch { /* next time */ } });
  // A phone stops drawing while it is locked; nothing to do, the loop goes on by itself.

  return {
    get open() { return !box.hidden; },
    /** The get-ready screen of this game is up, also after Ready. */
    get waitingFor() { return brief?.n ?? null; },
    close,
    /** They try it now (try-sheet.js, on top): the moving player here is done, a phone has room for few of them. */
    rest() { if (box.hidden) return; ticket++; stopCoach(); $('lessonStage').innerHTML = iconOf(sportById(what.sport)); },
    /** Asked for by the player: closes with Done. */
    review(next, isLeft) { if (!brief) show(next, isLeft); },
    /** From the big screen: the lesson everybody has to see before the game, or nothing. */
    follow(next, { leading: leads, hand: side }) {
      leading = Boolean(leads);
      if (!next) { if (brief) { close(); refresh(); } return; }
      const isNew = brief?.n !== next.n;
      brief = next;
      if (isNew) show(next, side); else paint();
    },
  };
}
