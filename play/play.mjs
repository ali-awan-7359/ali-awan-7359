// Visitors play by opening issues. This reads the open ones, updates the profile and replies.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { cell, COLS, isGap, legalMoves, move, movesToWin, pawnsLeft, ROWS, squareName, START } from "./puzzle.mjs";

const REPO = "ali-awan-7359/ali-awan-7359";
const PROFILE = "https://github.com/ali-awan-7359";
const COLOURS = ["green", "blue", "hazel", "brown"];
const PIECES = { wn: "Knight", wb: "Bishop", wr: "Rook", wp: "Pawn" };
const GOATS = 12;
const root = new URL("..", import.meta.url).pathname;
const file = (path) => root + path;

const letters = JSON.parse(readFileSync(file("play/letters.json"), "utf8"));

/** Draws words as shapes, because images on GitHub can't load a font. */
function words(text, x, y, size, { fill = "#fff", weight = 500, end = false } = {}) {
  const track = size * (weight === 700 ? -0.045 : -0.012);
  const shapes = [...text].map((c) => letters[weight][c] ?? letters[weight]["?"]);
  const width = shapes.reduce((sum, [w]) => sum + (w * size) / 100 + track, 0);
  let at = end ? x - width : x;
  const paths = shapes.map(([w, d]) => {
    const path = d && `<path transform="translate(${at.toFixed(1)} ${y}) scale(${size / 100})" d="${d}"/>`;
    at += (w * size) / 100 + track;
    return path;
  });
  return `<g fill="${fill}">${paths.join("")}</g>`;
}

const widthOf = (text, size) => [...text].reduce((sum, c) => sum + ((letters[500][c] ?? letters[500]["?"])[0] * size) / 100 - size * 0.012, 0);
const middle = (text, x, y, size, options) => words(text, x - widthOf(text, size) / 2, y, size, options);

const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);

/** Writes an image under a name taken from its contents, so nobody is shown a cached old one. */
function draw(name, svg) {
  const path = `assets/${name}-${hash(svg)}.svg`;
  for (const old of readdirSync(file("assets"))) if (new RegExp(`^${name}-\\w+\\.svg$`).test(old)) rmSync(file(`assets/${old}`));
  writeFileSync(file(path), svg);
  return path;
}

const boardAfter = (moves) => moves.reduce((board, [from, to]) => move(board, cell(from), cell(to)), START);
const person = (login) => `<a href="https://github.com/${login}">${login}</a>`;

/** Applies one command and returns the reply. Only exact commands get this far, never free text. */
export function apply(state, command, login) {
  const [, game, value = ""] = command;
  // It used to be an eye, and old links still say so.
  if (game === "lens" || game === "eye") {
    if (!COLOURS.includes(value)) return "The lens only comes in green, blue, hazel and brown.";
    state.lens = { colour: value, by: login };
    return `The lens is ${value} now, and your name is under it.`;
  }
  if (game === "goat") {
    state.goats = [...state.goats.filter((name) => name !== login), login].slice(-GOATS);
    return "Thanks for stopping by! A goat with your name on it is in the field now. It stays until 12 newer visitors turn up.";
  }
  if (value === "undo") {
    if (!state.moves.length) return "There's nothing to undo yet.";
    state.moves.pop();
    return "The last move is undone.";
  }
  if (value === "restart") {
    state.moves = [];
    return "The board is back to the start.";
  }
  const from = value.slice(0, 2);
  const to = value.slice(2);
  const board = boardAfter(state.moves);
  if (!/^[a-d][1-6][a-d][1-6]$/.test(value) || !legalMoves(board, cell(from)).includes(cell(to))) {
    return "That move isn't possible any more. Somebody probably moved first, so have another look at the board.";
  }
  state.moves.push([from, to, login]);
  const left = pawnsLeft(boardAfter(state.moves));
  if (left) return `${PIECES[board[cell(from)]]} to ${to}. ${left} ${left === 1 ? "pawn" : "pawns"} left.`;
  state.solved = { count: (state.solved?.count ?? 0) + 1, moves: state.moves.length, by: login };
  state.moves = [];
  return `That was the last pawn. You finished it in ${state.solved.moves} moves, and a new game has started.`;
}

const link = (title) =>
  `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent("Press Create and give it about half a minute. Then refresh my profile.")}`;

/** Said next to every button that opens a form, because nobody expects one. */
const HOW = "GitHub opens a form that's already filled in. Press <b>Create</b>, and it shows up here in about half a minute.";

function lensSection({ lens }) {
  const buttons = COLOURS.map((c) => `<a href="${link(`lens: ${c}`)}"><img src="assets/bead-${c}.svg" width="56" height="56" alt="Make it ${c}"></a>`).join("&nbsp;&nbsp;");
  return `<a href="https://ali-awan.vercel.app/drive"><picture><source media="(prefers-reduced-motion: reduce)" srcset="assets/lens-${lens.colour}-still.webp"><img src="assets/lens-${lens.colour}.webp" width="100%" alt="I'm Ali Awan. I build full-stack web apps, and I once taught a webcam to follow eyes. You go through a camera lens into a mountain valley, past a giant chess board, a wall of text, the long walk to K2, a sentence that won't hold still, a cherry tree growing out of a chess board and a drive through the Karakoram, and end at the moon."></picture></a>

<p align="center">This lens is ${lens.colour} because ${person(lens.by)} picked it. Click a colour to change it for everyone:</p>
<p align="center">${buttons}</p>`;
}

// GitHub links any bare picture to its own file. A named anchor stops that, so only real buttons can be clicked.
const linked = (href, html) => (href ? `<a href="${href}">${html}</a>` : `<a name="board">${html}</a>`);
const inline = (name, type) => `data:image/${type};base64,${readFileSync(file(`play/${name}`)).toString("base64")}`;

// The size of a square's picture. A phone gets three quarters of it, and both are whole pixels, so the squares meet without a seam.
const WIDE = 100, TALL = 125, GAP = 75, PHONE = 0.76;
const image = (name, width = WIDE, height = TALL) => `<image width="${width}" height="${height}" href="${inline(`board/${name}.webp`, "webp")}"/>`;

const STYLE = `<style>.f{animation:f 6s ease-in-out infinite}.h{animation:h 3.2s infinite}.a{animation:a 1.6s ease-in-out infinite}.b{animation:b 1.6s ease-in-out infinite}.d{animation:d .9s .5s}@keyframes f{0%,100%{transform:translateY(1.5px)}50%{transform:translateY(-2.5px)}}@keyframes h{0%,55%,100%{transform:none;animation-timing-function:cubic-bezier(.2,.7,.4,1)}70%{transform:translateY(-8px);animation-timing-function:cubic-bezier(.6,0,.8,.3)}82%{transform:none;animation-timing-function:ease-out}89%{transform:translateY(-2px);animation-timing-function:ease-in}94%{transform:none}}@keyframes a{0%,100%{transform:translateY(-7px)}50%{transform:translateY(5px)}}@keyframes b{0%,100%{opacity:.4}50%{opacity:1}}@keyframes d{0%{transform:none;animation-timing-function:ease-out}30%{transform:translateY(-10px);animation-timing-function:ease-in}60%{transform:none;animation-timing-function:ease-out}76%{transform:translateY(-4px);animation-timing-function:ease-in}100%{transform:none}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;

/** A picture of part of the board, at both sizes. */
function slab(name, width, height, body, alt) {
  const svg = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return `<picture><source media="(max-width: 600px)" srcset="${draw(`${name}s`, svg(PHONE))}"><img src="${draw(name, svg(1))}" align="top" alt="${alt}"></picture>`;
}

/** One square: a stone adrift over the clouds, with whatever stands on it. */
function square(i, { man, movable, target, landed }) {
  const name = squareName(i);
  const pale = (Math.floor(i / COLS) + (i % COLS)) % 2 === 0;
  const colour = target && man ? "#ff6a48" : pale ? "#12805c" : "#a5dabb";
  // Every stone drifts in its own time.
  const drift = `style="animation-duration:${5 + ((i * 7) % 5) * 0.6}s;animation-delay:-${(i * 1.7) % 6}s"`;
  const stone = `x="6" y="33.5" width="88" height="77" rx="2.5"`;
  const lit = movable || target ? `<rect class="b" ${stone} fill="${colour}" fill-opacity=".28" stroke="${colour}" stroke-width="4"/>` : "";
  const arrow = target && !man ? `<path class="a" d="M36 58L50 73L64 58" fill="none" stroke="${colour}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` : "";
  const piece = man ? `<g class="${landed ? "d" : movable ? "h" : ""}"${movable && !landed ? ` style="animation-delay:-${(i * 0.9) % 3.2}s"` : ""}>${image(man)}</g>` : "";
  return slab(name, WIDE, TALL, `${STYLE}${image(`bg-${name}`)}<g class="f" ${drift}>${image(`stone-${name}`)}${lit}${arrow}${piece}</g>`, `${name}${man ? `, ${man[0] === "w" ? "white" : "black"} ${PIECES[`w${man[1]}`].toLowerCase()}` : ""}${movable ? ", can move" : target ? ", can be moved to" : ""}`);
}

const ICONS = {
  undo: `<path d="M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10"/>`,
  restart: `<path d="M19 12a7 7 0 1 1-2.2-5.1M17.5 3v4.5H13"/>`,
  solo: `<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>`,
};

/** A button in one of the three missing squares. */
function control(name, under, label, { on = true, bright = false } = {}) {
  const ink = bright ? "#050505" : "#fff";
  return slab(name, WIDE, TALL, `${STYLE}${image(`bg-${under}`)}<g class="f" style="animation-delay:-${name.length}s" opacity="${on ? 1 : 0.4}"><rect x="8" y="25" width="84" height="80" rx="10" fill="${bright ? "#a5dabb" : "#050505"}" fill-opacity="${bright ? 1 : 0.72}" stroke="#a5dabb" stroke-opacity="${bright ? 0 : 0.45}"/><g transform="translate(32 34) scale(1.5)" fill="none" color="${ink}" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>${middle(label, 50, 92, 15, { fill: ink })}</g>`, label);
}

function puzzleSection({ moves, solved }) {
  const board = boardAfter(moves);
  const legal = board.flatMap((_, from) => legalMoves(board, from).map((to) => ({ from, to })));
  const best = movesToWin(board);
  const left = pawnsLeft(board);
  const last = moves.at(-1);
  const pawns = `${left} ${left === 1 ? "pawn" : "pawns"} left`;
  const news = [
    last ? `${last[2]} moved last, ${last[0]} to ${last[1]}.` : "Nobody has moved yet.",
    solved ? `Solved ${solved.count} ${solved.count === 1 ? "time" : "times"} so far.` : "",
  ].join(" ").trim();
  const top = draw("top", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 250"><rect width="1280" height="250" rx="20" fill="#050505"/>${
    words("Your move", 56, 138, 118, { weight: 700 })}${
    words("One game, shared by everyone who visits. Click a piece that hops, or a square with an arrow.", 62, 198, 27)}${
    words(news, 1224, 124, 25, { fill: "#a5dabb", end: true })}</svg>`);
  // The score sits in the missing row, and the controls in the three missing squares.
  const count = best === null ? "Stuck. Undo or restart." : `${best} ${best === 1 ? "move" : "moves"} from winning`;
  const score = slab("score", WIDE * COLS, GAP, `${STYLE}${image("bg-5", WIDE * COLS, GAP)}<g class="f">${image("chips", WIDE * COLS, GAP)}</g>${middle(count, 200, 38, 25)}${middle(pawns, 200, 62, 18, { fill: "#a5dabb" })}`, `${count}. ${pawns}.`);
  const controls = [
    linked(moves.length && link("puzzle: undo"), control("undo", "a1", "Undo", { on: moves.length > 0 })),
    linked(moves.length && link("puzzle: restart"), control("restart", "b1", "Restart", { on: moves.length > 0 })),
    linked("https://4pawnpuzzle.vercel.app", control("solo", "c1", "Play solo", { bright: true })),
  ].join("");

  const rows = Array.from({ length: ROWS }, (_, r) => {
    const squares = Array.from({ length: COLS }, (_, c) => {
      const i = r * COLS + c;
      if (isGap(i)) return "";
      // One possible move plays it. Several go to the list below.
      const choices = legal.filter(({ from, to }) => from === i || to === i);
      const picture = square(i, {
        man: board[i],
        movable: legal.some(({ from }) => from === i),
        target: legal.some(({ to }) => to === i),
        landed: last && cell(last[1]) === i,
      });
      return linked(choices.length && (choices.length === 1 ? link(`puzzle: ${squareName(choices[0].from)}${squareName(choices[0].to)}`) : "#pick-a-move"), picture);
    }).join("");
    if (!squares) return linked("", score);
    return r === ROWS - 1 ? controls + squares : squares;
  }).join("<br>\n");
  const options = legal.map(({ from, to }) =>
    `<a href="${link(`puzzle: ${squareName(from)}${squareName(to)}`)}">${PIECES[board[from]]} ${squareName(from)} to ${squareName(to)}</a>`);

  return `${linked("", `<img src="${top}" width="100%" alt="Your move. ${news}">`)}

<p align="center">${rows}</p>

<p align="center" id="pick-a-move">Moves you can make: ${options.join(" · ")}</p>
<p align="center">${HOW}</p>`;
}

// Where goats stand in the meadow, from the front row back: x, y of their feet, and size.
const SPOTS = [
  [560, 522, 128], [380, 518, 126], [738, 512, 124],
  [470, 452, 106], [650, 448, 104], [318, 446, 104],
  [560, 392, 86], [396, 388, 84], [716, 382, 82],
  [476, 340, 68], [630, 338, 66], [1100, 320, 62],
];

function drawRoad(state) {
  // The newest goat gets the best spot, and the ones at the back are drawn first.
  const goats = state.goats.toReversed().map((login, n) => {
    const [x, y, size] = SPOTS[n];
    const label = login.length > 15 ? `${login.slice(0, 14)}~` : login;
    const text = 9 + size * 0.075;
    const wide = widthOf(label, text) + 18;
    return `<g transform="translate(${x} ${y})"><ellipse cx="4" cy="-2" rx="${size * 0.3}" ry="${size * 0.06}" fill="#0a1a05" opacity=".45"/><use class="g" style="animation-delay:-${(n * 1.3).toFixed(1)}s" href="#${n % 2 ? "b" : "a"}" transform="translate(${-size / 2} ${-size * 0.86}) scale(${size / 240})"/><rect x="${-wide / 2}" y="${2 + size * 0.02}" width="${wide}" height="${text * 1.55}" rx="${text * 0.78}" fill="#050505" opacity=".82"/>${middle(label, 0, 2 + size * 0.02 + text * 1.13, text)}</g>`;
  }).reverse().join("");
  return draw("road", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 560"><style>.g image{animation:g 5s ease-in-out infinite;animation-delay:inherit;transform-origin:120px 200px}@keyframes g{0%,55%,100%{transform:none}65%,85%{transform:rotate(-5deg) translateY(3px)}}@media (prefers-reduced-motion:reduce){.g image{animation:none}}</style><defs><clipPath id="c"><rect width="1280" height="560" rx="20"/></clipPath><linearGradient id="s" x2="0" y2="1"><stop stop-color="#050505" stop-opacity=".88"/><stop offset="1" stop-color="#050505" stop-opacity="0"/></linearGradient><g id="a"><image width="240" height="240" href="${inline("goat-a.webp", "webp")}"/></g><g id="b"><image width="240" height="240" href="${inline("goat-b.webp", "webp")}"/></g></defs><g clip-path="url(#c)"><image width="1280" height="560" href="${inline("meadow.jpg", "jpeg")}"/><rect width="1280" height="250" fill="url(#s)"/>${goats}${
    words("Say hi", 56, 116, 104, { weight: 700 })}${
    words("Add yourself, and a goat with your name joins the field.", 62, 162, 27, { fill: "#a5dabb" })}${
    words(state.goats.length === 1 ? "1 visitor here" : state.goats.length < GOATS ? `${state.goats.length} visitors here` : `The last ${GOATS} visitors`, 1224, 116, 40, { end: true })}</g></svg>`);
}

const roadSection = (state) => `<a href="${link("goat")}"><img src="${drawRoad(state)}" width="100%" alt="Say hi. Add yourself, and a goat with your name joins the field. Here now: ${state.goats.join(", ")}"></a>

<p align="center"><a href="${link("goat")}"><img src="assets/link-goat.svg" height="43" alt="Add me to the field"></a></p>
<p align="center">This is my guestbook. ${HOW}</p>`;

export function render(state) {
  let readme = readFileSync(file("README.md"), "utf8");
  for (const [name, html] of Object.entries({ lens: lensSection(state), puzzle: puzzleSection(state), road: roadSection(state) })) {
    readme = readme.replace(new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`), (_, a, b) => `${a}\n${html}\n${b}`);
  }
  writeFileSync(file("README.md"), readme);
  writeFileSync(file("play/state.json"), `${JSON.stringify(state, null, 2)}\n`);
}

async function github(path, method = "GET", body) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json" },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
  return response.json();
}

async function main() {
  const state = JSON.parse(readFileSync(file("play/state.json"), "utf8"));
  // Every waiting issue, not just the one that started this run, so a busy moment loses nobody's turn.
  const issues = process.env.GITHUB_TOKEN ? await github("issues?state=open&sort=created&direction=asc&per_page=50") : [];
  const replies = [];
  for (const issue of issues) {
    const command = /^(?:(lens|eye|puzzle): ?([a-z0-9]{1,8})|(goat))$/i.exec(issue.title.trim().toLowerCase());
    if (!command || issue.pull_request) continue;
    const login = issue.user.login.replace(/[^A-Za-z0-9-]/g, "");
    replies.push([issue.number, apply(state, [null, command[1] ?? command[3], command[2]], login)]);
  }
  render(state);
  if (!replies.length) return;

  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "inherit" });
  git("add", "-A");
  try {
    git("diff", "--cached", "--quiet");
  } catch {
    git("commit", "-m", `Play: ${replies.map(([number]) => `#${number}`).join(", ")}`);
    git("pull", "--rebase", "origin", "main");
    git("push", "origin", "HEAD:main");
  }
  for (const [number, reply] of replies) {
    await github(`issues/${number}/comments`, "POST", { body: `${reply}\n\n[Back to my profile](${PROFILE})` });
    await github(`issues/${number}`, "PATCH", { state: "closed" });
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) await main();
