// Everything the page says. vite.config.js turns this into plain HTML when the site is built, so it can be read without any script.
export const MAIL = 'kareemalwan47@gmail.com';
export const panels = [
  {
    id: 'taut', letter: 'K', name: 'Taut', ground: '#2447a3', shade: '#0b1a45', text: '#f7f1e4', button: ['#ff4b1f', '#0b1023'],
    line: 'One long rope, five real knots. The words hang on it, so when you pull, the letters give.',
    more: 'Every knot is checked with knot theory while it runs, so a tangle can never pass for a figure eight. At the end you tie your own and the page tells you what you made.',
    made: 'Three.js, GSAP and rope physics written for the page',
    live: 'https://taut-rope.vercel.app', code: 'https://github.com/KareemAl1/taut', film: 'taut',
  },
  {
    id: 'shy', letter: 'A', name: 'Shy', ground: '#08080a', shade: '#000000', text: '#f3f3f0', button: ['#f3f3f0', '#08080a'],
    line: 'Real soap film across huge wire letters. Stir it, stretch it, pop it, dip it again.',
    more: 'The colours are worked out from how light bounces inside a film a few hundred nanometres thick, and it drains, thins and bursts the way a real one does.',
    made: 'WebGL2 and a film simulation written for the page',
    live: 'https://shy-film.vercel.app', code: 'https://github.com/KareemAl1/shy', film: 'shy',
  },
  {
    id: 'storm', letter: 'R', name: 'Storm by Hand', ground: '#dfb13f', shade: '#8f6c18', text: '#17130a', tag: '#fff6df', button: ['#17130a', '#f7eed6'],
    line: 'How theatres made weather before loudspeakers. You turn the crank, and the paper sea gets up.',
    more: 'One number, wind force from 0 to 12, runs the sea, the sky, the rain, the type and the sound. Push it far enough and the painted sky comes down.',
    made: 'WebGL2, GSAP and sound made in the browser',
    live: 'https://storm-by-hand.vercel.app', code: 'https://github.com/KareemAl1/storm-by-hand', film: 'storm',
  },
  {
    id: 'trivialab', letter: 'E', name: 'Trivialab', ground: '#d42350', shade: '#7c0d2c', text: '#fff6ea', button: ['#ffc531', '#231204'],
    line: 'A trivia game show for a room full of friends, on one shared screen or on everyone’s own phone.',
    more: 'Over 26,000 questions in 22 topics, four ways to play, live rooms you join with a five-character code. No accounts, no tracking.',
    made: 'Plain JavaScript and a live room server',
    live: 'https://playtrivialab.com', film: 'trivialab',
  },
  {
    id: 'handheld', letter: 'E', name: 'Handheld Studio', short: 'Handheld', ground: '#dcd8cc', shade: '#8f8a7c', text: '#16181b', button: ['#2447ff', '#ffffff'],
    line: 'A game console you can recolour, take apart and play.',
    more: 'It comes apart into five layers, has 18 colour and material builds, and runs Signal Run, a small game, on its own screen.',
    made: 'React, TypeScript, React Three Fiber and Blender',
    live: 'https://handheld-studio.vercel.app', code: 'https://github.com/KareemAl1/handheld-studio', film: 'handheld',
  },
  {
    id: 'pace', letter: 'M', name: 'PACE', ground: '#10261f', shade: '#06120e', text: '#eef5e3', button: ['#d8f23c', '#10190a'],
    line: 'A running shoe launch told in one scroll.',
    more: 'One 3D shoe goes through form, knit, heel and sole, then it’s yours to turn. With no 3D at all, the whole story still works as pictures.',
    made: 'TypeScript, Three.js and native scrolling',
    live: 'https://pace-studio-zeta.vercel.app', code: 'https://github.com/KareemAl1/pace-studio', film: 'pace',
  },
  {
    id: 'alibi', letter: 'A', name: 'Alibi', ground: '#141312', shade: '#000000', text: '#fff1de', button: ['#ff6a2b', '#1a0d05'],
    line: 'A party game where one of you is lying, and only the server knows who.',
    more: 'Four to ten players join with a link. The server deals the secret words, runs the turns and the vote, and never lets the answer slip to anyone early.',
    made: 'Node, Socket.IO, GSAP and Web Audio',
    code: 'https://github.com/KareemAl1/alibi', film: 'alibi',
  },
  {
    id: 'lumen', letter: 'L', name: 'Lumen', ground: '#b9d3e2', shade: '#6d8fa4', text: '#10202b', button: ['#10202b', '#ffffff'],
    line: 'A habit tracker where ticking something off feels like switching on a light.',
    more: 'You hold a habit for 850 ms and a ring fills under your thumb. Let go early and it springs back. One codebase runs on iOS, Android and the web.',
    made: 'React Native, Expo and Reanimated',
    live: 'https://lumen-habits.vercel.app', code: 'https://github.com/KareemAl1/lumen-habits', film: 'lumen',
  },
  {
    id: 'sona', letter: 'W', name: 'Sona', ground: '#54204c', shade: '#2a0c26', text: '#fdf1e6', button: ['#d5dd6a', '#1f1a08'],
    line: 'A shop for three audio products that don’t exist.',
    more: 'Finishes, comparisons and the whole bag live in the address, so reload, Back and Forward always land where you expect. No animation library was used.',
    made: 'React, TypeScript and the Web Animations API',
    live: 'https://sona-store.vercel.app', code: 'https://github.com/KareemAl1/sona-store', film: 'sona',
  },
  {
    id: 'work', letter: 'A', name: 'Work', ground: '#e8452c', shade: '#8e1f10', text: '#1c0603', button: ['#1c0603', '#fff1de'],
    title: 'A for apple',
    line: 'My day job is a calorie tracking app, so this one counts what you eat.',
    jobs: [
      ['CalorAI', 'Frontend developer, React Native, contract', 'April 2026 to now', ['I ship features in a live React Native and Expo app on iOS.', 'Built the native iOS share extension that brings in recipes from Instagram and TikTok.', 'Shipped Live Activities in the Dynamic Island for meals, streaks and reminders.']],
      ['Freelance', 'Shopify stores and websites', 'March 2026 to now', ['Took Adonis Botanicals from 44 to 86 in mobile PageSpeed and got its ad tracking measuring again.']],
      ['FES Institute', 'Frontend engineering program', 'October 2025 to June 2026', []],
    ],
  },
  {
    id: 'hello', letter: 'N', name: 'Get in touch', short: 'Contact', ground: '#0f5c50', shade: '#063029', text: '#f5f3e4', button: ['#f7cb55', '#1b1405'],
    title: 'Say hello',
    line: 'Hiring, building something, or found a letter that broke? Write to me.',
  },
];
export const about = {
  ground: '#f6f3ea', text: '#15130f',
  name: 'Kareem Alwan',
  role: 'Frontend engineer in Detroit.',
  body: 'I ship React Native features to a live iOS app, and I build websites you can get your hands on.',
  play: 'My name, spelled with my work. Every letter does something. Try one, or open it.',
};
