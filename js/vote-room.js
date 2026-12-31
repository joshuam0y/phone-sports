// A group vote on the big screen: who may vote, the messages of the phones, and what happens with the answer. The rules are in vote.js.
import { createVote, cleanVote, pickGames } from './vote.js';
import { createVoteBoard } from './vote-board.js';
import { modesFor, sportById, usualMode } from './catalog.js';

/**
 * players(): everybody. voters(): those who are here and play. lining(): who is lining up their phone. alias(id): their public name. canOpen(): the park is open and nothing else is going on.
 * onGame(sport, mode), onTour(total), onRound(sport, mode): what the group has decided. onCancel(round). party: for the rounds of a tournament.
 */
export function createVoteRoom({ watching, players, voters, lining = () => [], alias, canOpen, changed, toast, sound, onGame, onTour, onRound, onCancel }) {
  const board = createVoteBoard({ player: (id) => players().find((p, i) => (watching ? p.id : `p${i}`) === id), sound });
  let vote = null, seen = null, asked = 0, empty = 0;

  function open(options) {
    if (watching || vote || !canOpen()) return false;
    vote = createVote({ ...options, first: asked });
    vote.setVoters(voters());
    changed();
    return true;
  }
  function close() { asked = vote?.ballot ?? asked; vote = null; }

  /** One round of a tournament: played so far, and how many there will be. */
  function round(played, total) {
    const here = voters();
    if (here.length > 1) return open({ start: 'game', played, round: played.length + 1, total });
    const [sport] = pickGames(1, { players: 1, played }); // nobody left to vote with
    onRound(sport, usualMode(sport, 1) ?? modesFor(sportById(sport), 1)[0].id);
    return true;
  }

  return {
    round,
    /** The host has picked the sport; how to play it, or on which track, is for everybody to say. False when there is nobody to vote with. */
    ways: (sport, options) => voters().length > 1 && open({ start: 'mode', sport, options: options ?? {} }),
    /** Somebody alone walked to a spot with more than one game: which one? */
    solo: (sport, options) => voters().length === 1 && open({ start: 'mode', sport, options: options ?? {}, alone: true, settled: true }), // which map, or how hard
    which: (sport) => voters().length === 1 && open({ start: 'mode', sport, options: {}, alone: true }),
    get on() { return Boolean(watching ? seen : vote); },
    /** True when the message was about the vote, or must not reach anything else while there is one. */
    input(id, msg, leading) {
      if (msg.t === 'vote') {
        if (!vote) { if (leading && ['open', 'tour'].includes(msg.act) && voters().length > 1) open({ start: msg.act === 'tour' ? 'length' : 'what' }); return true; }
        if (msg.act === 'cancel') { if (leading) { const inTour = vote.frame().total > 0; close(); toast('Vote canceled', 1500); onCancel(inTour); changed(); } } else if (vote.tap(id, msg.n, msg.card)) { sound.event('step'); changed(); }
        return true;
      }
      if (!vote) return false;
      if (msg.t === 'line') { vote.point(id, msg.x, msg.y); return true; }
      return ['start', 'pick', 'tour', 'practice', 'range', 'drill', 'newCode'].includes(msg.t);
    },
    /** Once for every picture of the park. */
    frame(dt) {
      if (watching) return;
      if (vote) {
        const here = voters();
        vote.setVoters(here); vote.setLining(lining());
        if ((empty = here.length ? 0 : empty + dt) > 5) { const inTour = vote.frame().total > 0; close(); onCancel(inTour); changed(); return; } // everybody has gone
        const news = vote.tick(dt), { result } = vote;
        if (result) {
          close();
          if (result.type === 'one') onGame(result.sport, result.mode, result.options);
          else if (result.type === 'tour') { onTour(result.total); round([], result.total); } else onRound(result.sport, result.mode, result.options);
          paint(); // after that, so the park does not flash between two questions
          changed();
          return;
        }
        if (news) changed();
      }
      paint();
    },
    view: () => (watching ? seen : vote?.frame(alias) ?? null),
    /** What one phone shows; null for somebody who sits out. */
    viewFor(id) {
      if (!vote || !voters().includes(id)) return null;
      const { dots, votes, ...rest } = vote.frame(alias), names = vote.waiting().map((w) => players().find((p) => p.id === w)?.name ?? '');
      return { ...rest, mine: vote.voteOf(id), waiting: names };
    },
    apply(raw) { seen = cleanVote(raw); paint(); },
  };
  function paint() { board.paint(watching ? seen : vote?.frame(alias) ?? null); }
}
