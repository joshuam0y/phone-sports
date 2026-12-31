// The two fonts of the game (css/fonts.css) for words that are painted on signs, shirts and boards in the 3D scenes.
export const FONT = '"Pocket","Arial Rounded MT Bold",system-ui,sans-serif';
export const DIGITS = '"Pocket Digits","DIN Condensed","Arial Narrow",sans-serif';

// A sign is painted once, so whoever needs the font waits for it here; a slow connection never holds the game up for long.
if (typeof document !== 'undefined' && document.fonts?.load) {
  await Promise.race([Promise.all(['800 40px "Pocket"', '900 40px "Pocket"', '700 40px "Pocket Digits"'].map((f) => document.fonts.load(f))), new Promise((done) => { setTimeout(done, 2500); })]).catch(() => {});
}
