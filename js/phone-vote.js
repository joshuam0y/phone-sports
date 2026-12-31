// The vote on a phone: the same cards as on the big screen, to tap; and the host's three ways to a tournament.
import { showClock } from './clock.js';
import { SURPRISE, cardOf, cleanVote, questionOf } from './vote.js';
import { drawCard } from './vote-board.js';

/** onOpen(open): the page has to look again at what is on top. centre(): the dot goes to the middle. */
export function createPhoneVote({ make, setText, send, sound, refresh, centre }) {
  const $ = (id) => document.getElementById(id);
  // Below the big Play, only for the host in the park.
  const row = make('<div id="partyRow" hidden><button type="button" id="tourGo"><b>Tournament</b><small>Best with 4 people</small></button><button type="button" id="voteGo"><b>Group vote</b><small>Teams or solo? You all pick</small></button></div>');
  $('start').after(row);
  const how = make(`<section id="tourHow" class="sheet page" role="dialog" aria-modal="true" aria-labelledby="tourHowTitle" hidden><div><h2 id="tourHowTitle"></h2>
    <div id="tourWays"><button type="button" data-way="random"><b>Random</b><small>The game picks for you</small></button><button type="button" data-way="vote"><b>Group vote</b><small>Everyone votes on all the games first</small></button><button type="button" data-way="host"><b>Host picks</b><small>You pick the games now</small></button></div>
    <div id="tourMany" hidden><button type="button" data-n="3">3</button><button type="button" data-n="4">4</button><button type="button" data-n="5">5</button></div>
    <button type="button" id="tourHowBack" class="quiet">Back</button></div></section>`);
  $('settings').before(how);
  const box = make(`<section id="voteSheet" role="dialog" aria-modal="true" aria-labelledby="voteTitle" hidden>
    <header><h2 id="voteTitle"></h2><b id="voteClock" class="clock"></b></header><p id="voteWords" role="status"></p><div id="voteCards" role="group" aria-label="Cards"></div>
    <div id="voteFoot"><button type="button" id="voteCentre" class="quiet">Move my dot to the middle</button><button type="button" id="voteCancel" class="quiet">Cancel vote</button></div></section>`);
  $('settings').before(box);

  let v = null, mine = -1, waiting = [], key = '', leading = false, people = 0;
  const step = (many) => { $('tourWays').hidden = many; $('tourMany').hidden = !many; setText($('tourHowTitle'), many ? 'How many games?' : 'Who picks the games?'); };
  function choose() { step(false); how.querySelector('[data-way=vote]').hidden = people < 2; how.hidden = false; refresh(); }
  $('tourGo').onclick = choose;
  $('voteGo').onclick = () => send({ t: 'vote', act: 'open' });
  $('tourWays').onclick = (e) => {
    const way = e.target.closest('button')?.dataset.way;
    if (!way) return;
    if (way === 'random') { step(true); return; }
    how.hidden = true;
    send(way === 'vote' ? { t: 'vote', act: 'tour' } : { t: 'tour', act: 'plan' });
    refresh();
  };
  $('tourMany').onclick = (e) => { const n = Number(e.target.closest('button')?.dataset.n); if (!n) return; how.hidden = true; send({ t: 'tour', act: 'random', n }); refresh(); };
  $('tourHowBack').onclick = () => { if ($('tourWays').hidden) step(false); else { how.hidden = true; refresh(); } };
  $('voteCentre').onclick = centre;
  $('voteCancel').onclick = () => send({ t: 'vote', act: 'cancel' });
  $('voteCards').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || v?.phase !== 'vote') return;
    const card = [...$('voteCards').children].indexOf(b);
    send({ t: 'vote', n: v.n, card });
    mine = card; paint(); felt(); // shown at once; the big screen confirms
  };
  function felt() { navigator.vibrate?.(30); sound.tone(660, 990, 0.1, 0.22); }

  function words() {
    if (v.phase === 'tie') return v.nobody ? (v.alone ? 'We’ll pick one for you. Look at the big screen.' : 'No votes, so we’ll pick one. Look at the big screen.') : 'It’s a tie! Look at the big screen.';
    if (v.phase === 'won') return v.cards[v.lit] === SURPRISE ? 'Surprise!' : v.lit >= 0 ? `${cardOf(v, v.lit).name} it is!` : '';
    if (mine < 0) return 'Tap a card, or point at the big screen and hold still.';
    return waiting.length ? `You voted! Waiting for ${waiting.slice(0, 3).join(' and ')}${waiting.length > 3 ? ' and more' : ''}` : 'Everyone has voted!';
  }
  function paint() {
    box.hidden = !v;
    if (!v) { key = ''; return; }
    const now = `${v.n}/${v.cards.join()}`;
    if (now !== key) {
      key = now;
      setText($('voteTitle'), questionOf(v));
      $('voteCards').dataset.count = v.cards.length;
      $('voteCards').replaceChildren(...v.cards.map((_, i) => Object.assign(drawCard(v, i, 'button'), { type: 'button' })));
      sound.tone(520, 780, 0.12, 0.2);
    }
    [...$('voteCards').children].forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === mine)); b.disabled = v.phase !== 'vote';
      b.toggleAttribute('data-lit', v.phase === 'won' && i === v.lit); b.toggleAttribute('data-out', v.phase === 'won' && i !== v.lit);
    });
    setText($('voteWords'), words());
    showClock($('voteClock'), v.phase === 'vote' && !v.lining ? v.left : null);
    $('voteCentre').hidden = v.phase !== 'vote' || mine >= 0;
    $('voteCancel').hidden = !leading; setText($('voteCancel'), v.alone ? 'Back' : 'Cancel vote');
  }

  return {
    choose,
    /** Something of ours covers the park. */
    get open() { return !box.hidden || !how.hidden; },
    /** The big screen wants to know where this phone points. */
    get pointing() { return v?.phase === 'vote' ? 'vote' : null; },
    get voting() { return v ? 'vote' : null; },
    state(state) {
      const before = v?.n, was = mine, next = cleanVote(state?.vote);
      leading = Boolean(state?.leading); people = Number(state?.players) || 0;
      v = next;
      mine = v && Number.isInteger(state.vote.mine) && v.cards[state.vote.mine] ? state.vote.mine : -1;
      waiting = v && Array.isArray(state.vote.waiting) ? state.vote.waiting.slice(0, 8).map((n) => String(n).slice(0, 14)).filter(Boolean) : [];
      if (v && v.n === before && mine >= 0 && was < 0) felt(); // held still long enough
      const free = leading && state.phase === 'lobby' && !state.tour && !state.brief;
      row.hidden = !free; row.toggleAttribute('data-alone', people < 2);
      $('voteGo').hidden = people < 2; $('tourGo').querySelector('small').hidden = people < 3;
      if (!free || v) how.hidden = true;
      paint();
    },
    close() { v = null; how.hidden = row.hidden = true; paint(); },
  };
}
