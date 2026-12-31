// Treasure Walk: a board game with party games in between. The rules are in party-core.js and party-board.js, see docs/SPORTS.md.
import { createSport as createPartySport } from './party.js';

export const MODES = [{ id: 'board', name: 'Treasure Walk' }];
export const SPORTS = [{ id: 'board', name: 'Treasure Walk', controller: 'run', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
export function createSport({ rounds, level, ...rest }) {
  return createPartySport({ ...rest, rounds, level, id: 'board', mode: 'board' });
}
