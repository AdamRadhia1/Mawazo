// Ideas for people who arrive with nothing: "help me", "I don't know what to create", "help me with logos".
// Done in code (not by the small model) so there is always an answer, and "shuffle" always gives a different one.

const BLANK = /^\s*(?:(?:hey|hi|hello|please|pls|ok(?:ay)?|um+|uh+)[,\s]+)*(?:(?:please\s+)?help(?:\s+me)?(?:\s+please)?|(?:i\s+)?(?:don'?t|do\s+not)\s+know\s+(?:what\s+(?:to\s+)?(?:create|make|do|draw|write|design|build|paint|start with)|where\s+to\s+start|anything)(?:\s+at\s+all)?|i\s+have\s+(?:no|zero)\s+(?:idea|ideas|clue)(?:\s+at\s+all)?|(?:i'?m|i\s+am)\s+(?:completely\s+|totally\s+)?(?:blank|lost|stuck|empty)|my\s+mind\s+is\s+(?:completely\s+|totally\s+)?blank|(?:i\s+)?(?:got\s+)?nothing|idk|i\s+need\s+(?:ideas|inspiration|help)|give\s+me\s+(?:an?\s+)?(?:idea|ideas|inspiration)|(?:any|got\s+any)\s+ideas|inspire\s+me|surprise\s+me)(?:[\s,]+(?:please|pls|at\s+all|help(?:\s+me)?(?:\s+please)?|i\s+need\s+help))*[\s.!?]*$/i;
const HELP_NOUN = /^\s*(?:please\s+)?(?:help\s+me|i\s+need\s+help|i\s+need\s+ideas|ideas)\s+(?:with|for|on|about|making|creating|designing|finding)\s+(?:(?:a|an|the|my|some|any)\s+)?([a-z][a-z' -]{1,30}?)\s*[.!?]*$/i;
const SHUFFLE = /^\s*(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|shuffle(?:\s+(?:it|them|again))?|another(?:\s+one)?|again|next|more|new\s+(?:one|idea|ideas)|different(?:\s+one)?|try\s+again|give\s+me\s+(?:another|more|a\s+new\s+one))[\s.!?]*$/i;

const OPENERS = [
  "A blank page is just a stage with the lights off, so let's switch them on.",
  "No idea at all? Wonderful, that is the best possible starting line.",
  "Totally blank is a fine place to begin; every great thing started as a shrug.",
  "Deep breath: you don't need an idea yet, you only need a spark.",
];
const PROJECTS = [
  ["Design a poster for an imaginary festival on the moon, with a deep indigo sky, glowing paper lanterns and chunky retro lettering. Spend twenty minutes on a rough sketch and don't erase anything.", "moon festival poster"],
  ["Create a tiny comic about a houseplant that secretly runs the apartment. Four panels, soft greens, and a very dramatic leaf.", "houseplant comic illustration"],
  ["Invent a brand for a cafe that only serves breakfast at midnight: a warm amber logo, a sleepy owl mascot and menus printed on crumpled kraft paper.", "midnight cafe branding"],
  ["Write the first verse of a song about the last bus home, using three sounds you can actually hear: brakes sighing, rain on glass and a stranger humming.", "night bus city rain"],
  ["Paint or collage a skyline made of musical instruments, with a trumpet tower, a piano-key bridge and a sunset in molten orange and plum.", "musical instruments skyline art"],
  ["Make a set of five stickers that capture moods, like 'proud of a small thing' and 'gloriously unproductive', in thick outlines and juicy colors.", "sticker design illustration"],
  ["Photograph one ordinary object, such as a spoon, a key or a mug, in five dramatic ways: from above, in shadow, through glass, in golden light and extremely close.", "dramatic object photography"],
  ["Design a book cover for a mystery set in a lighthouse, with a single glowing window, swirling storm clouds in slate blue and hand-cut title lettering.", "lighthouse mystery book cover"],
  ["Build a pattern from your own handwriting: write one word fifty times, then overlap, rotate and color the pieces until they look like a fabric print.", "handwriting pattern textile"],
  ["Imagine a 'welcome' mural for a school hallway: giant hands in every skin tone reaching toward a rising sun, in saffron, teal and coral.", "welcome mural hands sun"],
  ["Create an album cover for a band that plays only on rooftops, with grainy film texture, a purple dusk sky and tiny silhouettes around a glowing amp.", "rooftop band album cover"],
  ["Sketch a map of a made-up island where each region is a feeling, such as Cape Nostalgia, Lake Giggles and the Mountains of Maybe.", "fantasy island map illustration"],
];
const STYLES = [
  n => `a warm, handmade ${n}, with earthy colors, the texture of linen or clay and slightly imperfect lines that feel touched by a human`,
  n => `a bold, playful ${n}, with saturated blocks of color, oversized shapes and a small joke hiding in the details`,
  n => `a quiet, elegant ${n}, with generous breathing space, one soft accent color and a thin, refined typeface`,
  n => `a retro ${n}, with grainy print texture, faded orange and teal and chunky seventies lettering`,
  n => `a nature-inspired ${n}, with leaf shapes, moss green and sand tones and organic, flowing curves`,
  n => `a glowing, futuristic ${n}, with neon gradients over midnight blue and sharp geometric forms`,
  n => `a collage-style ${n}, with torn paper edges, mixed textures and cheerfully mismatched fonts`,
  n => `a dramatic black-and-white ${n}, with strong contrast and a single red detail that steals the show`,
];
const pick = a => a[Math.floor(Math.random() * a.length)];
function pickMany(a, k, avoid = []) {
  const pool = a.map((_, i) => i).filter(i => !avoid.includes(i));
  const src = pool.length >= k ? pool : a.map((_, i) => i);
  const out = []; while (out.length < k) { const i = src.splice(Math.floor(Math.random() * src.length), 1)[0]; out.push(i); }
  return out;
}
const clean = n => n.toLowerCase().replace(/\s+/g, ' ').replace(/^(?:a|an|the|my|some|any)\s+/, '').trim();

// last: what was shown just before ({kind, idx|picks, noun}), so a shuffle never repeats it.
function detect(text, last) {
  const t = String(text || '');
  if (last && SHUFFLE.test(t)) return { kind: last.kind, noun: last.noun, shuffle: true };
  if (BLANK.test(t)) return { kind: 'blank' };
  const m = t.match(HELP_NOUN);
  if (m && clean(m[1]).split(' ').length <= 3) return { kind: 'noun', noun: clean(m[1]) };
  return null;
}
function make(req, last) {
  if (req.kind === 'blank') {
    const idx = pickMany(PROJECTS, 1, last && last.kind === 'blank' ? [last.idx] : [])[0];
    const [idea, search] = PROJECTS[idx];
    return { reply: `${pick(OPENERS)} Here is one to try: ${idea} Want me to shuffle for a different idea?`, search, shuffle: true, state: { kind: 'blank', idx } };
  }
  const n = req.noun;
  const picks = pickMany(STYLES, 3, last && last.kind === 'noun' && last.noun === n ? last.picks : []);
  const [a, b, c] = picks.map(i => STYLES[i](n));
  return { reply: `Happy to help with ${n}! Here are three directions: first, ${a}; second, ${b}; or third, ${c}. Want me to shuffle for fresh ideas?`, search: `${n} design inspiration`, shuffle: true, state: { kind: 'noun', noun: n, picks } };
}
module.exports = { detect, make, BLANK, HELP_NOUN, SHUFFLE, PROJECTS, STYLES };
