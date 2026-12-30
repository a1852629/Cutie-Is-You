const SIZE = 9;

// Each level is a small rule-manipulation puzzle. Words and objects are
// deliberately placed so the route to the cake is blocked until a rule changes.
const levels = [
  {
    title: "Cross the wall",
    player: [2, 5],
    words: [
      ["RAT", 1, 1], ["IS", 2, 1], ["YOU", 3, 1],
      ["WALL", 1, 3], ["IS", 2, 3], ["STOP", 3, 3],
      ["CAKE", 1, 7], ["IS", 2, 7], ["WIN", 3, 7]
    ],
    entities: [
      ...Array.from({ length: 7 }, (_, i) => ["WALL", 4, i + 1]),
      ["CAKE", 7, 2]
    ]
  },
  {
    title: "Move the rock",
    player: [3, 5],
    words: [
      ["RAT", 1, 1], ["IS", 2, 1], ["YOU", 3, 1],
      ["WALL", 5, 1], ["IS", 6, 1], ["STOP", 7, 1],
      ["ROCK", 1, 3], ["IS", 2, 3], ["STOP", 3, 3],
      ["PUSH", 3, 4],
      ["CAKE", 1, 7], ["IS", 2, 7], ["WIN", 3, 7]
    ],
    entities: [
      ["WALL", 4, 2], ["WALL", 5, 2], ["WALL", 6, 2], ["WALL", 7, 2],
      ["WALL", 4, 3], ["WALL", 6, 3], ["WALL", 7, 3],
      ["WALL", 6, 5], ["WALL", 7, 5],
      ["ROCK", 5, 4], ["CAKE", 7, 4]
    ]
  },
  {
    title: "The birthday rule",
    player: [2, 5],
    words: [
      ["RAT", 1, 1], ["IS", 2, 1], ["YOU", 3, 1],
      ["WALL", 1, 3], ["IS", 2, 3], ["STOP", 3, 3],
      ["CAKE", 5, 3], ["IS", 6, 3], ["STOP", 7, 3],
      ["WIN", 7, 4]
    ],
    entities: [
      ...Array.from({ length: 7 }, (_, i) => ["WALL", 4, i + 1]),
      ["CAKE", 5, 7]
    ]
  }
];

let levelIndex = 0;
let words = [];
let entities = [];
let player = { x: 1, y: 1 };
let history = [];
let completed = false;

const $ = (id) => document.getElementById(id);
const boardEl = $("board");

function makeLevel(index) {
  levelIndex = index;
  const level = levels[index];
  history = [];
  completed = false;
  player = { x: level.player[0], y: level.player[1] };
  words = level.words.map(([text, x, y], id) => ({ id, text, x, y }));
  entities = level.entities.map(([name, x, y], id) => ({ id, name, x, y }));

  $("levelNumber").textContent = `LEVEL 0${index + 1}`;
  $("levelTitle").textContent = level.title;
  $("levelCount").textContent = `${index + 1} / ${levels.length}`;
  say("Push the word tiles to change the rules.");
  render();
}

function cloneState() {
  return {
    words: words.map((word) => ({ ...word })),
    entities: entities.map((entity) => ({ ...entity })),
    player: { ...player }
  };
}

function restoreState(state) {
  words = state.words.map((word) => ({ ...word }));
  entities = state.entities.map((entity) => ({ ...entity }));
  player = { ...state.player };
  render();
}

function wordAt(x, y) {
  return words.find((word) => word.x === x && word.y === y);
}

function entityAt(x, y) {
  return entities.find((entity) => entity.x === x && entity.y === y);
}

function activeRules() {
  const rules = [];
  for (const word of words) {
    if (word.text === "IS") continue;
    const rightIs = wordAt(word.x + 1, word.y);
    const rightProperty = wordAt(word.x + 2, word.y);
    const downIs = wordAt(word.x, word.y + 1);
    const downProperty = wordAt(word.x, word.y + 2);

    if (rightIs?.text === "IS" && rightProperty) {
      rules.push([word.text, rightProperty.text]);
    }
    if (downIs?.text === "IS" && downProperty) {
      rules.push([word.text, downProperty.text]);
    }
  }
  return rules;
}

function hasRule(noun, property) {
  return activeRules().some(([subject, quality]) => subject === noun && quality === property);
}

function isInside(x, y) {
  return x > 0 && y > 0 && x < SIZE - 1 && y < SIZE - 1;
}

// Build a push plan first. Nothing moves if any part of a word/object chain
// would hit the board edge or an object with STOP.
function planPush(x, y, dx, dy, moves, visiting = new Set()) {
  if (!isInside(x, y)) return false;
  const key = `${x},${y}`;
  if (visiting.has(key)) return false;
  visiting.add(key);

  const word = wordAt(x, y);
  const entity = entityAt(x, y);

  if (word) {
    if (!planPush(x + dx, y + dy, dx, dy, moves, visiting)) return false;
    moves.push({ type: "word", item: word });
    return true;
  }

  if (entity) {
    if (hasRule(entity.name, "PUSH")) {
      const nextEntity = entityAt(x + dx, y + dy);
      if (nextEntity && !hasRule(nextEntity.name, "PUSH")) return false;
      if (!planPush(x + dx, y + dy, dx, dy, moves, visiting)) return false;
      moves.push({ type: "entity", item: entity });
      return true;
    }
    if (hasRule(entity.name, "STOP")) return false;
  }

  return true;
}

function move(dx, dy) {
  if ($("gameWrap").classList.contains("hidden") || completed) return;
  if (!hasRule("RAT", "YOU")) {
    say("RAT IS YOU is not active. Restart the level to try again.");
    return;
  }

  const nx = player.x + dx;
  const ny = player.y + dy;
  if (!isInside(nx, ny)) return;

  const moves = [];
  if (!planPush(nx, ny, dx, dy, moves)) {
    say("Something is blocking the way.");
    return;
  }

  history.push(cloneState());
  for (const moveItem of moves) {
    moveItem.item.x += dx;
    moveItem.item.y += dy;
  }
  player = { x: nx, y: ny };
  render();

  const winningObject = entities.find((entity) =>
    entity.x === player.x && entity.y === player.y && hasRule(entity.name, "WIN")
  );
  if (winningObject) {
    winLevel();
    return;
  }

  const rules = activeRules();
  const summary = rules.map(([noun, property]) => `${noun} IS ${property}`).join("  ·  ");
  say(summary || "No rules are active.");
}

function say(message) {
  $("status").textContent = message;
}

function render() {
  boardEl.innerHTML = "";
  const rules = activeRules();
  $("status").dataset.rules = rules.map((rule) => rule.join(" IS ")).join(" · ");

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) {
        cell.classList.add("border-cell");
        boardEl.appendChild(cell);
        continue;
      }

      const entity = entityAt(x, y);
      if (entity) {
        const object = document.createElement("div");
        object.className = `entity ${entity.name.toLowerCase()}-entity`;
        if (entity.name === "WALL") {
          object.setAttribute("aria-label", "Wall");
        } else if (entity.name === "ROCK") {
          object.textContent = "◆";
          object.setAttribute("aria-label", "Rock");
        } else if (entity.name === "CAKE") {
          object.textContent = "🎂";
          object.setAttribute("aria-label", "Cake");
        }
        cell.appendChild(object);
      }

      const word = wordAt(x, y);
      if (word) {
        const tile = document.createElement("div");
        tile.className = `word ${word.text === "IS" ? "verb" : ["YOU", "STOP", "PUSH", "WIN"].includes(word.text) ? "property" : "noun"}`;
        tile.textContent = word.text;
        cell.appendChild(tile);
      }

      if (player.x === x && player.y === y) {
        const rat = document.createElement("img");
        rat.className = "entity player rat-sprite";
        rat.src = "assets/rat.svg";
        rat.alt = "Rat";
        cell.appendChild(rat);
      }

      boardEl.appendChild(cell);
    }
  }
}

function winLevel() {
  if (completed) return;
  completed = true;
  say("Level complete!");
  if (levelIndex < levels.length - 1) {
    window.setTimeout(() => makeLevel(levelIndex + 1), 700);
  } else {
    $("gameWrap").classList.add("hidden");
    $("complete").classList.remove("hidden");
  }
}

function undo() {
  if (completed) return;
  if (history.length) {
    restoreState(history.pop());
    say("Move undone.");
  } else {
    say("There are no moves to undo.");
  }
}

const keyDirections = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0]
};

document.addEventListener("keydown", (event) => {
  if (keyDirections[event.key]) {
    event.preventDefault();
    move(...keyDirections[event.key]);
  }
  if (event.key.toLowerCase() === "z") undo();
});

document.querySelectorAll(".move").forEach((button) => {
  button.addEventListener("click", () => {
    const directions = {
      up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]
    };
    move(...directions[button.dataset.dir]);
  });
});

$("undoBtn").addEventListener("click", undo);
$("restartBtn").addEventListener("click", () => {
  if (!$("gameWrap").classList.contains("hidden")) makeLevel(levelIndex);
});
$("startBtn").addEventListener("click", () => {
  $("intro").classList.add("hidden");
  $("gameWrap").classList.remove("hidden");
  makeLevel(0);
});
$("playAgainBtn").addEventListener("click", () => {
  $("complete").classList.add("hidden");
  $("gameWrap").classList.remove("hidden");
  makeLevel(0);
});
