/** The sports park: four neighbourhoods around the fountain, joined in the middle, plus the playground in front.
 * Metres. Each box is [x0, x1, z0, z1]. PARK holds the whole park (the playground reaches further toward the camera). */
export const PARK = { rx: 50, rz: 40 };
export const WINGS = [
  [-12, 12, -12, 11],      // the middle, round the fountain
  [-41, -9, -17, 11],      // left: racket sports
  [9, 41, -17, 11],        // right: basketball and the other ball and target games
  [-24, 24, -32, -9],      // back: track and field and party games
  [-41, -9, 3, 11],        // front left: racing
  [-35, -20, -27, -14],    // back left corner
  [20, 35, -27, -14],      // back right corner
];
