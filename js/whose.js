// Friends at other computers have a screen of their own: every screen only says what the people in front of it have to do.

/**
 * What one screen says. hud.to: the seat (or seats) the words are for; nothing there means everybody.
 * hud.away: what the other screens say meanwhile. at: the seats at this screen, or null for everybody.
 */
export function wordsHere(hud, at) {
  const for_ = hud.to === undefined || hud.to === null ? null : [hud.to].flat(), ours = !at || !for_ || for_.some((i) => at.has(i));
  return ours ? { prompt: hud.prompt ?? '', call: hud.call ?? null } : { prompt: hud.away ?? '', call: null };
}

/** People (in the order they matter right now) that sit at this screen. seatOf: the seat number of a person. */
export const ofHere = (people, at, seatOf) => people.filter((p) => p && (!at || at.has(seatOf(p))));
