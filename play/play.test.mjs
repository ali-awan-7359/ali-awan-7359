import assert from "node:assert/strict";
import test from "node:test";
import { apply } from "./play.mjs";
import { move, movesToWin, START } from "./puzzle.mjs";

const BEST = "d3d2 c3d3 b3c3 b2b3 d1b2 d2d1 d3d2 c4d3 c3c4 d4c3 c4d4 b2c4 c4d6 d6c4 c4b6 b6c4 c4b2 d3c4 b2d3 c3b2 b4c3 d3b4 b4c6 c6b4 b4a6".split(" ");
const fresh = () => ({ lens: { colour: "green", by: "a" }, moves: [], goats: [] });

test("the shortest win is 25 moves, and playing it starts a new game", () => {
  assert.equal(movesToWin(START), 25);
  const state = fresh();
  for (const m of BEST) apply(state, [null, "puzzle", m], "ali");
  assert.deepEqual([state.moves.length, state.solved], [0, { count: 1, moves: 25, by: "ali" }]);
});

test("bad, stale and unknown commands change nothing", () => {
  for (const command of [["puzzle", "a1a2"], ["puzzle", "zzzz"], ["puzzle", "undo"], ["puzzle", "d3d2x"], ["eye", "pink"], ["lens", "pink"]]) {
    const state = fresh();
    apply(state, [null, ...command], "x");
    assert.deepEqual(state, fresh());
  }
});

test("the road keeps the newest 12 goats, one each", () => {
  const state = fresh();
  for (let i = 0; i < 15; i++) apply(state, [null, "goat"], `v${i}`);
  apply(state, [null, "goat"], "v5");
  assert.equal(state.goats.length, 12);
  assert.equal(state.goats.at(-1), "v5");
  assert.equal(new Set(state.goats).size, 12);
});

test("the lens changes colour, and links that still say eye work", () => {
  for (const game of ["lens", "eye"]) {
    const state = fresh();
    apply(state, [null, game, "blue"], "v");
    assert.deepEqual(state.lens, { colour: "blue", by: "v" });
  }
});
