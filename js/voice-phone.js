// Voice chat on the phone: a "Voice chat" switch in the Menu, and a big Hold to talk button.
// The microphone is only asked for when the player first turns voice chat on.
// The voice travels on its own PeerJS media call, separate from the game connection,
// so if voice fails the game keeps working.
import { createVoice, micAllowed, micRefused, turnOff, pressTalk, releaseTalk } from './voice.js';

const $ = (id) => document.getElementById(id);

export function startPhoneVoice({ getSession, send }) {
  let state = createVoice();
  let stream = null;   // microphone, kept while voice chat is on
  let call = null;     // media call to the big screen
  let callPeer = null; // the Peer the call was made on
  let retry = null;
  let tries = 0;
  let asking = false;

  // Build the controls here so the pages themselves barely change.
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.dataset.does = 'voiceChat';
  tile.dataset.always = '';
  tile.innerHTML = '<b data-icon="mic"></b><span>Voice chat: Off</span>';
  $('menuTiles')?.append(tile);

  const note = document.createElement('p');
  note.id = 'voiceNote';
  note.setAttribute('role', 'status');
  note.hidden = true;
  $('menuTiles')?.after(note);

  // The Menu button only shows while walking in the park, so the same switch is also in Settings,
  // which can be opened during any game.
  const setting = document.createElement('button');
  setting.type = 'button';
  setting.id = 'settingsVoice';
  setting.className = 'quiet';
  document.querySelector('#settings .set[data-tab="you"]')?.append(setting);
  const settingNote = note.cloneNode();
  settingNote.id = 'settingsVoiceNote';
  setting.after(settingNote);
  setting.onclick = () => tile.onclick();

  const talk = document.createElement('button');
  talk.type = 'button';
  talk.id = 'talk';
  talk.hidden = true;
  talk.textContent = 'Hold to talk';
  document.documentElement.append(talk); // a strip of its own under the page, see #talk in phone.css: it never lies on a button

  // The same switch at the top of the screen, for everybody. What went wrong is said right under it.
  const top = $('openVoice'), said = Object.assign(document.createElement('p'), { id: 'voiceSaid', hidden: true }); let saidTimer;
  said.setAttribute('role', 'status'); document.body.append(said);
  if (top) top.onclick = () => tile.onclick();

  const tracks = () => stream?.getAudioTracks() ?? [];
  const setMicLive = (live) => { for (const t of tracks()) t.enabled = live; };

  function paint() {
    tile.querySelector('span').textContent = state.on ? 'Voice chat: On' : 'Voice chat: Off';
    tile.setAttribute('aria-pressed', String(state.on));
    tile.classList.toggle('on', state.on);
    setting.textContent = state.on ? 'Voice chat: On' : 'Voice chat: Off';
    setting.setAttribute('aria-pressed', String(state.on));
    setting.classList.toggle('on', state.on);
    for (const n of [note, settingNote]) {
      n.hidden = !state.problem && !asking;
      n.textContent = asking ? 'Allow the microphone if your phone asks.' : state.problem;
    }
    top?.setAttribute('aria-pressed', String(state.on));
    if (top) top.lastElementChild.textContent = state.on ? 'On' : 'Talk';
    said.hidden = !state.problem && !asking; said.textContent = asking ? 'Allow the microphone if your phone asks.' : state.problem;
    clearTimeout(saidTimer); if (state.problem) saidTimer = setTimeout(() => { said.hidden = true; }, 7000);
    document.body.toggleAttribute('data-voice', state.on);
    if (talk.hidden === state.on) { talk.hidden = !state.on; dispatchEvent(new Event('pocket-fit')); }
    talk.classList.toggle('talking', state.talking);
    talk.textContent = state.talking ? 'Talking…' : 'Hold to talk';
  }

  function closeCall() {
    clearTimeout(retry);
    retry = null;
    const old = call;
    call = null;
    callPeer = null;
    try { old?.close(); } catch { /* already closed */ }
  }

  function openCall() {
    clearTimeout(retry);
    retry = null;
    if (!state.on || !stream) return;
    const session = getSession();
    const peer = session?.peer;
    if (!peer || peer.destroyed || !peer.open || !session.hostId) { retry = setTimeout(openCall, 1500); return; }
    if (call && callPeer === peer && call.open) return;
    closeCall();
    try {
      setMicLive(state.talking);
      const made = peer.call(session.hostId, stream, { metadata: { role: 'voice', id: session.playerId, at: new URLSearchParams(location.search).get('at') ?? '' } });
      if (!made) throw new Error('no call');
      call = made;
      callPeer = peer;
      const lost = () => {
        if (call !== made) return;
        call = null;
        if (state.on && tries++ < 20) retry = setTimeout(openCall, 2000);
      };
      made.on('close', lost);
      made.on('error', lost);
      made.on('stream', () => { tries = 0; });
      // Tell the big screen whether we are talking right now.
      made.on('open', () => { tries = 0; send({ t: 'voice', on: state.talking }); });
    } catch {
      if (tries++ < 20) retry = setTimeout(openCall, 3000);
    }
  }

  async function enable() {
    if (asking) return;
    asking = true;
    paint();
    try {
      if (!navigator.mediaDevices?.getUserMedia) { state = micRefused(state, 'missing'); return; }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      state = micAllowed(state);
      setMicLive(false);
      tries = 0;
      openCall();
    } catch (err) {
      stream = null;
      state = micRefused(state, err?.name === 'NotFoundError' ? 'missing' : 'denied');
    } finally {
      asking = false;
      paint();
    }
  }

  function disable() {
    stopTalking();
    state = turnOff(state);
    closeCall();
    for (const t of tracks()) t.stop();
    stream = null;
    paint();
  }

  function startTalking() {
    const next = pressTalk(state);
    if (next === state) return;
    state = next;
    setMicLive(true);
    send({ t: 'voice', on: true });
    paint();
  }
  function stopTalking() {
    const next = releaseTalk(state);
    if (next === state) return;
    state = next;
    setMicLive(false);
    send({ t: 'voice', on: false });
    paint();
  }

  tile.onclick = () => { if (state.on) disable(); else enable(); };

  let held = null;
  talk.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    held = e.pointerId;
    try { talk.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    startTalking();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    talk.addEventListener(type, (e) => { if (held === null || e.pointerId === held) { held = null; stopTalking(); } });
  }
  talk.addEventListener('contextmenu', (e) => e.preventDefault());
  // Keyboard or switch access: hold Space or Enter.
  talk.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); startTalking(); } });
  talk.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stopTalking(); });
  addEventListener('blur', stopTalking);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') stopTalking(); });

  paint();
  return {
    /** The game connection came up (or came back). */
    linked() { if (state.on) { tries = 0; openCall(); } },
    /** The game connection went away. */
    unlinked() { stopTalking(); closeCall(); },
    isOn: () => state.on,
  };
}
