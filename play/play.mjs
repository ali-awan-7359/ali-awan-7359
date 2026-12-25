// Visitors play by opening issues. This reads the open ones, updates the profile and replies.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { cell, COLS, isGap, legalMoves, move, movesToWin, pawnsLeft, ROWS, squareName, START } from "./puzzle.mjs";

const REPO = "ali-awan-7359/ali-awan-7359";
const PROFILE = "https://github.com/ali-awan-7359";
const EYES = ["green", "blue", "hazel", "brown"];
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
  if (game === "eye") {
    if (!EYES.includes(value)) return "I only come in green, blue, hazel and brown.";
    state.eye = { colour: value, by: login };
    return `My eye is ${value} now, and your name is under it.`;
  }
  if (game === "goat") {
    state.goats = [...state.goats.filter((name) => name !== login), login].slice(-GOATS);
    return "Your goat is on the Karakoram Highway. It stays until 12 newer goats turn up.";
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

function eyeSection({ eye }) {
  const buttons = EYES.map((c) => `<a href="${link(`eye: ${c}`)}"><img src="assets/iris-${c}.svg" width="56" height="56" alt="Make it ${c}"></a>`).join("&nbsp;&nbsp;");
  return `<a href="https://ali-awan.vercel.app"><img src="assets/eye-${eye.colour}.svg" width="100%" alt="Muhammad Ali Awan, full-stack software engineer. An eye opens, and you fall through its pupil into the Karakoram mountains."></a>

<p align="center">My eye is ${eye.colour} because ${person(eye.by)} picked it. Pick another:</p>
<p align="center">${buttons}</p>`;
}

function puzzleSection({ moves, solved }) {
  const board = boardAfter(moves);
  const legal = board.flatMap((_, from) => legalMoves(board, from).map((to) => ({ from, to })));
  const side = `<img src="assets/board/side.svg" width="28%" align="top" alt="">`;
  const rows = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => {
      const i = r * COLS + c;
      if (isGap(i)) return `<img src="assets/board/gap.svg" width="11%" align="top" alt="">`;
      const here = legal.filter(({ to }) => to === i);
      const name = `${(r + c) % 2 ? "dark" : "light"}-${board[i] ?? "empty"}${here.length ? "-go" : ""}`;
      const image = `<img src="assets/board/${name}.svg" width="11%" align="top" alt="${squareName(i)}">`;
      if (!here.length) return image;
      const href = here.length === 1 ? link(`puzzle: ${squareName(here[0].from)}${squareName(i)}`) : "#pick-a-move";
      return `<a href="${href}">${image}</a>`;
    }).join(""),
  ).map((row) => side + row + side).join("<br>\n");

  const options = legal.map(({ from, to }) =>
    `<a href="${link(`puzzle: ${squareName(from)}${squareName(to)}`)}">${PIECES[board[from]]} ${squareName(from)} to ${squareName(to)}</a>`);
  const best = movesToWin(board);
  const left = pawnsLeft(board);
  const last = moves.at(-1);
  const top = draw("top", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 300"><style>.n{transform-origin:1090px 120px;animation:n 2.6s ease-in-out infinite}@keyframes n{50%{transform:scale(1.07)}}@media (prefers-reduced-motion:reduce){.n{animation:none}}</style><path d="M0 300V20Q0 0 20 0H1260Q1280 0 1280 20V300Z" fill="#050505"/>${
    words("Your move", 56, 138, 118, { weight: 700 })}${
    words("One game, shared by everyone who visits.", 62, 194, 27)}${
    words("Click a green marker, then press Create.", 62, 230, 27, { fill: "#a5dabb" })}<g class="n">${
    words(best === null ? "?" : String(best), 1224, 150, 150, { weight: 700, fill: "#a5dabb", end: true })}</g>${
    words(best === null ? "Stuck. Undo or restart." : best === 1 ? "move from winning" : "moves from winning", 1224, 194, 25, { end: true })}</svg>`);
  const news = [
    last ? `${last[2]} moved last, ${last[0]} to ${last[1]}.` : "Nobody has moved yet.",
    `${left} ${left === 1 ? "pawn" : "pawns"} left.`,
    solved ? `Solved ${solved.count} ${solved.count === 1 ? "time" : "times"}.` : "",
  ].join(" ");
  const bottom = draw("bottom", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 120"><path d="M0 0H1280V100Q1280 120 1260 120H20Q0 120 0 100Z" fill="#050505"/>${
    words(news, 62, 74, 25)}${words("Only the knight can jump the gap.", 1224, 74, 25, { fill: "#a5dabb", end: true })}</svg>`);

  return `<p align="center"><img src="${top}" width="100%" align="top" alt="Your move. ${best === null ? "It can't be won from here" : `${best} moves from winning`}."><br>
${rows}<br>
<img src="${bottom}" width="100%" align="top" alt="${news}"></p>

<p align="center" id="pick-a-move">${options.join(" · ")}</p>
<p align="center">${moves.length ? `<a href="${link("puzzle: undo")}">Undo the last move</a> · <a href="${link("puzzle: restart")}">Restart</a> · ` : ""}<a href="https://4pawnpuzzle.vercel.app">Play it alone</a></p>`;
}

function drawRoad(state) {
  const goats = state.goats.map((login, n) => {
    const x = 120 + (n % 6) * 208;
    const y = n < 6 ? 44 : 276;
    const label = login.length > 15 ? `${login.slice(0, 14)}…` : login;
    return `<g transform="translate(${x} ${y})"><g class="graze" style="animation-delay:-${(n * 1.3).toFixed(1)}s"><use href="#goat" transform="rotate(${n % 2 ? 70 : -75}) scale(1.5)"/></g><text y="40"${x > 1050 ? ' class="night"' : ""}>${label}</text></g>`;
  }).join("");
  const count = state.goats.length;
  const title = `<rect y="-170" width="1280" height="170" fill="#050505"/>${
    words("Leave a goat", 56, -64, 96, { weight: 700 })}${
    words("It stands by the Karakoram Highway with your name on it.", 62, -22, 25, { fill: "#a5dabb" })}${
    words(`${count} of ${GOATS} here`, 1224, -64, 40, { end: true })}`;
  return draw("road", readFileSync(file("play/road.svg"), "utf8").replace("<!--goats-->", goats).replace("<!--title-->", title));
}

const roadSection = (state) => `<a href="https://ali-awan.vercel.app/#work"><img src="${drawRoad(state)}" width="100%" alt="A black Prado driving the Karakoram Highway from Skardu to a snowy Khunjerab Pass, past goats named after visitors"></a>

<p align="center"><a href="${link("goat")}"><img src="assets/link-goat.svg" height="43" alt="Leave your goat"></a></p>`;

export function render(state) {
  let readme = readFileSync(file("README.md"), "utf8");
  for (const [name, html] of Object.entries({ eye: eyeSection(state), puzzle: puzzleSection(state), road: roadSection(state) })) {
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
    const command = /^(?:(eye|puzzle): ?([a-z0-9]{1,8})|(goat))$/i.exec(issue.title.trim().toLowerCase());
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
