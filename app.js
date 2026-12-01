const STORAGE_KEY = "sudoku-active-game-v1";
const engine = window.SudokuEngine;

const board = document.querySelector("#sudoku-board");
const difficultySelect = document.querySelector("#difficulty-select");
const mistakeCount = document.querySelector("#mistake-count");
const timer = document.querySelector("#game-timer");
const eraseButton = document.querySelector("#erase-button");
const notesButton = document.querySelector("#notes-button");
const notesState = document.querySelector("#notes-state");
const newGameButton = document.querySelector("#new-game-button");
const completionOverlay = document.querySelector("#completion-overlay");
const completionSummary = document.querySelector("#completion-summary");
const completionNewGame = document.querySelector("#completion-new-game");
const gameStatus = document.querySelector("#game-status");
const numberButtons = [...document.querySelectorAll("[data-number]")];

let state;
let timerInterval;
let lastSavedSecond = -1;

function createEmptyNotes() {
  return Array.from({ length: 81 }, () => []);
}

function getCellHighlightValues(game, index) {
  const value = game.values[index];
  return value === 0 ? [] : [value];
}

function createNewState(difficulty) {
  const generated = engine.generatePuzzle(difficulty);
  const firstEmptyCell = generated.puzzle.findIndex((value) => value === 0);

  return {
    difficulty: generated.difficulty,
    puzzle: generated.puzzle,
    solution: generated.solution,
    values: [...generated.puzzle],
    notes: createEmptyNotes(),
    selectedIndex: firstEmptyCell,
    highlightAnchorIndex: null,
    highlightedValues: [],
    mistakes: 0,
    notesMode: false,
    elapsedSeconds: 0,
    timerStartedAt: Date.now(),
    completed: false,
  };
}

function isSavedGameValid(saved) {
  const isBoard = (values, allowZero) =>
    Array.isArray(values) &&
    values.length === 81 &&
    values.every(
      (value) =>
        Number.isInteger(value) &&
        value >= (allowZero ? 0 : 1) &&
        value <= 9,
    );
  const hasValidNotes =
    Array.isArray(saved?.notes) &&
    saved.notes.length === 81 &&
    saved.notes.every(
      (notes) =>
        Array.isArray(notes) &&
        new Set(notes).size === notes.length &&
        notes.every((note) => Number.isInteger(note) && note >= 1 && note <= 9),
    );

  return (
    saved &&
    engine.DIFFICULTIES[saved.difficulty] &&
    isBoard(saved.puzzle, true) &&
    isBoard(saved.solution, false) &&
    engine.isValidSolution(saved.solution) &&
    isBoard(saved.values, true) &&
    saved.puzzle.every(
      (value, index) => value === 0 || saved.values[index] === value,
    ) &&
    hasValidNotes &&
    Number.isInteger(saved.mistakes) &&
    saved.mistakes >= 0 &&
    Number.isInteger(saved.elapsedSeconds) &&
    saved.elapsedSeconds >= 0
  );
}

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!isSavedGameValid(saved)) return null;

    const firstEmptyCell = saved.puzzle.findIndex((value) => value === 0);
    const selectedIndex =
      Number.isInteger(saved.selectedIndex) &&
      saved.selectedIndex >= 0 &&
      saved.selectedIndex < 81
        ? saved.selectedIndex
        : Math.max(firstEmptyCell, 0);
    const savedAnchorIndex =
      Number.isInteger(saved.highlightAnchorIndex) &&
      saved.highlightAnchorIndex >= 0 &&
      saved.highlightAnchorIndex < 81
        ? saved.highlightAnchorIndex
        : null;
    const savedHighlights = Array.isArray(saved.highlightedValues)
      ? [...new Set(saved.highlightedValues)].filter(
          (value) => Number.isInteger(value) && value >= 1 && value <= 9,
        )
      : [];
    const hasSavedHighlightContext =
      savedAnchorIndex !== null && savedHighlights.length > 0;
    const fallbackAnchorIndex =
      saved.values[selectedIndex] !== 0 ? selectedIndex : null;
    const highlightAnchorIndex = hasSavedHighlightContext
      ? savedAnchorIndex
      : fallbackAnchorIndex;

    return {
      ...saved,
      selectedIndex,
      highlightAnchorIndex,
      highlightedValues: hasSavedHighlightContext
        ? savedHighlights
        : fallbackAnchorIndex === null
          ? []
          : [saved.values[fallbackAnchorIndex]],
      notesMode: Boolean(saved.notesMode),
      completed: Boolean(saved.completed),
      timerStartedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

function getElapsedSeconds() {
  if (state.completed) return state.elapsedSeconds;

  return (
    state.elapsedSeconds +
    Math.floor((Date.now() - state.timerStartedAt) / 1000)
  );
}

function saveGame() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...state,
      elapsedSeconds: getElapsedSeconds(),
      timerStartedAt: undefined,
    }),
  );
}

function formatTime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  return hours > 0 ? `${String(hours).padStart(2, "0")}:${clock}` : clock;
}

function updateTimer() {
  const elapsedSeconds = getElapsedSeconds();
  const formattedTime = formatTime(elapsedSeconds);
  timer.textContent = formattedTime;
  timer.dateTime = `PT${elapsedSeconds}S`;

  if (!state.completed && elapsedSeconds !== lastSavedSecond) {
    lastSavedSecond = elapsedSeconds;
    saveGame();
  }
}

function startTimer() {
  clearInterval(timerInterval);
  updateTimer();
  if (!state.completed) timerInterval = setInterval(updateTimer, 250);
}

function sharesGroup(firstIndex, secondIndex) {
  return engine.getPeers(secondIndex).includes(firstIndex);
}

function isConflict(index) {
  const value = state.values[index];
  if (value === 0) return false;

  return engine
    .getPeers(index)
    .some((peerIndex) => state.values[peerIndex] === value);
}

function createNotesElement(notes) {
  const notesGrid = document.createElement("span");
  notesGrid.className = "cell-notes";

  for (let digit = 1; digit <= 9; digit += 1) {
    const note = document.createElement("span");
    note.textContent = notes.includes(digit) ? String(digit) : "";
    notesGrid.append(note);
  }

  return notesGrid;
}

function describeCell(index) {
  const row = Math.floor(index / 9) + 1;
  const column = (index % 9) + 1;
  const value = state.values[index];
  const notes = state.notes[index];
  let contents = ", empty";

  if (value !== 0) {
    contents = `, ${value}`;
    if (state.puzzle[index] === 0 && value !== state.solution[index]) {
      contents += ", incorrect";
    }
  } else if (notes.length > 0) {
    contents = `, notes ${notes.join(", ")}`;
  }

  return `Row ${row}, column ${column}${contents}`;
}

function renderBoard() {
  const highlightedValues = state.highlightedValues;
  const highlightAnchorIndex = state.highlightAnchorIndex;

  board.querySelectorAll(".sudoku-cell").forEach((cell, index) => {
    const value = state.values[index];
    const isGiven = state.puzzle[index] !== 0;
    const isSelected = index === state.selectedIndex;
    const isRelated =
      !isSelected &&
      highlightAnchorIndex !== null &&
      sharesGroup(index, highlightAnchorIndex);
    const isMatching =
      !isSelected && value !== 0 && highlightedValues.includes(value);
    const isMistake =
      !isGiven && value !== 0 && value !== state.solution[index];

    cell.replaceChildren();
    if (value !== 0) {
      cell.textContent = String(value);
    } else if (state.notes[index].length > 0) {
      cell.append(createNotesElement(state.notes[index]));
    }

    cell.classList.toggle("is-given", isGiven);
    cell.classList.toggle("is-user-entered", !isGiven && value !== 0);
    cell.classList.toggle("is-selected", isSelected);
    cell.classList.toggle("is-related", isRelated);
    cell.classList.toggle("is-matching", isMatching);
    cell.classList.toggle("is-mistake", isMistake || isConflict(index));
    cell.setAttribute("aria-selected", String(isSelected));
    cell.setAttribute("aria-label", describeCell(index));
    cell.tabIndex = isSelected ? 0 : -1;
  });
}

function renderControls() {
  difficultySelect.value = state.difficulty;
  mistakeCount.textContent = String(state.mistakes);
  notesButton.classList.toggle("is-active", state.notesMode);
  notesButton.setAttribute("aria-pressed", String(state.notesMode));
  notesState.textContent = state.notesMode ? "On" : "Off";
  eraseButton.disabled = state.completed;
  notesButton.disabled = state.completed;

  numberButtons.forEach((button) => {
    const value = Number(button.dataset.number);
    const completedCount = state.values.filter(
      (cellValue, index) =>
        cellValue === value && cellValue === state.solution[index],
    ).length;
    button.disabled = state.completed || completedCount === 9;
    button.classList.toggle("is-complete", completedCount === 9);
  });
}

function render() {
  renderBoard();
  renderControls();
  updateTimer();
}

function createBoard() {
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < 81; index += 1) {
    const row = Math.floor(index / 9);
    const column = index % 9;
    const cell = document.createElement("button");

    cell.type = "button";
    cell.className = "sudoku-cell";
    cell.dataset.index = String(index);
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-rowindex", String(row + 1));
    cell.setAttribute("aria-colindex", String(column + 1));

    if (column === 2 || column === 5) cell.classList.add("box-right");
    if (row === 2 || row === 5) cell.classList.add("box-bottom");
    if (column === 8) cell.classList.add("last-column");
    if (row === 8) cell.classList.add("last-row");

    cell.addEventListener("click", () => selectCell(index));
    fragment.append(cell);
  }

  board.append(fragment);
}

function selectCell(index, moveFocus = false) {
  const selectedHighlights = getCellHighlightValues(state, index);

  state.selectedIndex = index;
  if (selectedHighlights.length > 0) {
    state.highlightAnchorIndex = index;
    state.highlightedValues = selectedHighlights;
  }
  renderBoard();
  saveGame();

  if (moveFocus) {
    board.querySelector(`[data-index="${index}"]`).focus();
  }
}

function removePeerNotes(index, value) {
  for (const peerIndex of engine.getPeers(index)) {
    state.notes[peerIndex] = state.notes[peerIndex].filter(
      (note) => note !== value,
    );
  }
}

function checkCompletion() {
  if (!engine.isComplete(state.values, state.solution)) return;

  state.elapsedSeconds = getElapsedSeconds();
  state.completed = true;
  clearInterval(timerInterval);
  saveGame();
  render();

  completionSummary.textContent = `${formatTime(state.elapsedSeconds)} · ${state.mistakes} ${state.mistakes === 1 ? "mistake" : "mistakes"}`;
  completionOverlay.hidden = false;
  completionNewGame.focus();
  gameStatus.textContent = "Puzzle complete";
}

function enterNumber(value) {
  if (state.completed || state.puzzle[state.selectedIndex] !== 0) return;

  const index = state.selectedIndex;

  if (state.notesMode) {
    if (state.values[index] !== 0) return;

    const notes = state.notes[index];
    state.notes[index] = notes.includes(value)
      ? notes.filter((note) => note !== value)
      : [...notes, value].sort();
    gameStatus.textContent = `Note ${value} ${notes.includes(value) ? "removed" : "added"}`;
  } else {
    const previousValue = state.values[index];
    state.values[index] = previousValue === value ? 0 : value;
    state.notes[index] = [];
    if (state.values[index] !== 0) {
      state.highlightAnchorIndex = index;
      state.highlightedValues = [state.values[index]];
    }

    if (state.values[index] !== 0 && state.values[index] !== state.solution[index]) {
      state.mistakes += 1;
      gameStatus.textContent = `Mistake ${state.mistakes}`;
    } else if (state.values[index] === state.solution[index]) {
      removePeerNotes(index, value);
      gameStatus.textContent = `${value} entered`;
    }
  }

  saveGame();
  render();
  checkCompletion();
}

function eraseSelectedCell() {
  const index = state.selectedIndex;
  if (
    state.completed ||
    state.puzzle[index] !== 0 ||
    (state.values[index] === 0 && state.notes[index].length === 0)
  ) {
    return;
  }

  state.values[index] = 0;
  state.notes[index] = [];
  gameStatus.textContent = "Cell erased";
  saveGame();
  render();
}

function toggleNotes() {
  if (state.completed) return;
  state.notesMode = !state.notesMode;
  gameStatus.textContent = `Notes ${state.notesMode ? "on" : "off"}`;
  saveGame();
  renderControls();
}

function moveSelection(key) {
  const row = Math.floor(state.selectedIndex / 9);
  const column = state.selectedIndex % 9;
  let nextIndex = state.selectedIndex;

  if (key === "ArrowLeft" && column > 0) nextIndex -= 1;
  if (key === "ArrowRight" && column < 8) nextIndex += 1;
  if (key === "ArrowUp" && row > 0) nextIndex -= 9;
  if (key === "ArrowDown" && row < 8) nextIndex += 9;

  selectCell(nextIndex, true);
}

function startNewGame(difficulty = state.difficulty) {
  state = createNewState(difficulty);
  lastSavedSecond = -1;
  completionOverlay.hidden = true;
  gameStatus.textContent = `New ${engine.DIFFICULTIES[state.difficulty].label} puzzle started`;
  saveGame();
  render();
  startTimer();
}

numberButtons.forEach((button) => {
  button.addEventListener("click", () => enterNumber(Number(button.dataset.number)));
});

eraseButton.addEventListener("click", eraseSelectedCell);
notesButton.addEventListener("click", toggleNotes);
newGameButton.addEventListener("click", () => startNewGame());
completionNewGame.addEventListener("click", () => startNewGame());
difficultySelect.addEventListener("change", (event) => startNewGame(event.target.value));

document.addEventListener("keydown", (event) => {
  if (
    completionOverlay.hidden === false ||
    event.target instanceof HTMLSelectElement
  ) {
    return;
  }

  if (/^[1-9]$/.test(event.key)) {
    enterNumber(Number(event.key));
    return;
  }

  if (["Backspace", "Delete", "0"].includes(event.key)) {
    event.preventDefault();
    eraseSelectedCell();
    return;
  }

  if (event.key.toLowerCase() === "e") {
    event.preventDefault();
    toggleNotes();
    return;
  }

  if (event.key.startsWith("Arrow")) {
    event.preventDefault();
    moveSelection(event.key);
  }
});

state = loadGame() || createNewState("easy");
createBoard();
render();
startTimer();

if (state.completed) {
  completionSummary.textContent = `${formatTime(state.elapsedSeconds)} · ${state.mistakes} ${state.mistakes === 1 ? "mistake" : "mistakes"}`;
  completionOverlay.hidden = false;
}
