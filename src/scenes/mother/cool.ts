/** Where the narrator's cool light rests in your mother's room: it comes in at the window, finds the shadow and stays on it until it is gone. */
import type { Frame } from '../../contracts';
import { at } from '../../story';
import type { Cool } from '../cool';
import { motherLight } from './mother';

export const motherCool = (f: Frame): Cool | null => (f.beat === at('mother') ? motherLight(f) : null);
