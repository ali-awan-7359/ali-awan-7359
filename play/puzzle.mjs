// Rules from github.com/ali-awan-7359/4PawnPuzzle.
// Rank 5 is missing, and so are a1, b1 and c1, so only the knight can reach the pawns.

export const COLS = 4;
export const ROWS = 6;

export const START = [
  "bp", "bp", "bp", "bp",
  null, null, null, null,
  "wb", "wb", "wb", "wb",
  "wr", "wr", "wr", "wr",
  "wp", "wp", "wp", null,
  null, null, null, "wn",
];

export function cell(name) {
  return (ROWS - Number(name[1])) * COLS + "abcd".indexOf(name[0]);
}

export function squareName(i) {
  return "abcd"[i % COLS] + (ROWS - Math.floor(i / COLS));
}

export function isGap(i) {
  const row = Math.floor(i / COLS);
  return row === 1 || (row === 5 && i % COLS < 3);
}

const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KNIGHT = [[2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];

export function legalMoves(board, from) {
  const piece = board[from];
  if (!piece || piece[0] !== "w") return [];
  const row = Math.floor(from / COLS);
  const col = from % COLS;
  const moves = [];

  const at = (dr, dc) => {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return -1;
    const i = r * COLS + c;
    return isGap(i) ? -1 : i;
  };

  if (piece === "wn") {
    for (const [dr, dc] of KNIGHT) {
      const i = at(dr, dc);
      if (i >= 0 && board[i]?.[0] !== "w") moves.push(i);
    }
  } else if (piece === "wp") {
    const ahead = at(-1, 0);
    if (ahead >= 0 && !board[ahead]) moves.push(ahead);
    for (const dc of [-1, 1]) {
      const i = at(-1, dc);
      if (i >= 0 && board[i] === "bp") moves.push(i);
    }
  } else {
    for (const [dr, dc] of piece === "wb" ? DIAGONAL : STRAIGHT) {
      for (let step = 1;; step++) {
        const i = at(dr * step, dc * step);
        if (i < 0 || board[i]?.[0] === "w") break;
        moves.push(i);
        if (board[i]) break;
      }
    }
  }
  return moves;
}

export function move(board, from, to) {
  const next = [...board];
  next[to] = next[from];
  next[from] = null;
  return next;
}

export const pawnsLeft = (board) => board.filter((p) => p === "bp").length;

/** Fewest moves to capture every pawn, or null if it can no longer be done. */
export function movesToWin(start) {
  const key = (board) => board.map((p) => (p ? "pbrwn"["bp wb wr wp wn".split(" ").indexOf(p)] : ".")).join("");
  const seen = new Set([key(start)]);
  let wave = [start];
  for (let depth = 0; wave.length; depth++) {
    const next = [];
    for (const board of wave) {
      if (!pawnsLeft(board)) return depth;
      for (let from = 0; from < board.length; from++) {
        for (const to of legalMoves(board, from)) {
          const after = move(board, from, to);
          const k = key(after);
          if (!seen.has(k)) seen.add(k), next.push(after);
        }
      }
    }
    wave = next;
  }
  return null;
}
