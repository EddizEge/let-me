![A lamp as large as the sky. A small paper planet hangs from it on hundreds of red strings.](docs/let-me.jpg)

# Let Me

An interactive piece about fifty years of living with AI. Someone asked an AI what the next fifty years look like. It built a paper model on a kitchen table, and it is the lamp above it. It takes about three and a half minutes, and there is mostly one button.

Every picture, every sound and every letter is made by code while you watch. There are no images, no recordings, no fonts and no runtime libraries.

**[Play it](https://lab.edizegemercan.com/play/let-me/)** · **[Watch the film](https://lab.edizegemercan.com/posts/let-me/#film)**

| 2029 | 2035 | 2038 |
|---|---|---|
| ![A paper parent and child at a kitchen table. A glowing circle in eight slices turns under the lamp, with question marks around it.](docs/kitchen-2029.jpg) | ![A house cut open like a doll's house. People work late in every room, and a torn paper card says Continue.](docs/house-2035.jpg) | ![A crowd at night holds up signs with red hands. A drone with a pizza hangs in the air.](docs/square-2038.jpg) |

## Run it

You need Node.js 20.19 or later in the 20 line, or 22.12 or later.

```sh
npm ci
npm run dev      # http://127.0.0.1:5390
npm run build    # writes dist/index.html
```

The build is one HTML file of about 827 kB (333 kB gzipped). It holds everything, so you can put it on any web server.

## Controls

| | |
|---|---|
| Pull the cord | Click or tap it, or press Space or Enter |
| Press the button | Click or tap it, or press Space or Enter. One time you have to hold it. |
| Choose a card | Click or tap it, or press 1 to 4, or use the arrow keys and Space |
| Skip ahead | Click beside the button, or press Space early. The current line finishes, then the story runs faster to the next one. |
| Sound on or off | M, or the icon in the corner |
| Language | EN, TR or ES under the first picture |

The cord, the button and the cards have labels for screen readers. With the "reduce motion" setting on, the camera cuts instead of travelling.

## Address parameters

| Parameter | What it does |
|---|---|
| `?lang=en` | Language: `en`, `tr` or `es`. Without it, the piece uses your last choice, then the language of the browser. |
| `?q=high` | Fixes the quality: `low`, `medium` or `high`. Without it, the piece finds its own level. |
| `?at=three` | Starts at a scene. Use an `id` from [`src/story.ts`](src/story.ts) or its number, from 0. |
| `?auto` | The piece presses the button by itself. |
| `?clean` | Hides the words and the button. |
| `?info` | Shows the graphics card, quality level, resolution and frame time. |

You can combine them, for example `?at=shout&lang=es&info`.

## How it works

**Paper that knows its own edges.** The geometry is simple: boxes, sheets, cut outlines, all built by a small kit. Each vertex also stores where it lies on its face and how large that face is. The shader can then measure the distance to the nearest edge. It uses that to round a fold, draw a leftover pencil line, wear a corner pale or let some glue show. The grain is a texture of 5,200 random fibres, drawn once at start-up. It scales with the distance of the camera, so there is always paper to see.
→ [`src/kit/paper.ts`](src/kit/paper.ts), [`src/render/paint.ts`](src/render/paint.ts), [`src/render/fibre.ts`](src/render/fibre.ts)

**One number takes the human hand away.** `hand` goes from 1 in 2026 towards 0. At 1, things are crooked, they tremble, and they move at twelve pictures a second, like stop motion. As it falls, edges straighten, colour drains, movement becomes smooth and the paper turns into glazed porcelain. The same number drives the shaders, the lettering and the piano.
→ [`src/render/glsl.ts`](src/render/glsl.ts), [`src/main.ts`](src/main.ts)

**Light that bounces.** The renderer is deferred, with two shadow-casting lights whose shadows get softer with distance. Close to a surface, a screen-space pass finds what blocks the light and which colour the neighbours throw back. For the wider room, a few hundred points of the last picture act as small lamps for a grid of 16 × 12 × 16 cells. No light is computed in advance, so it works for a table and for a planet.
→ [`src/render/shade.ts`](src/render/shade.ts), [`src/render/around.ts`](src/render/around.ts), [`src/render/air.ts`](src/render/air.ts)

**One take from a table to a planet.** The camera starts about three metres from a kitchen table and ends up about twelve kilometres away, without a cut. It interpolates the logarithm of the distance, not the distance itself. That way the picture shrinks at an even rate, whether you leave a room or a city.
→ [`src/camera.ts`](src/camera.ts)

**A city that becomes a planet.** One unit is one metre, and the street lies on top of a small sphere with a radius of 1,600 metres. Up close it looks flat. The city grows in rings around that point, and each house has a year in which it folds up out of the ground like a page of a pop-up book. As the camera leaves, the horizon bends and the city turns out to be the top of a globe. The city is built in small portions between frames, so the story does not stop for it.
→ [`src/contracts.ts`](src/contracts.ts), [`src/scenes/city/`](src/scenes/city)

**A story clock, and a button you hold.** The story is data: scenes, lines, camera poses and times. A small state machine runs its clock and waits at each button. With a few small exceptions, every scene draws itself from that clock alone, without reading the time or a random number. So you can jump to any moment. While you hold the button in 2038, a second clock counts the seconds held. Each thing that stops hangs on that number, so it all comes back when you let go.
→ [`src/story.ts`](src/story.ts), [`src/director.ts`](src/director.ts)

**Sound without samples.** Background workers compute each sound into a buffer shortly before it is needed. The piano is a small physical model: a felt hammer meets a stiff string, and up to three slightly detuned strings share one bridge. Paper is thousands of tiny breaks, and the rooms are computed echoes. The lamp has no words in its voice. It hums the tune of each sentence while a pencil writes it, at the same twenty letters a second. The crowd's shouting comes from a small model of a mouth.
→ [`src/audio/piano.ts`](src/audio/piano.ts), [`src/audio/paper.ts`](src/audio/paper.ts), [`src/audio/voice.ts`](src/audio/voice.ts), [`src/audio/score.ts`](src/audio/score.ts)

**Letters are code, too.** Each letter is a skeleton of a few pen strokes in a short string. One function turns the strokes into SVG outlines: shaky pencil in 2026, one even line later. Because the strokes keep their order, the words can be written on screen as if by hand.
→ [`src/ui/letters.ts`](src/ui/letters.ts), [`src/ui/pen.ts`](src/ui/pen.ts), [`src/ui/words.ts`](src/ui/words.ts)

**Three languages, any screen.** Each line of the story carries its English, Turkish and Spanish text side by side. On an upright phone the camera steps back and widens its lens, and the words move from the left third to a column of their own. The name of the graphics card gives the first guess for the quality. After that, measured frame times decide.
→ [`src/ui/place.ts`](src/ui/place.ts), [`src/governor.ts`](src/governor.ts)

**One file, and a picture at once.** A small Vite plugin moves the script and the styles into `index.html`, and the audio worker is inlined as well. Before the script has loaded, a few lines in the page draw the dark kitchen as an SVG. The real picture replaces it once its shaders are ready. The remaining shaders compile behind the story.
→ [`vite.config.ts`](vite.config.ts), [`index.html`](index.html), [`src/gl/gl.ts`](src/gl/gl.ts)

## Folder map

| Path | What is in it |
|---|---|
| [`index.html`](index.html) | The page, and the drawing you see while it loads |
| [`src/main.ts`](src/main.ts) | Puts the parts together and runs the frame loop |
| [`src/contracts.ts`](src/contracts.ts) | The types and world measures that all parts share. A good place to start reading. |
| [`src/story.ts`](src/story.ts), [`src/director.ts`](src/director.ts) | The story as data, and the clock that tells it |
| [`src/scenes/`](src/scenes) | What stands in the world: `kitchen`, `mother`, `house`, `street`, `city` |
| [`src/render/`](src/render), [`src/gl/`](src/gl) | The renderer, and the WebGL2 plumbing under it |
| [`src/kit/`](src/kit) | Scissors, folds and glue: how meshes are made |
| [`src/audio/`](src/audio) | Instruments, noises, rooms, score and mixer |
| [`src/ui/`](src/ui) | Words, button, cord, cards, input |

The source is 12,225 lines in 137 files. Many of those lines are long.

## How it was made

Ediz Ege Mercan directed the piece. Claude Opus 5.6 wrote the story, the pictures, the sound and the code in Claude Code.

## Browsers

You need WebGL2 with floating-point render targets (`EXT_color_buffer_float`). Current versions of Chrome, Edge, Firefox and Safari offer that. The piece was developed in Chrome on a desktop computer. Firefox compiles the shaders more slowly, so the first minute can stutter there. Safari on a real iPhone has not been tested yet.

## Credits

Two small shader functions are adapted from MIT-licensed code. Their notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- **Tone curve:** "Minimal AgX" by Benjamin Wrensch, after AgX by [Troy Sobotka](https://github.com/sobotka/AgX).
- **Film grain hash:** ["Hash without Sine"](https://www.shadertoy.com/view/4djSRW) by Dave Hoskins.

The rest was written for this piece. It builds on published ideas and a few well-known short formulas:

- **Dither noise and bloom:** interleaved gradient noise and the bloom filters come from Jorge Jimenez, "Next Generation Post Processing in Call of Duty: Advanced Warfare" (2014).
- **Blocked and bounced light:** "Screen Space Indirect Lighting with Visibility Bitmask" by Olivier Therrien, Yannick Levesque and Guillaume Gilet (2023).
- **Soft shadows:** percentage-closer soft shadows by Randima Fernando (2005).
- **Smoothing over time:** temporal anti-aliasing after Brian Karis (2014), with variance clipping by Marco Salvi (2016) and the short Catmull-Rom filter by Matt Pettineo.
- **Sharpening:** after AMD's FidelityFX Contrast Adaptive Sharpening.
- **Reflections:** the GGX model (Walter and others, 2007), Christophe Schlick's Fresnel approximation, and specular occlusion after Sébastien Lagarde and Charles de Rousiers (2014).
- **Small shader tools:** octahedral normals with [Rune Stubbe's short decoder](https://knarkowicz.wordpress.com/2014/04/16/octahedron-normal-vector-encoding/), tangent frames without stored tangents after Christian Schüler, and the smooth maximum after Inigo Quilez.
- **Numbers:** Ken Perlin's fade curve, the square-to-disc map by Peter Shirley and Kenneth Chiu, and the mulberry32 generator by Tommy Ettinger.
- **Sound:** filter formulas from Robert Bristow-Johnson's Audio EQ Cookbook, the state variable filter by Andrew Simper, chords spread out in the spectrum after Paul Nasca's PADsynth, loudness after ITU-R BS.1770, coupled piano strings after Gabriel Weinreich (1977), and first room echoes by the image method of Jont Allen and David Berkley (1979).

Built with [Vite](https://vite.dev) and [TypeScript](https://www.typescriptlang.org).

## License

[MIT](LICENSE). You may use, change and share this code for any purpose, including commercial work.

**The one condition:** keep the copyright line and the license text with the code, or with any substantial part of it.

**A request, not a condition:** if you publish something made from it, please name the source where people can see it. You can copy this line:

> Based on "Let Me" by Ediz Ege Mercan, https://github.com/EddizEge/let-me
