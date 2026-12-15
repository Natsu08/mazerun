const safeLevelThree = [
  "##########",
  "#o..#....#",
  "#.#.#.##.#",
  "#...#....#",
  "###.#.##.#",
  "#...#....#",
  "#.#.#.#o.#",
  "#...#....#",
  "#o.......#",
  "##########"
];

const levels = [
  {
    name: "Level 1",
    start: { x: 1, y: 1 },
    maze: [
      "##########",
      "#o...#.o.#",
      "#.##.#.#.#",
      "#....#...#",
      "###.#.##.#",
      "#...#....#",
      "#.##.##..#",
      "#....#...#",
      "#o.......#",
      "##########"
    ]
  },
  {
    name: "Level 2",
    start: { x: 1, y: 1 },
    maze: [
      "##########",
      "#o..#....#",
      "#.#.#.##.#",
      "#.#....#.#",
      "#.###.#..#",
      "#...#....#",
      "###.#.#..#",
      "#o..#....#",
      "#....#..o#",
      "##########"
    ]
  },
  {
    name: "Level 3",
    start: { x: 1, y: 1 },
    maze: [
      "##########",
      "#o..#....#",
      "#.#.#.##.#",
      "#...#....#",
      "###.#.##.#",
      "#...#....#",
      "#.#.#.#o.#",
      "#...#....#",
      "#o.......#",
      "##########"
    ]
  }
];

const board = document.getElementById("board");
const scoreEl = document.getElementById("score");
const statusEl = document.getElementById("status");
const levelLabel = document.getElementById("levelLabel");
const startScreen = document.getElementById("startScreen");
const gameScreen = document.getElementById("gameScreen");
const endScreen = document.getElementById("endScreen");
const finalScoreEl = document.getElementById("finalScore");
const bestScoreText = document.getElementById("bestScoreText");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

let maze = [];
let player = { x: 1, y: 1 };
let score = 0;
let totalScore = 0;
let totalPellets = 0;
let collectedPellets = 0;
let currentLevelIndex = 0;
let isPlaying = false;
let portalPairs = [];
let exitPortal = null;
let ghosts = [];
let ghostTimer = null;
const ghostColors = ["#ff5d8f", "#ffb703", "#00b4d8", "#9b5de5"];

function isWalkableCell(x, y) {
  if (y < 0 || y >= maze.length || x < 0 || x >= maze[0].length) {
    return false;
  }

  return maze[y][x] !== "#";
}

function findGhostAt(x, y) {
  return ghosts.find((ghost) => ghost.x === x && ghost.y === y);
}

function createGhosts() {
  const nextGhosts = [];
  const openCells = [];

  for (let y = 0; y < maze.length; y += 1) {
    for (let x = 0; x < maze[y].length; x += 1) {
      if (maze[y][x] === "#") continue;
      if (x === player.x && y === player.y) continue;
      if (portalPairs.some(([first, second]) => (first.x === x && first.y === y) || (second.x === x && second.y === y))) {
        continue;
      }
      if (exitPortal && exitPortal.x === x && exitPortal.y === y) continue;
      openCells.push({ x, y });
    }
  }

  const ghostCount = Math.min(3, Math.max(2, Math.ceil((currentLevelIndex + 1) / 2)));

  while (nextGhosts.length < ghostCount && openCells.length > 0) {
    const index = Math.floor(Math.random() * openCells.length);
    const cell = openCells.splice(index, 1)[0];
    nextGhosts.push({
      x: cell.x,
      y: cell.y,
      color: ghostColors[nextGhosts.length % ghostColors.length]
    });
  }

  ghosts = nextGhosts;
}

function startGhostLoop() {
  if (ghostTimer) {
    clearInterval(ghostTimer);
  }

  ghostTimer = setInterval(() => {
    if (!isPlaying) return;

    for (const ghost of ghosts) {
      let bestMove = null;
      let bestDistance = Number.POSITIVE_INFINITY;

      const directions = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ];

      for (const [dx, dy] of directions) {
        const nextX = ghost.x + dx;
        const nextY = ghost.y + dy;

        if (!isWalkableCell(nextX, nextY)) {
          continue;
        }

        if (findGhostAt(nextX, nextY) && !(nextX === player.x && nextY === player.y)) {
          continue;
        }

        const distance = Math.abs(player.x - nextX) + Math.abs(player.y - nextY);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestMove = { x: nextX, y: nextY };
        }
      }

      if (!bestMove) {
        continue;
      }

      ghost.x = bestMove.x;
      ghost.y = bestMove.y;

      if (ghost.x === player.x && ghost.y === player.y) {
        statusEl.textContent = "A ghost caught you! Restarting level...";
        isPlaying = false;
        clearInterval(ghostTimer);
        ghostTimer = null;
        setTimeout(() => {
          loadLevel(currentLevelIndex);
          isPlaying = true;
        }, 700);
        return;
      }
    }

    drawBoard();
  }, 500);
}

function setScreen(screen) {
  startScreen.classList.remove("active");
  gameScreen.classList.remove("active");
  endScreen.classList.remove("active");
  screen.classList.add("active");
}

function findPortalAt(x, y) {
  for (const [first, second] of portalPairs) {
    if ((first.x === x && first.y === y) || (second.x === x && second.y === y)) {
      return { first, second };
    }
  }
  return null;
}

function getExitPortalCell(x, y) {
  if (!exitPortal) return null;
  return exitPortal.x === x && exitPortal.y === y ? exitPortal : null;
}

function getOtherPortalCell(current, pair) {
  if (current.x === pair.first.x && current.y === pair.first.y) return pair.second;
  return pair.first;
}

function drawBoard() {
  board.innerHTML = "";

  for (let y = 0; y < maze.length; y++) {
    for (let x = 0; x < maze[y].length; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";

      if (maze[y][x] === "#") {
        cell.classList.add("wall");
      } else if (maze[y][x] === "o") {
        cell.classList.add("pellet");
      }

      const exitCell = getExitPortalCell(x, y);
      if (exitCell) {
        cell.style.background = "#2ecc71";
        cell.style.boxShadow = "0 0 12px rgba(46, 204, 113, 0.9)";
      } else {
        const portal = findPortalAt(x, y);
        if (portal) {
          const isFirst = portal.first.x === x && portal.first.y === y;
          cell.style.background = isFirst ? "#ffb703" : "#3a86ff";
          cell.style.boxShadow = isFirst
            ? "0 0 12px rgba(255, 183, 3, 0.9)"
            : "0 0 12px rgba(58, 134, 255, 0.9)";
        }
      }

      const ghost = findGhostAt(x, y);
      if (ghost) {
        cell.classList.add("ghost");
        cell.style.background = ghost.color;
        cell.style.boxShadow = `0 0 12px ${ghost.color}`;
      }

      if (x === player.x && y === player.y) {
        cell.classList.add("player");
      }

      board.appendChild(cell);
    }
  }

  scoreEl.textContent = totalScore;
}

function mazeHasReachablePellets(grid, start) {
  const queue = [{ x: start.x, y: start.y }];
  const visited = new Set([`${start.x},${start.y}`]);

  while (queue.length > 0) {
    const current = queue.shift();
    const directions = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    for (const [dx, dy] of directions) {
      const nextX = current.x + dx;
      const nextY = current.y + dy;
      const key = `${nextX},${nextY}`;

      if (
        nextY >= 0 &&
        nextY < grid.length &&
        nextX >= 0 &&
        nextX < grid[0].length &&
        grid[nextY][nextX] !== "#" &&
        !visited.has(key)
      ) {
        visited.add(key);
        queue.push({ x: nextX, y: nextY });
      }
    }
  }

  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] === "o" && !visited.has(`${x},${y}`)) {
        return false;
      }
    }
  }

  return true;
}

function getRandomWalkableCell() {
  const candidates = [];

  for (let y = 0; y < maze.length; y++) {
    for (let x = 0; x < maze[y].length; x++) {
      if (maze[y][x] !== "#" && maze[y][x] !== "o") {
        candidates.push({ x, y });
      }
    }
  }

  const available = candidates.filter((cell) => !(cell.x === player.x && cell.y === player.y));
  if (available.length === 0) return null;

  return available[Math.floor(Math.random() * available.length)];
}

function createPortalPair() {
  const first = getRandomWalkableCell();
  if (!first) return;

  let second = null;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = getRandomWalkableCell();
    if (candidate && !(candidate.x === first.x && candidate.y === first.y)) {
      second = candidate;
      break;
    }
  }

  if (!second) return;

  portalPairs = [
    [{ x: first.x, y: first.y }, { x: second.x, y: second.y }]
  ];
}

function makeExitPortal() {
  const occupied = new Set();
  for (const [first, second] of portalPairs) {
    occupied.add(`${first.x},${first.y}`);
    occupied.add(`${second.x},${second.y}`);
  }

  const available = [];
  for (let y = 0; y < maze.length; y++) {
    for (let x = 0; x < maze[y].length; x++) {
      const key = `${x},${y}`;
      if (
        maze[y][x] !== "#" &&
        maze[y][x] !== "o" &&
        !(x === player.x && y === player.y) &&
        !occupied.has(key)
      ) {
        available.push({ x, y });
      }
    }
  }

  if (available.length === 0) return;

  exitPortal = available[Math.floor(Math.random() * available.length)];
}

function ensurePortalPair() {
  if (portalPairs.length === 0 && !exitPortal) {
    createPortalPair();
  }
}

function loadLevel(index) {
  const level = levels[index];
  let levelGrid = level.maze.map((row) => row.split(""));

  if (!mazeHasReachablePellets(levelGrid, level.start)) {
    levelGrid = safeLevelThree.map((row) => row.split(""));
  }

  maze = levelGrid;
  player = { ...level.start };
  score = 0;
  collectedPellets = 0;
  totalPellets = 0;
  portalPairs = [];
  exitPortal = null;
  ghosts = [];
  ensurePortalPair();
  createGhosts();

  for (const row of maze) {
    for (const cell of row) {
      if (cell === "o") totalPellets += 1;
    }
  }

  levelLabel.textContent = String(index + 1);
  statusEl.textContent = `Level ${index + 1}: collect all pellets!`;
  drawBoard();
  startGhostLoop();
}

function startGame() {
  currentLevelIndex = 0;
  totalScore = 0;
  isPlaying = true;
  setScreen(gameScreen);
  loadLevel(currentLevelIndex);
}

function showEndScreen() {
  isPlaying = false;
  if (ghostTimer) {
    clearInterval(ghostTimer);
    ghostTimer = null;
  }
  const bestScore = Number(localStorage.getItem("mazeBestScore") || "0");

  if (totalScore > bestScore) {
    localStorage.setItem("mazeBestScore", String(totalScore));
  }

  finalScoreEl.textContent = totalScore;
  bestScoreText.textContent = `Best score: ${Number(localStorage.getItem("mazeBestScore") || "0")}`;
  setScreen(endScreen);
}

function completeLevel() {
  if (currentLevelIndex < levels.length - 1) {
    statusEl.textContent = `Level cleared! Moving to level ${currentLevelIndex + 2}...`;
    currentLevelIndex += 1;

    setTimeout(() => {
      loadLevel(currentLevelIndex);
    }, 700);

    return;
  }

  statusEl.textContent = "You cleared all levels!";
  setTimeout(showEndScreen, 500);
}

function revealExitPortal() {
  ensurePortalPair();
  makeExitPortal();
  statusEl.textContent = "Exit unlocked! The green tunnel is the way out.";
  drawBoard();
}

function movePlayer(dx, dy) {
  if (!isPlaying) return;

  let nextX = player.x + dx;
  let nextY = player.y + dy;

  if (nextY < 0 || nextY >= maze.length || nextX < 0 || nextX >= maze[0].length) {
    return;
  }

  if (maze[nextY][nextX] === "#") {
    return;
  }

  const portal = findPortalAt(nextX, nextY);
  if (portal) {
    const target = getOtherPortalCell({ x: nextX, y: nextY }, portal);
    player.x = target.x;
    player.y = target.y;
  } else {
    player.x = nextX;
    player.y = nextY;
  }

  if (maze[player.y][player.x] === "o") {
    maze[player.y][player.x] = ".";
    collectedPellets += 1;
    score += 10;
    totalScore += 10;

    if (collectedPellets >= totalPellets) {
      revealExitPortal();
    }
  }

  if (collectedPellets >= totalPellets && exitPortal) {
    if (player.x === exitPortal.x && player.y === exitPortal.y) {
      drawBoard();
      completeLevel();
      return;
    }
  }

  drawBoard();
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const movement = {
    w: [0, -1],
    a: [-1, 0],
    s: [0, 1],
    d: [1, 0]
  };

  if (key in movement) {
    event.preventDefault();
    const [dx, dy] = movement[key];
    movePlayer(dx, dy);
  }
});

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);

setScreen(startScreen);
