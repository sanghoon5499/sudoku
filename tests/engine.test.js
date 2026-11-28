const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DIFFICULTIES,
  countSolutions,
  generatePuzzle,
  getPeers,
  isComplete,
  isValidSolution,
} = require("../engine.js");

test("generated puzzles have one solution at every difficulty", () => {
  for (const [difficulty, config] of Object.entries(DIFFICULTIES)) {
    const { puzzle, solution } = generatePuzzle(difficulty);
    const clueCount = puzzle.filter(Boolean).length;

    assert.equal(puzzle.length, 81);
    assert.equal(solution.length, 81);
    assert.equal(isValidSolution(solution), true);
    assert.equal(countSolutions(puzzle), 1);
    assert.ok(clueCount >= config.clues);
    assert.ok(clueCount <= config.clues + 4);

    puzzle.forEach((value, index) => {
      if (value !== 0) assert.equal(value, solution[index]);
    });
  }
});

test("a cell has twenty unique peers", () => {
  const peers = getPeers(40);
  assert.equal(peers.length, 20);
  assert.equal(new Set(peers).size, 20);
  assert.equal(peers.includes(40), false);
});

test("completion requires every value to match", () => {
  const { puzzle, solution } = generatePuzzle("easy");
  assert.equal(isComplete(solution, solution), true);
  assert.equal(isComplete(puzzle, solution), false);
});
