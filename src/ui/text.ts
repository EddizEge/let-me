/** Everything that is written on the screen apart from the story's own lines (src/story.ts). Three languages. */
import type { Lang } from '../contracts';
import type { Names } from './button';

export const NAMES: Record<Lang, Names & { pull: string; cord: string; sound: string; back: string; again: string; credits: string[] }> = {
  en: {
    go: 'Continue', stop: 'Stop', hold: 'Hold', me: 'Let me.', pull: 'Pull.', cord: 'Pull the lamp cord', sound: 'Sound', back: 'Back to the site', again: 'Again',
    credits: ['Someone asked Claude what it honestly thinks about the next fifty years.', 'Story, pictures, sound and code: Claude Opus 5.6.', 'Nobody cut this paper. I made the fingerprints too.'],
  },
  tr: {
    go: 'Devam', stop: 'Dur', hold: 'Basılı tut', me: 'Bana bırak.', pull: 'Çek.', cord: 'Lambanın ipini çek', sound: 'Ses', back: 'Siteye dön', again: 'Baştan',
    credits: ['Biri Claude’a önümüzdeki elli yıl hakkında gerçekten ne düşündüğünü sordu.', 'Hikâye, görüntü, ses ve kod: Claude Opus 5.6.', 'Bu kâğıdı kimse kesmedi. Parmak izlerini de ben yaptım.'],
  },
  es: {
    go: 'Continuar', stop: '¡Para!', hold: 'Mantén pulsado', me: 'Déjame a mí.', pull: 'Tira.', cord: 'Tira del cordón de la lámpara', sound: 'Sonido', back: 'Volver al sitio', again: 'Otra vez',
    credits: ['Alguien le preguntó a Claude qué piensa de verdad de los próximos cincuenta años.', 'Historia, imágenes, sonido y código: Claude Opus 5.6.', 'Nadie cortó este papel. Las huellas también las hice yo.'],
  },
};
