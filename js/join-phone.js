// Getting into the room on a phone: one plain sentence at a time, and one button when something is wrong.
// Also the question on the host's phone when somebody waits. joinWords is pure; the rest draws.

/** What the whole screen says until the phone is in. why: the reason of net.js; tries: how often it failed. */
export function joinWords({ room = '', tries = 0, why = '', online = true, asked = false, open = false }) {
  if (asked) return { title: 'We asked the host', text: 'Keep this page open. You come in when the host says yes.', button: 'back', label: 'Go back' };
  if (!online) return { title: 'No internet', text: 'Turn on Wi-Fi or mobile data on this phone.', button: 'retry', label: 'Try again' };
  if (!tries) return { title: 'Connecting…', text: open ? 'An open room' : `Room ${room}`, button: null, label: '' };
  if (why === 'not-found' && open) return { title: 'This room is not open', text: 'Find another one on your big screen.', button: 'back', label: 'Go back' };
  if (why === 'not-found') return { title: `Room ${room} is not open`, text: 'Look at the code on the big screen.', button: 'code', label: 'Type the code again' };
  if (tries < 3) return { title: 'Still connecting…', text: 'This can take a moment. Keep this page open.', button: 'retry', label: 'Try again' };
  return { title: 'Not in yet', text: 'Turn off Wi-Fi on this phone and use mobile data. Then tap the button.', button: 'retry', label: 'Try again' };
}
/** For somebody in the room who does not play yet: [big words, a line]. wait: 'soon' or 'next', from the big screen. */
export const waitWords = (wait) => (wait === 'soon' ? ['You’re in!', 'You start in a moment. Look at the big screen.'] : ['You’re in the next game', 'Watch this one with us.']);

export function createJoinPhone({ send }) {
  const make = (tag, id, text = '', className = '') => Object.assign(document.createElement(tag), { id, textContent: text, className });
  const pill = make('p', 'joined'); pill.setAttribute('role', 'status'); pill.hidden = true;
  const card = make('section', 'hostAsk'), words = make('p', 'hostAskWords'), row = make('div', ''), yes = make('button', 'hostAskYes', '', 'big'), no = make('button', 'hostAskNo', '', 'quiet');
  yes.type = no.type = 'button'; card.hidden = true; card.setAttribute('role', 'alertdialog'); card.setAttribute('aria-labelledby', 'hostAskWords');
  row.append(no, yes); card.append(words, row); document.body.append(pill, card);
  let timer, key = '', done = '', shownAt = 0, ask = null;
  const answer = (msg) => { if (!ask || performance.now() - shownAt < 500) return; done = key; card.hidden = true; send(msg()); }; // a tap that was meant for the game does not count
  yes.onclick = () => answer(() => (ask.kind === 'back' || ask.kind === 'guest' ? { t: 'letIn', kind: ask.kind, n: ask.n } : { t: 'restart' }));
  no.onclick = () => answer(() => ({ t: 'notNow', kind: ask.kind, n: ask.n }));
  return {
    /** Said once, right after it worked. */
    welcome(how) {
      pill.textContent = how === 'back' ? 'You’re back in!' : 'You’re in!'; pill.hidden = false;
      clearTimeout(timer); timer = setTimeout(() => { pill.hidden = true; }, 2200);
    },
    /** state.ask: {kind, words, yes, no, n} or nothing. */
    question(next, playing) {
      ask = playing && next && typeof next.words === 'string' ? next : null;
      const now = ask ? JSON.stringify(ask) : '';
      if (now !== key) { key = now; if (now !== done) { done = ''; shownAt = performance.now(); } }
      card.hidden = !ask || key === done;
      if (!ask) return;
      words.textContent = ask.words.slice(0, 120); yes.textContent = String(ask.yes).slice(0, 20); no.textContent = String(ask.no).slice(0, 20);
    },
  };
}
