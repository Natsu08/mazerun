(() => {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const CELL = 30;
  const COLORS = {
    I: '#68dce5', O: '#f5d568', T: '#a28bff', S: '#8bdd77', Z: '#ff7899', J: '#7199ff', L: '#ffad69'
  };
  const SHAPES = {
    I: [[1, 1, 1, 1]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1]],
    S: [[0, 1, 1], [1, 1, 0]],
    Z: [[1, 1, 0], [0, 1, 1]],
    J: [[1, 0, 0], [1, 1, 1]],
    L: [[0, 0, 1], [1, 1, 1]]
  };

  const startScreen = document.querySelector('#start-screen');
  const gameScreen = document.querySelector('#game-screen');
  const boardCanvas = document.querySelector('#board');
  const boardContext = boardCanvas.getContext('2d');
  const nextCanvas = document.querySelector('#next-canvas');
  const nextContext = nextCanvas.getContext('2d');
  const message = document.querySelector('#board-message');
  const scoreElement = document.querySelector('#score');
  const levelElement = document.querySelector('#level');
  const linesElement = document.querySelector('#lines');

  let board;
  let current;
  let bag = [];
  let nextType;
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropElapsed = 0;
  let lastFrame = 0;
  let animationId = null;
  let state = 'start';

  function newBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function shuffledBag() {
    const types = Object.keys(SHAPES);
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    return types;
  }

  function takeType() {
    if (!bag.length) bag = shuffledBag();
    return bag.pop();
  }

  function makePiece(type) {
    const shape = SHAPES[type].map(row => [...row]);
    return { type, shape, x: Math.floor((COLS - shape[0].length) / 2), y: 0 };
  }

  function spawnPiece() {
    current = makePiece(nextType || takeType());
    nextType = takeType();
    drawNext();
    if (collides(current, 0, 0, current.shape)) endGame();
  }

  function collides(piece, dx, dy, shape) {
    return shape.some((row, rowIndex) => row.some((value, colIndex) => {
      if (!value) return false;
      const x = piece.x + colIndex + dx;
      const y = piece.y + rowIndex + dy;
      return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x]);
    }));
  }

  function rotate(matrix) {
    return matrix[0].map((_, col) => matrix.map(row => row[col]).reverse());
  }

  function tryRotate() {
    const rotated = rotate(current.shape);
    for (const offset of [0, -1, 1, -2, 2]) {
      if (!collides(current, offset, 0, rotated)) {
        current.x += offset;
        current.shape = rotated;
        draw();
        return;
      }
    }
  }

  function move(dx, dy) {
    if (!collides(current, dx, dy, current.shape)) {
      current.x += dx;
      current.y += dy;
      draw();
      return true;
    }
    if (dy > 0) lockPiece();
    return false;
  }

  function lockPiece() {
    current.shape.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
      if (value) {
        const y = current.y + rowIndex;
        if (y >= 0) board[y][current.x + colIndex] = current.type;
      }
    }));
    clearLines();
    spawnPiece();
    draw();
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y].every(Boolean)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        y++;
      }
    }
    if (cleared) {
      const points = [0, 100, 300, 500, 800];
      score += (points[cleared] || cleared * 200) * level;
      lines += cleared;
      level = Math.floor(lines / 10) + 1;
      updateStats();
    }
  }

  function drawCell(context, x, y, color, size = CELL, alpha = 1) {
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x * size + 1, y * size + 1, size - 2, size - 2, Math.max(2, size * .15));
    context.fill();
    context.fillStyle = 'rgba(255,255,255,.17)';
    context.fillRect(x * size + 4, y * size + 3, size - 8, 2);
    context.globalAlpha = 1;
  }

  function draw() {
    boardContext.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    boardContext.fillStyle = '#141722';
    boardContext.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
    boardContext.strokeStyle = 'rgba(255,255,255,.045)';
    boardContext.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      boardContext.beginPath(); boardContext.moveTo(x * CELL + .5, 0); boardContext.lineTo(x * CELL + .5, boardCanvas.height); boardContext.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      boardContext.beginPath(); boardContext.moveTo(0, y * CELL + .5); boardContext.lineTo(boardCanvas.width, y * CELL + .5); boardContext.stroke();
    }
    board.forEach((row, y) => row.forEach((type, x) => { if (type) drawCell(boardContext, x, y, COLORS[type]); }));

    if (!current) return;
    let ghostY = current.y;
    while (!collides(current, 0, ghostY - current.y + 1, current.shape)) ghostY++;
    current.shape.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
      if (!value) return;
      const x = current.x + colIndex;
      const y = current.y + rowIndex;
      const ghostCellY = ghostY + rowIndex;
      if (ghostY !== current.y && y >= 0) drawCell(boardContext, x, ghostCellY, COLORS[current.type], CELL, .2);
      if (y >= 0) drawCell(boardContext, x, y, COLORS[current.type]);
    }));
  }

  function drawNext() {
    nextContext.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextType) return;
    const shape = SHAPES[nextType];
    const size = 22;
    const offsetX = (nextCanvas.width - shape[0].length * size) / 2;
    const offsetY = (nextCanvas.height - shape.length * size) / 2;
    shape.forEach((row, y) => row.forEach((value, x) => {
      if (!value) return;
      nextContext.fillStyle = COLORS[nextType];
      nextContext.beginPath();
      nextContext.roundRect(offsetX + x * size + 1, offsetY + y * size + 1, size - 2, size - 2, 4);
      nextContext.fill();
      nextContext.fillStyle = 'rgba(255,255,255,.2)';
      nextContext.fillRect(offsetX + x * size + 4, offsetY + y * size + 3, size - 8, 2);
    }));
  }

  function updateStats() {
    scoreElement.textContent = String(score).padStart(6, '0');
    levelElement.textContent = String(level).padStart(2, '0');
    linesElement.textContent = String(lines).padStart(2, '0');
  }

  function frame(timestamp) {
    if (state !== 'playing') return;
    if (!lastFrame) lastFrame = timestamp;
    dropElapsed += timestamp - lastFrame;
    lastFrame = timestamp;
    const speed = Math.max(90, 800 - (level - 1) * 65);
    if (dropElapsed >= speed) {
      move(0, 1);
      dropElapsed = 0;
    }
    animationId = requestAnimationFrame(frame);
  }

  function startLoop() {
    cancelAnimationFrame(animationId);
    lastFrame = 0;
    dropElapsed = 0;
    animationId = requestAnimationFrame(frame);
  }

  function startGame() {
    startScreen.hidden = true;
    gameScreen.hidden = false;
    state = 'playing';
    board = newBoard();
    bag = [];
    nextType = takeType();
    current = null;
    score = 0;
    lines = 0;
    level = 1;
    message.hidden = true;
    updateStats();
    spawnPiece();
    draw();
    startLoop();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    cancelAnimationFrame(animationId);
    document.querySelector('#message-icon').textContent = 'Ⅱ';
    document.querySelector('#message-title').textContent = 'Paused';
    document.querySelector('#message-copy').textContent = 'Take a breather. Your board is waiting.';
    document.querySelector('#overlay-button').textContent = 'Resume  ↗';
    message.hidden = false;
    document.querySelector('#pause-button').innerHTML = '▶ <span>Resume</span>';
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    message.hidden = true;
    document.querySelector('#pause-button').innerHTML = 'Ⅱ <span>Pause</span>';
    startLoop();
  }

  function endGame() {
    state = 'over';
    cancelAnimationFrame(animationId);
    document.querySelector('#message-icon').textContent = '✦';
    document.querySelector('#message-title').textContent = 'Game over';
    document.querySelector('#message-copy').textContent = `You scored ${score.toLocaleString()} points. Ready for another round?`;
    document.querySelector('#overlay-button').textContent = 'Play again  ↗';
    message.hidden = false;
    document.querySelector('#pause-button').innerHTML = '↻ <span>Play again</span>';
  }

  function handleAction(action) {
    if (state !== 'playing') return;
    switch (action) {
      case 'left': move(-1, 0); break;
      case 'right': move(1, 0); break;
      case 'down': if (move(0, 1)) { score++; updateStats(); } break;
      case 'rotate': tryRotate(); break;
      case 'drop': {
        let distance = 0;
        while (!collides(current, 0, 1, current.shape)) { current.y++; distance++; }
        score += distance * 2;
        updateStats();
        lockPiece();
        break;
      }
    }
  }

  document.querySelector('#start-button').addEventListener('click', startGame);
  document.querySelector('#restart-button').addEventListener('click', startGame);
  document.querySelector('#overlay-button').addEventListener('click', () => {
    if (state === 'paused') resumeGame();
    else startGame();
  });
  document.querySelector('#pause-button').addEventListener('click', () => {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
    else startGame();
  });
  document.querySelector('#back-button').addEventListener('click', () => {
    cancelAnimationFrame(animationId);
    state = 'start';
    gameScreen.hidden = true;
    startScreen.hidden = false;
  });
  document.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => handleAction(button.dataset.action));
  });

  document.addEventListener('keydown', event => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'p', 'P'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if ((event.key === 'p' || event.key === 'P') && state === 'playing') { pauseGame(); return; }
    if ((event.key === 'p' || event.key === 'P') && state === 'paused') { resumeGame(); return; }
    if (state !== 'playing') return;
    if (event.key === 'ArrowLeft') handleAction('left');
    else if (event.key === 'ArrowRight') handleAction('right');
    else if (event.key === 'ArrowDown') handleAction('down');
    else if (event.key === 'ArrowUp') handleAction('rotate');
    else if (event.key === ' ') handleAction('drop');
  });
})();
