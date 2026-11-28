const samplePuzzle =
  "530070000" +
  "600195000" +
  "098000060" +
  "800060003" +
  "400803001" +
  "700020006" +
  "060000280" +
  "000419005" +
  "000080079";

const board = document.querySelector("#sudoku-board");
let selectedIndex = 40;

function sharesGroup(firstIndex, secondIndex) {
  const firstRow = Math.floor(firstIndex / 9);
  const firstColumn = firstIndex % 9;
  const secondRow = Math.floor(secondIndex / 9);
  const secondColumn = secondIndex % 9;
  const sameBox =
    Math.floor(firstRow / 3) === Math.floor(secondRow / 3) &&
    Math.floor(firstColumn / 3) === Math.floor(secondColumn / 3);

  return firstRow === secondRow || firstColumn === secondColumn || sameBox;
}

function updateSelection() {
  const selectedValue = samplePuzzle[selectedIndex];

  board.querySelectorAll(".sudoku-cell").forEach((cell, index) => {
    const value = samplePuzzle[index];
    cell.classList.toggle("is-selected", index === selectedIndex);
    cell.classList.toggle(
      "is-related",
      index !== selectedIndex && sharesGroup(index, selectedIndex),
    );
    cell.classList.toggle(
      "is-matching",
      index !== selectedIndex && selectedValue !== "0" && value === selectedValue,
    );
    cell.setAttribute("aria-selected", String(index === selectedIndex));
  });
}

function createBoard() {
  const fragment = document.createDocumentFragment();

  [...samplePuzzle].forEach((value, index) => {
    const row = Math.floor(index / 9);
    const column = index % 9;
    const cell = document.createElement("button");

    cell.type = "button";
    cell.className = "sudoku-cell";
    cell.dataset.index = String(index);
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-rowindex", String(row + 1));
    cell.setAttribute("aria-colindex", String(column + 1));
    cell.setAttribute(
      "aria-label",
      `Row ${row + 1}, column ${column + 1}${value === "0" ? ", empty" : `, ${value}`}`,
    );

    if (column === 2 || column === 5) cell.classList.add("box-right");
    if (row === 2 || row === 5) cell.classList.add("box-bottom");
    if (column === 8) cell.classList.add("last-column");
    if (row === 8) cell.classList.add("last-row");

    cell.textContent = value === "0" ? "" : value;
    cell.addEventListener("click", () => {
      selectedIndex = index;
      updateSelection();
    });

    fragment.append(cell);
  });

  board.append(fragment);
  updateSelection();
}

createBoard();
