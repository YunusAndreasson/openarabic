/** A lead text and the pair under it, by article id. */
type Opening = readonly [lead: number, left: number, right: number];

/**
 * The photographs Explore opens on, one set a day.
 *
 * Chosen by hand, so the three read as one picture: their scale, their light and
 * the way their figures face belong together. The lead holds up at the full width
 * of the screen, the pair at half of it. Beside the lead stand the leads of other
 * sets, to swipe to. A text the learner has started is not chosen again, and another from
 * the same place in the sets moves up (`useExploreRails`).
 *
 * The strongest set comes first. It is the one a learner meets on their first day.
 */
export const EVERYONE_OPENINGS: readonly Opening[] = [
  [512, 297, 456],
  [405, 447, 324],
  [329, 330, 531],
  [551, 277, 320],
  [516, 542, 534],
  [523, 385, 461],
  [439, 292, 535],
  [391, 390, 411],
  [276, 331, 552],
  [325, 334, 460],
  [465, 453, 457],
  [343, 372, 519],
  [575, 518, 458],
  [506, 312, 309],
  [559, 409, 404],
  [449, 452, 463],
];

/**
 * The same for someone just starting: the easiest texts, seven minutes at most.
 * Text 427 is missing on purpose. It opens by itself on the first launch.
 */
export const BEGINNER_OPENINGS: readonly Opening[] = [
  [426, 360, 345],
  [420, 289, 298],
  [421, 417, 418],
  [369, 341, 363],
  [283, 431, 435],
  [488, 318, 359],
  [415, 374, 378],
  [358, 300, 342],
];
