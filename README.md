# Eleven letters

My portfolio. KAREEM ALWAN has eleven letters, and I have nine projects, one job and one way to reach me, so the name is the index. Every letter is made from its project's own material and does what that project does: pull the K and its rope tightens, push the first domino of the L and the whole letter lies down. Open a letter and its panel squeezes the rest of the name out of the window.

![The whole name on one wall, twelve flat panels](docs/wall.webp)

**Live at [kareemalwan.com](https://kareemalwan.com)**

| Letter | Opens | What it does |
| --- | --- | --- |
| K | [Taut](https://github.com/KareemAl1/taut) | a rope: pull it |
| A | [Shy](https://github.com/KareemAl1/shy) | a soap film: stir it, pop it |
| R | [Storm by Hand](https://github.com/KareemAl1/storm-by-hand) | torn paper and a crank: turn it |
| E | [Trivialab](https://playtrivialab.com) | eleven question tiles: flip them |
| E | [Dollop](https://github.com/KareemAl1/dollop) | thick oil paint: pull the knife through it |
| M | [Hum](https://github.com/KareemAl1/hum) | a brass plate with sand on it: bow an edge |
| A | [Noon](https://github.com/KareemAl1/noon) | a wall full of holes: move the sun |
| L | [Fib](https://github.com/KareemAl1/fib) | one row of dominoes: push the first |
| W | [Giddy](https://github.com/KareemAl1/giddy) | a turntable with eight carved horses: flick it |
| A | Work | an apple: eat it, it counts |
| N | Contact | a folding rule: unfold it |

## Run it

You need [Node](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open <http://localhost:4351>. `npm start` builds the finished site and serves it on <http://localhost:4352>.

## Use it

- **Mouse or finger.** Play with a letter where it stands. Tap its name, or scroll, and it opens. The small name at the top jumps to any letter; tapping the open one closes it.
- **Keyboard.** Tab goes through the letters, Enter opens, the arrow keys go to the next one, the space bar plays with the open letter, Escape goes back to the whole name.
- **Sound and Motion.** Two switches, top right, both on at first and both remembered. With motion off, panels change without moving and no film plays.
- **No scripts.** All the words, links and stills are plain HTML.

![One letter open: the R on the left with its crank turning, the film and the words about Storm by Hand on the right](docs/open.webp)

## How it works

**One wall, one rule.** The twelve panels never leave gaps and never overlap. A panel can only take room from its neighbours, so opening, closing, hovering and scrolling are all the same squeeze. Columns and rows are springs ([`main.js`](src/main.js)).

**One flat canvas.** The letters are drawn with the browser's ordinary 2D canvas, all on one. Each lives in its own file in [`src/toys/`](src/toys) and only ever knows the room it has been given, so a letter that is squeezed to a third of its width still works.

**Only what moves is drawn.** A wall at rest costs nothing.

**It runs without a graphics card.** Browsers with graphics acceleration turned off do all of this on the processor. There the page draws fewer dots while something moves and all of them as soon as it stops. Measured in Chrome that way on a 20-core Intel i7: 55 to 62 pictures a second at 2560 by 1300 on a screen set to 150%, and 95 or more at 1920 by 911.

**Every sound is made on the spot** with Web Audio ([`sound.js`](src/sound.js)). There are no sound files.

**The words are in one file,** [`content.js`](src/content.js), and become plain HTML when the site is built.

## Checks

With `npm run dev` running and Chrome installed:

| | |
| --- | --- |
| `node tools/ways.mjs` | keyboard, wheel, switches, links, no scripts, and that nothing sticks out from 320 pixels wide to 2560 |
| `node tools/play.mjs shots` | uses every letter and takes a picture of it |
| `node tools/speed.mjs 2560x1300@1.5 nocard` | pictures a second, with or without the graphics card |
| `node tools/steady.mjs` | that nothing shakes itself apart on a slow computer |

The films were recorded from the projects themselves. What came from where is in [`SOURCES.csv`](SOURCES.csv).
