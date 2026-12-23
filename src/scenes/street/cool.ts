/** The narrator's cool light over the square (shout). While the sheets fly and the hands are empty it hangs in front of the white sheet and falls on it, on the stones and on every face, but on none of the seven backs; then the sheet shines alone. */
import { type Frame } from '../../contracts';
import { smooth } from '../../math';
import type { Cool } from '../cool';
import { ASIDE, COMES, sheetAt } from './front';

export function streetCool(f: Frame): Cool | null {
  if (f.beat !== 5 || f.done < 0.7 || f.done > COMES.from + 0.3) return null; const [x, y, z] = sheetAt(f).at;
  return { at: [x, y, Math.min(z + 3, 84.4)], size: 5.5, on: smooth(0.7, 3.2, f.done) * (1 - 0.82 * smooth(ASIDE, ASIDE + 0.7, f.done)) * (1 - smooth(0, 0.3, f.done - COMES.from)) };
}
