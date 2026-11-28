(function attachSudokuEngine(root, factory) {
  const engine = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = engine;
  }

  if (root) {
    root.SudokuEngine = engine;
  }
})(typeof globalThis === "undefined" ? this : globalThis, function createEngine() {
  const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const DIFFICULTIES = {
    easy: { label: "Easy", clues: 42 },
    medium: { label: "Medium", clues: 36 },
    hard: { label: "Hard", clues: 32 },
    expert: { label: "Expert", clues: 29 },
    master: { label: "Master", clues: 26 },
    extreme: { label: "Extreme", clues: 24 },
  };

  function shuffle(values) {
    const copy = [...values];

    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }

    return copy;
  }

  function createSolvedBoard() {
    const groups = [0, 1, 2];
    const rows = shuffle(groups).flatMap((band) =>
      shuffle(groups).map((row) => band * 3 + row),
    );
    const columns = shuffle(groups).flatMap((stack) =>
      shuffle(groups).map((column) => stack * 3 + column),
    );
    const numbers = shuffle(DIGITS);
    const pattern = (row, column) =>
      (row * 3 + Math.floor(row / 3) + column) % 9;

    return rows.flatMap((row) =>
      columns.map((column) => numbers[pattern(row, column)]),
    );
  }

  function getPeers(index) {
    const row = Math.floor(index / 9);
    const column = index % 9;
    const boxRow = Math.floor(row / 3) * 3;
    const boxColumn = Math.floor(column / 3) * 3;
    const peers = new Set();

    for (let offset = 0; offset < 9; offset += 1) {
      peers.add(row * 9 + offset);
      peers.add(offset * 9 + column);
    }

    for (let peerRow = boxRow; peerRow < boxRow + 3; peerRow += 1) {
      for (
        let peerColumn = boxColumn;
        peerColumn < boxColumn + 3;
        peerColumn += 1
      ) {
        peers.add(peerRow * 9 + peerColumn);
      }
    }

    peers.delete(index);
    return [...peers];
  }

  function getCandidates(board, index) {
    if (board[index] !== 0) return [];

    const used = new Set(getPeers(index).map((peerIndex) => board[peerIndex]));
    return DIGITS.filter((digit) => !used.has(digit));
  }

  function countSolutions(board, limit = 2) {
    const grid = [...board];
    let solutions = 0;

    function search() {
      if (solutions >= limit) return;

      let targetIndex = -1;
      let targetCandidates = null;

      for (let index = 0; index < grid.length; index += 1) {
        if (grid[index] !== 0) continue;

        const candidates = getCandidates(grid, index);
        if (candidates.length === 0) return;

        if (
          targetCandidates === null ||
          candidates.length < targetCandidates.length
        ) {
          targetIndex = index;
          targetCandidates = candidates;
          if (candidates.length === 1) break;
        }
      }

      if (targetIndex === -1) {
        solutions += 1;
        return;
      }

      for (const candidate of targetCandidates) {
        grid[targetIndex] = candidate;
        search();
        grid[targetIndex] = 0;
        if (solutions >= limit) return;
      }
    }

    search();
    return solutions;
  }

  function createPuzzle(targetClues) {
    const solution = createSolvedBoard();
    const puzzle = [...solution];
    let clueCount = 81;

    for (const index of shuffle([...Array(81).keys()])) {
      if (clueCount <= targetClues) break;

      const previousValue = puzzle[index];
      puzzle[index] = 0;

      if (countSolutions(puzzle) === 1) {
        clueCount -= 1;
      } else {
        puzzle[index] = previousValue;
      }
    }

    return { puzzle, solution };
  }

  function generatePuzzle(difficulty = "easy") {
    const selectedDifficulty = DIFFICULTIES[difficulty] ? difficulty : "easy";
    const targetClues = DIFFICULTIES[selectedDifficulty].clues;
    let bestResult = null;

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const result = createPuzzle(targetClues);
      const clueCount = result.puzzle.filter(Boolean).length;

      if (
        bestResult === null ||
        clueCount < bestResult.puzzle.filter(Boolean).length
      ) {
        bestResult = result;
      }

      if (clueCount === targetClues) break;
    }

    return {
      ...bestResult,
      difficulty: selectedDifficulty,
    };
  }

  function isComplete(values, solution) {
    return values.every((value, index) => value === solution[index]);
  }

  function isValidSolution(board) {
    if (!Array.isArray(board) || board.length !== 81) return false;

    const groups = [];
    for (let index = 0; index < 9; index += 1) {
      groups.push(board.slice(index * 9, index * 9 + 9));
      groups.push(board.filter((_, cellIndex) => cellIndex % 9 === index));
    }

    for (let boxRow = 0; boxRow < 3; boxRow += 1) {
      for (let boxColumn = 0; boxColumn < 3; boxColumn += 1) {
        const box = [];
        for (let row = 0; row < 3; row += 1) {
          for (let column = 0; column < 3; column += 1) {
            box.push(board[(boxRow * 3 + row) * 9 + boxColumn * 3 + column]);
          }
        }
        groups.push(box);
      }
    }

    return groups.every(
      (group) => group.length === 9 && new Set(group).size === 9,
    );
  }

  return {
    DIFFICULTIES,
    countSolutions,
    generatePuzzle,
    getCandidates,
    getPeers,
    isComplete,
    isValidSolution,
  };
});
