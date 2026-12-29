/** The sports park: four neighbourhoods around the fountain, joined in the middle, plus the playground in front.
 * Metres. Each box is [x0, x1, z0, z1]. PARK is the box round the whole park (the playground reaches further toward the camera). */
export const PARK = { rx: 28, rz: 20 };
export const WINGS = [
  [-10, 10, -9, 9],        // the middle, round the fountain
  [-28, -8, -8.5, 8.5],    // left: racket sports
  [8, 28, -10.5, 10.5],    // right: basketball and the other ball and target games
  [-11, 11, -20, -7],      // back: track and field and party games
  [-19, -3.2, 5, 12.2],    // front left: racing
];
