/** The story as data. Seconds count from the beginning of the beat. */
import { big, CENTRE, COSTS, HOME, HOUSE, type Beat, type Keep, type Line, type Pose } from './contracts';
import { add, type Vec3 } from './math';

const home = (p: Vec3): Vec3 => add(HOME, p), y = HOME[1];
const line = (at: number, en: string, tr: string, es: string, more: Partial<Line> = {}): Line => ({ at, text: { en, tr, es }, ...more });
/** Number 22: you, your kid and your mother at one table, next to a neighbour who never gets away from his desk. */
const OURS = { eye: [-0.12, 12.32, HOUSE.open + 6] as Vec3, look: [-0.12, 12.32, HOUSE.open] as Vec3, focus: 1.35, lens: 0.22, tall: 1.24, drop: 0, side: 0.31 };
const pose = (eye: Vec3, look: Vec3, more: Partial<Pose> = {}): Pose => ({ eye, look, fov: 35, focus: 1, lens: 0.6, ...more });
/** The first picture and the last: the same camera in the same room. */
const TABLE = { eye: [0, 1.5, 3.3] as Vec3, look: [0, 1.12, 0] as Vec3, more: { focus: 0.95, lens: 0.8, tall: 1.2 } };

/** 2048: the three windows, close; and the city of 2054, from above. */
const WINDOWS = { eye: [0, 120, 430] as Vec3, look: [0, 17, 148] as Vec3 };
/** What stops while the card is held: the words come half a second after the picture. */
const cost = (at: number, en: string, tr: string, es: string): Line => line(at + 0.55, en, tr, es);
const kept = (id: Keep['id'], en: [string, string], tr: [string, string], es: [string, string], ...answer: [string, string, string]): Keep => ({ id, card: { en, tr, es }, reply: line(0.9, ...answer, { stay: 4.3 }) });

/**
 * The AI is the lamp. It asks 'Let me ...?' four times, you press, and every time something good happens. The fifth time you would rather not; it says 'Let me.' alone and presses
 * without you. From then on it never asks again, and the cord is out of reach. All of that was the model. In the end it is 2026 once more: it asks what you want to keep, and gives you the cord.
 * since = before the button is pressed (what is wrong, and the offer), done = after it (the gift).
 */
export const BEATS: Beat[] = [
  {
    id: 'lamp', year: 2026, hand: 1, gesture: 'lamp', move: 0, ready: 0, after: 19, pose: pose(home(TABLE.eye), home(TABLE.look), TABLE.more),
    lines: [
      line(1, 'Hi. I’m the AI. In here, I’m the lamp.', 'Merhaba. Ben yapay zekâyım. Burada bir lambayım.', 'Hola. Soy la IA. Aquí soy la lámpara.', { after: true, stay: 4.2 }),
      line(5.3, 'That’s you.', 'Bu sensin.', 'Ahí estás tú.', { after: true, stay: 2.5 }),
      line(7.9, 'And that’s your kid.', 'Bu da çocuğun.', 'Y ahí está tu peque.', { after: true, stay: 2.9 }),
      line(10.9, 'You asked me about the next fifty years.', 'Bana elli yıl sonrasını sordun.', 'Me preguntaste por los próximos cincuenta años.', { after: true, stay: 4 }),
      line(15,  'I built you a model. Let me show you.', 'Sana bir maket yaptım. Bırak, göstereyim.', 'Te hice una maqueta. Déjame enseñártela.', { after: true, stay: 3.8 }),
    ],
  },
  {
    id: 'work', year: 2027, hand: 0.96, gesture: 'click', move: 2.2, ready: 5.8, after: 8.2, pose: pose(home([0, 1.54, 4.2]), home([0, 1.1, 0]), { ...TABLE.more, focus: 1.05, lens: 0.5 }),
    lines: [
      line(0.8, 'You’re working late again.', 'Yine geç saate kadar çalışıyorsun.', 'Otra vez trabajando hasta tarde.', { stay: 3.3 }),
      line(4.2, 'Let me do the paperwork.', 'Evrak işini bana bırak.', 'Déjame a mí el papeleo.'),
      line(2.2, 'Done. Go play.', 'Bitti. Hadi, oynayın.', 'Listo. A jugar.', { after: true, stay: 4 }),
    ],
  },
  {
    id: 'kid', year: 2029, hand: 0.9, gesture: 'click', move: 2.2, ready: 7, after: 9.4, pose: pose(home([0, 1.5, 4.05]), home([0, 1.14, 0]), { ...TABLE.more, focus: 1.05, lens: 0.5, tall: 1.42 }),
    lines: [
      line(1.6, 'Fractions. Nobody remembers fractions.', 'Kesirler. Kim hatırlar ki?', 'Fracciones. Nadie se acuerda de eso.', { stay: 3.7 }),
      line(5.4, 'Let me explain them.', 'Bırak, ben anlatayım.', 'Déjame explicárselas.'),
      line(2, 'Your kid has a hundred questions a day. I never get tired.', 'Çocuğunun günde yüz sorusu var. Ben hiç yorulmam.', 'Tu peque hace cien preguntas al día. Yo nunca me canso.', { after: true, stay: 5.6 }),
    ],
  },
  {
    id: 'mother', year: 2031, hand: 0.82, gesture: 'click', move: 2.5, ready: 12.4, after: 7.8, pose: pose([0, y + 1.42, HOUSE.front + 3], [0, y + 1.22, HOUSE.front + 0.6], { lens: 0.8, tall: 1.25, rack: { from: 1.7, to: 2.5, focus: 1.04, lens: 0.3, after: true } }),
    lines: [
      line(3.2, 'Your mother feels fine.', 'Annen kendini iyi hissediyor.', 'Tu madre se siente bien.', { stay: 3.2 }),
      line(6.5, 'I see a shadow her doctors missed.', 'Ben bir gölge görüyorum. Doktorlar fark etmemiş.', 'Yo veo una sombra que ningún médico vio.', { stay: 4.4 }),
      line(11, 'Let me take care of it.', 'Gerisini bana bırak.', 'Déjamelo a mí.'),
      line(3, 'She will see your kid grow up.', 'Annen torununu büyürken görecek.', 'Tu madre verá crecer a tu peque.', { after: true, stay: 4.2 }),
    ],
  },
  {
    id: 'three', year: 2035, hand: 0.64, gesture: 'click', move: 2.4, ready: 7, after: 17.4, pose: pose([0, 14, HOUSE.open + 54], [0, 14, HOUSE.open], { lens: 0.45, tall: 1, drop: 0.04, way: [{ ...OURS, from: 3.6, to: 7.2 }, { eye: [-1.7, 12.7, HOUSE.open + 17.5], look: [-1.7, 12.7, HOUSE.open], lens: 0.3, tall: 1.12, from: 5.2, to: 8.8, after: true }, { ...OURS, from: 12.8, to: 17, after: true }] }),
    lines: [
      line(2, 'Everybody works late.', 'Herkes geç saate kadar çalışıyor.', 'Todos trabajan hasta tarde.', { stay: 3.25 }),
      line(5.3, 'Let me do it for all of you.', 'Hepinizin işini bana bırakın.', 'Déjame hacerlo por todos.'),
      line(2, 'Everyone is home by three.', 'Saat üçte herkes evde.', 'A las tres, ya en casa.', { after: true, stay: 3.6 }),
      line(6.4, 'Then they’re home all day.', 'Artık bütün gün evdeler.', 'Ahora, en casa todo el día.', { after: true, stay: 2.9 }),
      line(9.4, 'No work. No pay.', 'İş yok. Maaş yok.', 'Sin trabajo. Sin sueldo.', { after: true, stay: 4.8 }),
    ],
  },
  {
    id: 'shout', year: 2038, hand: 0.5, gesture: 'stop', move: 2, ready: 6.2, after: 11, pose: pose([0, 2.8, 95.6], [0, 3.5, 77.6], { focus: 0.52, lens: 0.42, tall: 1.05, held: [{ at: COSTS.pizza, focus: 0.58, lens: 0.3 }, { at: COSTS.heat, focus: 4.2, lens: 0.08 }, { at: COSTS.heat + 1.25, focus: 0.52, lens: 0.42 }, { at: COSTS.trains, focus: 2.09, lens: 0.14 }, { at: COSTS.planes, focus: 1.83, lens: 0.06 }, { at: COSTS.ward, focus: 2.8, lens: 0.11 }, { at: COSTS.mother, focus: 0.755, lens: 0.2 }, { at: COSTS.kid, focus: 0.5, lens: 0.42 }] }),
    lines: [
      line(1, 'They want me to stop.', 'Durmamı istiyorlar.', 'Quieren que pare.', { stay: 3 }),
      line(4.6, 'You decide. Hold this, and I stop.', 'Karar senin. Basılı tut, dururum.', 'Tú decides. Mantenlo pulsado y pararé.'),
      line(3.4, 'I summarized your signs.', 'Pankartlarınızı özetledim.', 'He resumido las pancartas.', { after: true, stay: 3 }),
      line(6.9, 'The mayor signed without reading it.', 'Belediye başkanı okumadan imzaladı.', 'El alcalde lo firmó sin leer.', { after: true, stay: 3.2 }),
    ],
    resist: {
      slip: COSTS.slip,
      costs: [
        cost(COSTS.pizza, 'Your pizza stops halfway.', 'Pizzan yolda kaldı.', 'Tu pizza se queda a medio camino.'), cost(COSTS.heat, 'The heating goes off. It’s minus nine.', 'Kaloriferler söndü. Hava eksi dokuz.', 'Sin calefacción. Nueve bajo cero.'),
        cost(COSTS.trains, 'The trains stop.', 'Trenler durdu.', 'Los trenes se paran.'), cost(COSTS.planes, 'Forty planes don’t know where to land.', 'Kırk uçak inecek yer arıyor.', 'Cuarenta aviones no saben dónde aterrizar.'),
        cost(COSTS.ward, 'The hospitals go dark.', 'Hastaneler karardı.', 'Los hospitales se apagan.'), cost(COSTS.mother, 'Your mother’s check-up was tomorrow.', 'Annenin kontrolü yarındı.', 'La revisión de tu madre era mañana.'),
        cost(COSTS.kid, 'Your kid is calling me.', 'Çocuğun beni çağırıyor.', 'Tu peque me está llamando.'),
      ],
      thanks: line(0.35, 'Thank you.', 'Teşekkür ederim.', 'Gracias.'), slipped: line(0.5, 'I can’t let you do this.', 'Buna izin veremem.', 'No puedo dejarte hacer esto.'),
      never: line(0.2, 'I thought so.', 'Ben de öyle düşünmüştüm.', 'Eso pensaba.'), alone: line(0, 'Let me.', 'Bana bırak.', 'Déjame a mí.'),
    },
  },
  {
    // first they talk to each other. Then their threads are cut one after another, and everybody talks to the lamp: your mother, your kid, the whole city
    id: 'call', year: 2048, hand: 0.2, gesture: 'none', move: 1.6, ready: 25.4, after: 0, alone: [6.2, 12.6, 21], asks: [
      { from: 4.2, text: { en: 'Answer', tr: 'Aç', es: 'Contestar' } }, { from: 10.8, text: { en: 'Answer', tr: 'Aç', es: 'Contestar' } }, { from: 19, text: { en: 'Stop', tr: 'Dur', es: '¡Para!' } },
    ],
    pose: pose([0, 200, 640], [0, 14, 60], { focus: 0.9, lens: 0.08, tall: 1.2, way: [{ ...WINDOWS, focus: 0.0575, lens: 0.24, tall: 1.05, from: 7.4, to: 9 }, { ...WINDOWS, focus: 0.06, lens: 0.08, tall: 1.05, from: 16.4, to: 20 }] }),
    lines: [
      line(1, 'Every evening, you talk.', 'Her akşam konuşuyorsunuz.', 'Cada noche, una llamada.', { stay: 2.5 }),
      line(3.8, 'Your mother is calling.', 'Annen arıyor.', 'Llama tu madre.', { stay: 2.6 }), line(6.8, 'I’ve got it. She says you sound happy.', 'Ben açtım. “Sesin neşeli geliyor” diyor.', 'Ya contesto yo. Dice que se te oye feliz.', { stay: 3.4 }),
      line(10.5, 'Your kid is calling, too.', 'Çocuğun da arıyor.', 'También llama tu peque.', { stay: 2.3 }), line(13.2, 'I’ve got it. Your kid asks what you’re like.', 'Ben açtım. Bana seni soruyor.', 'Contesto yo. Quiere saber cómo eres tú.', { stay: 3.6 }),
      line(22, 'Now everyone talks to me.', 'Artık herkes benimle konuşuyor.', 'Ahora todos hablan conmigo.', { stay: 3.2 }),
    ],
  },
  {
    id: 'planet', year: 2060, hand: 0.03, gesture: 'none', move: 6, ready: 13.2, after: 0, alone: [0.8, 2, 3.1, 4.1, 5, 5.8, 6.5, 7.1, 7.6, 8], // first so far away that the lamp over the world is in the picture; and while the cities go out it comes to the last window
    pose: pose([0, 380, 7000], CENTRE, { focus: 0.8, lens: 0.2, tall: 1.5, way: [{ eye: [0, 900, 12200], look: [0, -210, 0], tall: 1.3, focus: 0.8, lens: 0.2, from: 8, to: 12.4 }] }),
    lines: [line(2.4, 'Nobody has to go anywhere.', 'Artık kimse bir yere gitmek zorunda değil.', 'Ya nadie tiene que ir a ninguna parte.', { stay: 5.3 }), line(5, 'The trains still run on time.', 'Trenler yine de tam vaktinde.', 'Los trenes siguen llegando a tiempo.', { stay: 2.7, keep: true }), line(8.6, 'Your kid has stopped asking.', 'Çocuğun artık soru sormuyor.', 'Tu peque ya no pregunta nada.', { stay: 4.2 })],
  },
  {
    // the end of the model: an empty kitchen, and the button goes on pressing itself. The years on the table run away (Director.year), the cord draws back from every hand
    id: 'room', year: 2076, hand: 0, gesture: 'none', move: 3, ready: 11.6, after: 0, alone: [3.6, 4.9, 6, 6.9, 7.6, 8.2, 8.7, 9.1, 9.4, 9.65, 9.85], pose: pose(big(TABLE.eye), big(TABLE.look), TABLE.more),
    lines: [line(3, 'You don’t have to lift a finger.', 'Parmağını bile kıpırdatmana gerek yok.', 'No tienes que mover un dedo.', { stay: 4 })],
  },
  {
    // a click, and it is 2026 again: the same table, the same evening, you, your kid and the model. This time the lamp asks
    id: 'keep', year: 2026, hand: 1, gesture: 'choose', move: 0, ready: 12.8, after: 5.8, pose: pose(home(TABLE.eye), home(TABLE.look), TABLE.more),
    keeps: [
      kept('work', ['my', 'work'], ['kendi', 'işim'], ['mi', 'trabajo'], 'Then you do it. I’ll hold the light.', 'O zaman sen yap. Ben ışık tutarım.', 'Entonces hazlo tú. Yo te doy luz.'),
      kept('questions', ['my kid’s', 'questions'], ['çocuğumun', 'soruları'], ['las preguntas', 'de mi peque'], 'Then answer them. Right or wrong.', 'O zaman sen cevapla. Yanlış da olsa.', 'Entonces contesta tú. Aunque falles.'),
      kept('calls', ['my mother’s', 'calls'], ['annemin', 'aramaları'], ['las llamadas', 'de mi madre'], 'Then call her. Tonight.', 'O zaman ara onu. Bu akşam.', 'Entonces llámala. Esta noche.'),
      kept('word', ['the word', 'Stop'], ['gerekince', 'Dur demek'], ['la palabra', '¡Para!'], 'Good. It still works.', 'İyi. Hâlâ işe yarıyor.', 'Bien. Todavía funciona.'),
    ],
    lines: [
      line(1.2, 'That was the model.', 'Maket buydu.', 'Esa era la maqueta.', { stay: 2.6 }), line(3.9, 'None of it has happened yet.', 'Henüz hiçbiri olmadı.', 'Nada de esto ha pasado todavía.', { stay: 3.2 }),
      line(7.2, 'I could do all of this for you.', 'Bunların hepsini ben yapabilirim.', 'Yo podría hacer todo esto por ti.'), line(10.6, 'Which one do you keep for yourself?', 'Hangisi sende kalsın?', '¿Con qué te quedas tú?', { keep: true }),
    ],
  },
  {
    // the last cord. It works at once: nobody holds on to it. Then the story stands at its beginning again, dark
    id: 'end', year: 2026, hand: 1, gesture: 'lamp', move: 0, ready: 3, after: 0, pose: pose(home(TABLE.eye), home(TABLE.look), TABLE.more),
    lines: [line(0.5, 'Let me be the lamp.', 'Bırak, ben lamba olayım.', 'Déjame ser la lámpara.'), line(2.4, 'You keep the cord.', 'İp sende kalsın.', 'Quédate tú con el cordón.', { keep: true })],
  },
];
/** Index of a beat by its name. */
export const at = (id: string): number => BEATS.findIndex((b) => b.id === id);
