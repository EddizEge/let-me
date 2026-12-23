/**
 * Every buffer there is, by order slip: runs on the worker (or, without workers, in slices on the page). Pure and repeatable.
 * Everything that is played comes out at -20 LUFS (its loudest 0.4 s); struck and plucked strings are as loud as they are played.
 */
import { type Clip, level } from './dsp';
import { FOLEY } from './foley';
import { PAPER } from './paper';
import { type Action, action, strike, type Stroke, wood } from './piano';
import { kitchen, strings, vast } from './rooms';
import { HALT } from './halt';
import { learnt, talk, weave, type Who } from './cups';
import { avalanche, pizz, roar, section, snaps, strand } from './tones';
import { reward, speech, type Speech } from './voice';

export type Job =
  | { k: 'strike'; o: Stroke }
  | { k: Action; s: number }
  | { k: 'wood' | 'open' | 'kitchen' | 'vast'; /** for telephones: a tail nobody hears there costs too much */ short?: boolean }
  | { k: 'thing'; n: string; s: number }
  | { k: 'pizz'; m: number; v: number; s: number }
  | { k: 'snaps'; when: number[]; s: number }
  | { k: 'strings' | 'glass' | 'low'; m: number; bright: number; s: number }
  | { k: 'speech'; o: Speech } | { k: 'reward'; s: number; cold: boolean }
  | { k: 'talk'; who: Who; n: number; s: number } | { k: 'learnt'; n: number } | { k: 'weave' | 'avalanche' }
  | { k: 'strand'; n: number; s: number } | { k: 'roar'; s: number };

export function make(j: Job): Clip {
  switch (j.k) {
    case 'strike': return strike(j.o);
    case 'wood': return wood(48000);
    case 'open': return strings(48000, j.short ? 2 : 3.6);
    case 'kitchen': return kitchen(48000);
    case 'vast': return vast(48000, j.short ? 4.2 : 7.5);
    case 'thing': return level((FOLEY[j.n] ?? PAPER[j.n] ?? HALT[j.n])(j.s));
    case 'speech': return level(speech(j.o));
    case 'talk': return level(talk(j.who, j.n, j.s));
    case 'learnt': return level(learnt(j.n));
    case 'weave': return level(weave());
    case 'avalanche': return level(avalanche());
    case 'reward': return level(reward(j.s, j.cold), -21.5 + 1.5 * Math.min(3, j.s) - 0.5 * Math.max(0, j.s - 3));
    case 'pizz': return pizz(j.m, j.v, j.s);
    case 'snaps': return level(snaps(j.when, j.s));
    case 'strings': case 'glass': case 'low': return level(section(j.m, j.k, j.bright, j.s));
    case 'strand': return level(strand(j.n, j.s));
    case 'roar': return level(roar(j.s));
    default: return action(j.k, j.s);
  }
}
