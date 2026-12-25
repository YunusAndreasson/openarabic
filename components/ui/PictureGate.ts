import { createContext } from 'react';

/**
 * Whether pictures below this point may load yet. A rail closes it on the cards
 * no one can see; everywhere else pictures load as they mount.
 */
export const PictureGate = createContext(true);
