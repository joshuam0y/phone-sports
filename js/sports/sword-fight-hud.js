// What lies over the picture in a fight: names, health, power bars, hits in a row, the round, how to block, and who is next.
// Everything is read from the frame, so a friend's computer shows the same. The clock between the bars is the shared one (js/clock.js).
import { FIGHTERS, LADDER, SPAN } from './sword-fight-core.js';

const CSS = `.fight-ui{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:var(--display);font-weight:800;color:#fff;--edge:#1c1530;--v:min(1vh,.62vw)}
.fight-ui[data-off]{display:none} .fight-ui .t{paint-order:stroke fill;-webkit-text-stroke:calc(var(--v)*1.1) var(--edge);line-height:1.05;white-space:nowrap}
.fight-ui .side{position:absolute;top:calc(var(--v)*2.4);left:calc(var(--v)*3);width:calc(50% - var(--v)*15)} .fight-ui .side.r{left:auto;right:calc(var(--v)*3)}
.fight-ui .head{display:flex;align-items:center;gap:calc(var(--v)*1.6);margin-bottom:calc(var(--v)*.6)} .fight-ui .r .head,.fight-ui .r .low{flex-direction:row-reverse}
.fight-ui .name{font-size:calc(var(--v)*6);color:color-mix(in srgb,var(--c) 72%,#fff);overflow:hidden;text-overflow:clip;padding:0 .12em}
.fight-ui .pip{flex:none;width:calc(var(--v)*3);height:calc(var(--v)*3);border-radius:50%;box-sizing:border-box;border:calc(var(--v)*.5) solid var(--edge);background:#fff6} .fight-ui .pip.on{background:#ffd23f}
.fight-ui .bar{position:relative;height:calc(var(--v)*4.4);border-radius:calc(var(--v)*1.4);background:#3a2f4d;border:calc(var(--v)*.6) solid var(--edge);overflow:hidden} .fight-ui .bar i{position:absolute;inset:0;transform-origin:0 50%} .fight-ui .r i{transform-origin:100% 50%}
.fight-ui .lag{background:#fff} .fight-ui .hp{background:linear-gradient(#ffffff55,#fff0 45%),#4fd15a} .fight-ui .hp[data-s=mid]{background:linear-gradient(#ffffff55,#fff0 45%),#ffc22e} .fight-ui .hp[data-s=low]{background:linear-gradient(#ffffff55,#fff0 45%),#ff4d3d;animation:fight-low .6s infinite alternate} @keyframes fight-low{to{filter:brightness(1.4)}}
.fight-ui .low{display:flex;align-items:center;gap:calc(var(--v)*1.4);margin-top:calc(var(--v)*.6)} .fight-ui .power{position:relative;flex:none;width:52%;height:calc(var(--v)*2.2);border-radius:99px;background:#3a2f4d;border:calc(var(--v)*.45) solid var(--edge);overflow:hidden} .fight-ui .power i{position:absolute;inset:0;transform-origin:0 50%;background:#5fc8ff}
.fight-ui .full .power i{background:#ffd23f;animation:fight-low .3s infinite alternate} .fight-ui .say{font-size:calc(var(--v)*4.4);color:#ffd23f}
.fight-ui .row{font-size:calc(var(--v)*6.4);color:#ffd23f;margin-top:calc(var(--v)*1.4);transform-origin:0 50%} .fight-ui .r .row{text-align:right;transform-origin:100% 50%} .fight-ui .pop{animation:fight-pop .3s} @keyframes fight-pop{0%{transform:scale(1.7)}}
.fight-ui .middle{position:absolute;left:0;right:0;top:18%;display:grid;justify-items:center;gap:calc(var(--v)*1.2);text-align:center} .fight-ui .middle.down{top:auto;bottom:13%} .fight-ui .big{font-size:calc(var(--v)*13)} .fight-ui .big.go{animation:fight-big .35s} @keyframes fight-big{0%{transform:scale(2.1);opacity:0}} .fight-ui .big b{color:color-mix(in srgb,var(--b,#fff) 72%,#fff)} .fight-ui .big b~b{color:color-mix(in srgb,var(--b2,#fff) 72%,#fff)} .fight-ui .big.vs{font-size:calc(var(--v)*9.5)} .fight-ui .big small{font-size:.5em;margin:0 .5em}
.fight-ui .sub{font-size:calc(var(--v)*4.6);padding:.25em .8em;border-radius:.6em;color:#1c1530;background:#fffdf3ee;white-space:normal;max-width:84vw} .fight-ui .sub:empty{display:none}
.fight-ui .cue{position:absolute;left:50%;bottom:calc(var(--v)*3);transform:translateX(-50%);display:flex;align-items:center;gap:calc(var(--v)*3);padding:calc(var(--v)*1.6) calc(var(--v)*4) calc(var(--v)*2.6);border-radius:calc(var(--v)*3);color:#1c1530;background:#fffdf3f2;font-size:calc(var(--v)*6);line-height:1.05;white-space:nowrap;overflow:hidden;box-shadow:0 0 0 calc(var(--v)*.8) #1fa7d6} .fight-ui .cue[data-super]{box-shadow:0 0 0 calc(var(--v)*.8) #ff5a36} .fight-ui .cue svg{width:calc(var(--v)*15);height:calc(var(--v)*15);flex:none} .fight-ui .cue i{position:absolute;left:0;right:0;bottom:0;height:calc(var(--v)*1.1);background:#1fa7d6;transform-origin:0 50%} .fight-ui .cue[data-super] i{background:#ff5a36}
.fight-ui .next{position:absolute;left:calc(var(--v)*3);bottom:calc(var(--v)*3);padding:.35em .8em;border-radius:.6em;font-size:calc(var(--v)*3.6);color:#1c1530;background:#fffdf3e6} .fight-ui [hidden]{display:none!important}
body:has(.fight-ui) #arcadeHud :is(.ac-title,.ac-scores){display:none}`;
// A sword that points to the right, turned to where the blade has to be. The same for the one who looks at the screen.
const SWORD = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#d9f3fc"/><g><path d="M-14 -7H34L44 0L34 7H-14Z" fill="#fff" stroke="#1c1530" stroke-width="4" stroke-linejoin="round"/><path d="M-19 -16h7v32h-7z" fill="#ffd23f" stroke="#1c1530" stroke-width="4" stroke-linejoin="round"/><path d="M-42 -5h22v10h-22z" fill="#ff6f59" stroke="#1c1530" stroke-width="4" stroke-linejoin="round"/></g></svg>';
export const RIVAL_COLORS = ['#ff8a3c', '#ffcf3f', '#8d9bb0', '#23b58a', '#ff6fa5'];

/** How to hold the sword against a cut: [angle of the blade as the player sees it, words]. */
export function answer(cut) {
  let a = Math.PI / 2 - cut; a -= Math.PI * Math.round(a / Math.PI); // a line: -90 to 90 degrees
  return [a, Math.abs(a) < 0.4 ? 'Hold it flat' : Math.abs(a) > 1.17 ? 'Hold it upright' : 'Hold it slanted'];
}
/** The computer that is about to strike, and how to stop it. Null when nothing comes. */
export function coming(f) {
  const foe = f.men.find((m) => m[1] < 0 && m[7] === 7), me = f.men.find((m) => m[1] >= 0);
  if (!foe || !me || f.ph !== 'fight') return null;
  const [turn, words] = answer(foe[9]), left = 1 - foe[8]; return f.bars[foe[0]]?.[3] ? { turn: Math.sin(foe[8] * 22), words: 'Super hit coming! Hit first!', left, big: true } : { turn, words: `Block! ${words}`, left, big: false }; // a super hit cannot be blocked
}

export function createFightHud(canvas, players) {
  const ui = document.createElement('div'), css = document.createElement('style'); ui.className = 'fight-ui'; css.textContent = CSS; ui.append(css); canvas.after(ui);
  const el = (cls, parent = ui, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
  const said = new WeakMap(), text = (e, words) => { if (said.get(e) !== words) { said.set(e, words); e.textContent = words; return true; } return false; }, hide = (e, off) => { if (e.hidden !== off) e.hidden = off; };
  const again = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };
  const sides = ['l', 'r'].map((side) => {
    const root = el(`side ${side}`), head = el('head', root), name = el('name t', head), pips = [el('pip', head), el('pip', head)], bar = el('bar', root), lag = el('lag', bar, 'i'), hp = el('hp', bar, 'i'), low = el('low', root), power = el('i', el('power', low), 'i'), say = el('say t', low), row = el('row t', root);
    return { root, name, pips, lag, hp, power, say, row, white: 1, combo: 0, shown: 0, who: '' };
  });
  const middle = el('middle'), big = el('big t', middle), sub = el('sub', middle), cue = el('cue'), next = el('next'); cue.innerHTML = SWORD; const blade = cue.querySelector('g'), how = el('', cue, 'span'), time = el('', cue, 'i');
  let bigKey = '';
  const nameOf = (m) => (m[1] >= 0 ? players[m[1]]?.name : FIGHTERS[m[12] - LADDER]?.name) ?? 'Computer', colorOf = (m) => (m[1] >= 0 ? players[m[1]]?.color : RIVAL_COLORS[m[12] - LADDER]) ?? '#fff';
  function shout(words, small = '', { color = '', b = null } = {}) { // the one big line in the middle
    const key = [words, b?.join()].join('|'); text(sub, small); if (key === bigKey) return; bigKey = key;
    big.replaceChildren(); big.classList.toggle('vs', Boolean(b)); big.style.setProperty('--b', color || b?.[1] || '#fff'); big.style.setProperty('--b2', b?.[3] ?? '#fff');
    const bold = (w) => { const e = document.createElement('b'); e.textContent = w; return e; }; if (b) { const s = document.createElement('small'); s.textContent = 'against'; big.append(bold(b[0]), s, bold(b[2])); } else if (words) big.append(bold(words));
    if (words || b) again(big, 'go');
  }
  const low = (on) => middle.classList.toggle('down', on); // under a face that fills the picture
  function middleOf(f) {
    const [a, b] = f.men, w = f.men[f.winner], final = f.bars[0][2] === 1 && f.bars[1][2] === 1, round = f.need < 2 ? 'Ready?' : final ? 'Final round' : `Round ${f.wave}`, alone = players.length === 1;
    low((f.ph === 'intro' && f.t < 2.3) || (f.ph === 'between' && f.t >= (f.how === 1 ? 3 : 1.4)));
    if (f.ph === 'intro') return f.t < 2.3 ? shout('', alone ? FIGHTERS[b[12] - LADDER]?.tip : f.final && players.length > 2 ? 'The final!' : f.need > 1 ? 'Best of three rounds' : 'One round', { b: [nameOf(a), colorOf(a), nameOf(b), colorOf(b)] }) : shout(round);
    if (f.ph === 'ready') return shout(round);
    if (f.ph === 'fight') return f.t < 0.9 ? shout('Fight!', '', { color: '#ffd23f' }) : f.extra && f.left > SPAN.EXTRA - 1.8 ? shout('It’s a tie!', 'Ten more seconds') : shout('');
    if (f.ph === 'between' && w) {
      const won = f.bars[f.winner][2] >= f.need;
      if (f.how === 2 && f.t < 1.4) return shout('Time!', `${nameOf(w)} has more health left`);
      if (f.how === 1 && f.t < 3) return shout('');
      return shout(won ? `${nameOf(w)} wins!` : `Round to ${nameOf(w)}`, alone && won ? (w[1] < 0 ? (f.tries ? 'One more try!' : '') : f.heat + 1 < FIGHTERS.length ? `Next: ${FIGHTERS[f.heat + 1].name}` : '') : '', { color: colorOf(w) });
    }
    return shout('');
  }
  return {
    render(f, dt) {
      ui.toggleAttribute('data-off', f.ph === 'over'); if (f.ph === 'over' || f.men.length < 2 || f.bars.length < 2) return;
      sides.forEach((s, i) => {
        const m = f.men[i], [fill, combo, wins, , tired] = f.bars[i], hp = m[6], who = m[1] + '/' + m[12];
        if (s.who !== who) { s.who = who; text(s.name, nameOf(m)); s.root.style.setProperty('--c', colorOf(m)); s.white = hp; }
        s.white = hp > s.white ? hp : Math.max(hp, s.white - dt * (m[7] === 3 ? 0.05 : 0.5)); s.hp.style.transform = `scaleX(${hp})`; s.lag.style.transform = `scaleX(${s.white.toFixed(3)})`; const state = hp > 0.5 ? 'ok' : hp > 0.25 ? 'mid' : 'low'; if (s.hp.dataset.s !== state) s.hp.dataset.s = state;
        s.power.style.transform = `scaleX(${fill})`; s.root.classList.toggle('full', fill >= 1); text(s.say, f.ph !== 'fight' ? '' : fill >= 1 ? (m[1] >= 0 ? 'Swing big!' : '') : tired && m[1] >= 0 ? 'Out of breath' : '');
        s.pips.forEach((p, k) => { hide(p, f.need < 2); p.classList.toggle('on', wins > k); });
        if (combo !== s.combo) { if (combo > 1) { text(s.row, `${combo} hits!`); again(s.row, 'pop'); s.shown = 1.1; } s.combo = combo; } s.shown -= dt; hide(s.row, s.shown <= 0);
      });
      middleOf(f);
      const c = coming(f); hide(cue, !c); if (c) { blade.setAttribute('transform', `rotate(${Math.round(-c.turn * 180 / Math.PI)})`); text(how, c.words); time.style.transform = `scaleX(${c.left.toFixed(3)})`; cue.toggleAttribute('data-super', c.big); }
      const [x, y] = f.line, name = (i) => players[i]?.name ?? ''; hide(next, x === undefined || Boolean(c)); if (x !== undefined) text(next, `Next: ${name(x)} against ${y === undefined ? 'the winner' : name(y)}`);
    },
    dispose() { ui.remove(); },
  };
}
