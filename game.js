const SIZE = 9;

const NOUNS = ["CUTIE", "WALL", "CAKE", "LIANA", "STAR", "SWEET", "COOL"];
const PROPERTIES = ["YOU", "STOP", "PUSH", "WIN"];

// Level maps: 9 rows of 9 cells.
//   .          empty
//   UPPERCASE  a word tile
//   lowercase  an object (cutie, wall, cake, liana, star, sweet, cool)
// Words on the board edge cannot be pushed off it, so a rule in a corner is
// permanent, and a word in an edge column can only slide along that column.
const levels = [
  {
    title: "Cross the wall",
    compliment: ["YOU", "ARE", "A", "STAR"],
    map: `
      CUTIE IS    YOU   .     .     WALL  .     .     .
      .     .     .     .     .     IS    .     .     .
      .     .     .     .     .     STOP  .     .     .
      .     .     .     cutie .     .     .     .     .
      wall  wall  wall  wall  wall  wall  wall  wall  wall
      .     .     .     .     .     .     .     .     .
      .     .     .     STAR  .     .     .     .     .
      .     .     .     .     .     .     .     .     .
      .     .     .     .     WIN   .     .     star  .`
  },
  {
    title: "Bake a cake",
    compliment: ["YOU", "ARE", "SWEET"],
    map: `
      CUTIE IS    YOU   .     .     .     CAKE  IS    WIN
      .     .     .     .     .     wall  wall  wall  wall
      .     .     .     .     .     sweet .     .     .
      .     SWEET .     .     .     wall  .     CAKE  .
      .     IS    .     .     .     wall  .     .     .
      .     STOP  .     .     .     wall  .     .     .
      .     .     .     cutie .     wall  wall  wall  wall
      .     .     .     .     .     .     .     .     .
      WALL  IS    STOP  .     .     .     .     .     .`
  },
  {
    title: "A different point of view",
    compliment: ["YOU", "ARE", "COOL"],
    map: `
      WALL  IS    STOP  .     .     .     .     .     .
      wall  wall  wall  wall  wall  .     .     .     .
      .     .     .     .     wall  .     .     .     .
      .     IS    COOL  .     wall  CAKE  IS    .     .
      .     .     .     .     wall  .     .     .     .
      .     CUTIE IS    YOU   wall  .     .     .     cool
      .     .     .     cutie wall  .     .     .     .
      .     .     .     .     wall  .     .     WIN   .
      cake  .     .     .     wall  .     .     .     .`
  },
  {
    title: "One last rule",
    map: `
      CUTIE IS    YOU   .     .     wall  .     .     .
      .     .     .     .     .     wall  .     .     .
      .     .     .     LIANA .     wall  .     .     .
      .     .     .     .     .     wall  .     .     .
      WALL  IS    STOP  .     .     wall  .     .     .
      .     .     .     .     .     wall  .     .     .
      .     .     cutie .     .     wall  .     .     .
      .     .     .     .     .     wall  .     .     .
      .     .     .     .     .     wall  .     .     WIN`
  }
];

/* ---------- Rules engine (no page access, so it can be tested alone) ---------- */

function parseLevel(level) {
  const state = { words: [], entities: [] };
  level.map.trim().split("\n").forEach((row, y) => {
    row.trim().split(/\s+/).forEach((token, x) => {
      if (token === ".") return;
      if (token === token.toUpperCase()) state.words.push({ text: token, x, y });
      else state.entities.push({ name: token.toUpperCase(), x, y });
    });
  });
  return state;
}

function copyState(state) {
  return {
    words: state.words.map((word) => ({ ...word })),
    entities: state.entities.map((entity) => ({ ...entity }))
  };
}

// A rule reads left-to-right or top-to-bottom: NOUN IS (NOUN or PROPERTY).
function findRules(state) {
  const at = (x, y) => state.words.find((word) => word.x === x && word.y === y)?.text;
  const rules = [];
  for (const { text, x, y } of state.words) {
    if (!NOUNS.includes(text)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const result = at(x + 2 * dx, y + 2 * dy);
      if (at(x + dx, y + dy) !== "IS" || !result || result === "IS") continue;
      if (!rules.some(([noun, end]) => noun === text && end === result)) rules.push([text, result]);
    }
  }
  return rules;
}

const ruleCheck = (rules) => (noun, result) =>
  rules.some(([subject, end]) => subject === noun && end === result);

function isInside(x, y) {
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

// NOUN IS NOUN turns every matching object into the other. X IS X protects X.
function transform(state, rules) {
  const is = ruleCheck(rules);
  for (const entity of state.entities) {
    if (is(entity.name, entity.name)) continue;
    const change = rules.find(([noun, end]) => noun === entity.name && NOUNS.includes(end));
    if (change) entity.name = change[1];
  }
}

// Returns the next state, or null when nothing can move.
function step(current, dx, dy) {
  const state = copyState(current);
  const is = ruleCheck(findRules(state));
  const moved = new Set();

  // Collect everything that must shift out of (x, y); null means blocked.
  const pushFrom = (x, y) => {
    if (!isInside(x, y)) return null;
    const here = (item) => item.x === x && item.y === y && !moved.has(item);
    const things = state.entities.filter(here);
    if (things.some((e) => is(e.name, "STOP") && !is(e.name, "PUSH"))) return null;
    const pushed = [...state.words.filter(here), ...things.filter((e) => is(e.name, "PUSH"))];
    if (!pushed.length) return [];
    const beyond = pushFrom(x + dx, y + dy);
    return beyond && [...pushed, ...beyond];
  };

  // Front-most first, so a group of YOU objects moves together.
  const yous = state.entities
    .filter((e) => is(e.name, "YOU"))
    .sort((a, b) => (b.x - a.x) * dx + (b.y - a.y) * dy);
  for (const you of yous) {
    if (moved.has(you)) continue;
    const pushed = pushFrom(you.x + dx, you.y + dy);
    if (!pushed) continue;
    for (const item of new Set([you, ...pushed])) {
      item.x += dx;
      item.y += dy;
      moved.add(item);
    }
  }
  if (!moved.size) return null;

  transform(state, findRules(state));
  return state;
}

function hasWon(state) {
  const is = ruleCheck(findRules(state));
  const wins = state.entities.filter((e) => is(e.name, "WIN"));
  return state.entities.some((you) =>
    is(you.name, "YOU") && wins.some((win) => win.x === you.x && win.y === you.y)
  );
}

function hasYou(state) {
  const is = ruleCheck(findRules(state));
  return state.entities.some((e) => is(e.name, "YOU"));
}

/* ---------- Page ---------- */

let levelIndex = 0;
let state = { words: [], entities: [] };
let history = [];
let completed = false;
let pieces = { words: [], entities: [] };
let facing = 1;

const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const NOTHING_IS_YOU = "Nothing is YOU any more. Press Undo to step back.";

function makeLevel(index) {
  levelIndex = index;
  history = [];
  completed = false;
  facing = 1;
  state = parseLevel(levels[index]);
  buildPieces();
  $("levelNumber").textContent = `LEVEL 0${index + 1}`;
  $("levelTitle").textContent = levels[index].title;
  $("levelCount").textContent = `${index + 1} / ${levels.length}`;
  say("Push the word tiles to change the rules.");
  render();
}

function playing() {
  return !$("gameWrap").classList.contains("hidden") && !completed;
}

function move(dx, dy) {
  if (!playing()) return;
  const next = step(state, dx, dy);
  if (!next) {
    say(hasYou(state) ? "Something is blocking the way." : NOTHING_IS_YOU);
    return;
  }
  if (dx) facing = dx;
  history.push(state);
  state = next;
  render();
  if (hasWon(state)) winLevel();
  else if (!hasYou(state)) say(NOTHING_IS_YOU);
  else say(findRules(state).map((rule) => rule.join(" IS ")).join("  ·  "));
}

function undo() {
  if (!playing()) return;
  if (!history.length) {
    say("There are no moves to undo.");
    return;
  }
  state = history.pop();
  render();
  say("Move undone.");
}

function say(message) {
  $("status").textContent = message;
}

// Rows of assets/sprites.png. Each row holds three wobble frames.
const SPRITES = [
  "cutie", "wall", "cake", "liana", "star", "sweet", "cool",
  "CUTIE", "WALL", "CAKE", "LIANA", "STAR", "SWEET", "COOL",
  "IS", "ARE", "A", "YOU", "STOP", "PUSH", "WIN"
];

function setSprite(element, name) {
  element.style.backgroundPositionY = `${SPRITES.indexOf(name) / (SPRITES.length - 1) * 100}%`;
}

// One page element per word and object, kept for the whole level so that
// moves (and undo) slide instead of jumping.
function buildPieces() {
  boardEl.innerHTML = "";
  const make = () => {
    const piece = document.createElement("div");
    piece.className = "piece";
    piece.appendChild(document.createElement("div")).className = "sprite";
    boardEl.appendChild(piece);
    return piece;
  };
  pieces = { words: state.words.map(make), entities: state.entities.map(make) };
}

// Words that are part of a complete rule are lit; the rest are dimmed.
function litWords() {
  const at = (x, y) => state.words.find((word) => word.x === x && word.y === y);
  const lit = new Set();
  for (const word of state.words) {
    if (!NOUNS.includes(word.text)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const verb = at(word.x + dx, word.y + dy);
      const end = at(word.x + 2 * dx, word.y + 2 * dy);
      if (verb?.text === "IS" && end && end.text !== "IS") [word, verb, end].forEach((w) => lit.add(w));
    }
  }
  return lit;
}

function render() {
  const is = ruleCheck(findRules(state));
  const lit = litWords();
  const place = (piece, { x, y }, name) => {
    piece.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
    setSprite(piece.firstChild, name);
  };
  state.words.forEach((word, i) => {
    place(pieces.words[i], word, word.text);
    pieces.words[i].className = `piece word${lit.has(word) ? "" : " dim"}`;
  });
  state.entities.forEach((entity, i) => {
    place(pieces.entities[i], entity, entity.name.toLowerCase());
    const you = is(entity.name, "YOU");
    const flip = entity.name === "CUTIE" && facing < 0;
    pieces.entities[i].className = `piece${you ? " is-you" : ""}${flip ? " flip" : ""}`;
  });
}

// Shows the level's compliment in word tiles, with its object underneath.
function showCompliment(compliment) {
  say(`${compliment.join(" ")}!`);
  const banner = document.createElement("div");
  banner.className = "banner";
  const addSprite = (parent, name) => {
    const sprite = document.createElement("div");
    sprite.className = "sprite";
    setSprite(sprite, name);
    parent.appendChild(sprite);
  };
  const line = document.createElement("div");
  line.className = "banner-words";
  compliment.forEach((name) => addSprite(line, name));
  banner.appendChild(line);
  addSprite(banner, compliment[compliment.length - 1].toLowerCase());
  boardEl.appendChild(banner);
}

function winLevel() {
  completed = true;
  const last = levelIndex === levels.length - 1;
  if (last) say("LIANA IS WIN!");
  else showCompliment(levels[levelIndex].compliment);
  window.setTimeout(() => {
    if (!last) {
      makeLevel(levelIndex + 1);
      return;
    }
    $("gameWrap").classList.add("hidden");
    $("complete").classList.remove("hidden");
    window.scrollTo(0, 0);
    confetti();
  }, last ? 1400 : 2600);
}

function confetti() {
  const box = $("confetti");
  box.innerHTML = "";
  const colours = ["#ffdf5e", "#ff5f86", "#f0508c", "#8fae3c", "#7fd1d8"];
  for (let i = 0; i < 60; i++) {
    const bit = document.createElement("i");
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = colours[i % colours.length];
    bit.style.animationDelay = `${Math.random() * 1.8}s`;
    bit.style.animationDuration = `${2.6 + Math.random() * 2}s`;
    box.appendChild(bit);
  }
}

const keyDirections = {
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0]
};

document.addEventListener("keydown", (event) => {
  if (!playing() || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (keyDirections[key]) {
    event.preventDefault();
    move(...keyDirections[key]);
  }
  if (key === "z") undo();
  if (key === "r") makeLevel(levelIndex);
});

document.querySelectorAll(".move").forEach((button) => {
  button.addEventListener("click", () => move(...keyDirections[`arrow${button.dataset.dir}`]));
});

// Swipe on the board to move one step.
let swipeStart = null;
boardEl.addEventListener("pointerdown", (event) => {
  swipeStart = [event.clientX, event.clientY];
});
window.addEventListener("pointerup", (event) => {
  if (!swipeStart) return;
  const dx = event.clientX - swipeStart[0];
  const dy = event.clientY - swipeStart[1];
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0);
  else move(0, Math.sign(dy));
});
window.addEventListener("pointercancel", () => { swipeStart = null; });

$("undoBtn").addEventListener("click", undo);
$("restartBtn").addEventListener("click", () => {
  if (playing()) makeLevel(levelIndex);
});
function start() {
  $("intro").classList.add("hidden");
  $("complete").classList.add("hidden");
  $("gameWrap").classList.remove("hidden");
  makeLevel(0);
}
$("startBtn").addEventListener("click", start);
$("playAgainBtn").addEventListener("click", start);

document.querySelectorAll("[data-sprite]").forEach((element) => setSprite(element, element.dataset.sprite));
