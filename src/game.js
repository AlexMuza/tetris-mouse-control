// game.js
// Основная логика игры "Тетрис" с управлением мышью
// ВАЖНО: constants.js подключается раньше и объявляет глобальные константы:
// COLS, ROWS, CELL_SIZE, LEVEL_SPEED, MIN_MOUSE_GRAVITY_FACTOR, MAX_MOUSE_GRAVITY_FACTOR,
// SCORE_PER_LINES, LINES_PER_LEVEL, COLORS, TETROMINOS, TETROMINO_TYPES, LOCAL_STORAGE_KEY

// ===================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===================== //

// Случайное целое в [min, max]
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Клонирование матрицы
function cloneMatrix(m) {
  return m.map((row) => row.slice());
}

// Поворот матрицы 4x4 по часовой стрелке
function rotateMatrix(matrix) {
  const size = matrix.length;
  const res = [];
  for (let y = 0; y < size; y++) {
    res[y] = [];
    for (let x = 0; x < size; x++) {
      res[y][x] = matrix[size - x - 1][y];
    }
  }
  return res;
}

// ===================== КЛАСС ТЕТРОМИНО ===================== //

class Tetromino {
  // type — символ фигуры: 'I' | 'O' | ...
  constructor(type) {
    this.type = type;
    this.matrix = cloneMatrix(TETROMINOS[type]);
    // Стартовая позиция (по Y чуть выше верхней границы поля)
    this.x = Math.floor(COLS / 2) - 2;
    this.y = -2;
  }

  // Глубокое копирование фигуры
  clone() {
    const t = new Tetromino(this.type);
    t.matrix = cloneMatrix(this.matrix);
    t.x = this.x;
    t.y = this.y;
    return t;
  }

  // Поворот фигуры
  rotate(board) {
    const rotated = rotateMatrix(this.matrix);
    // Пробуем применить простые wall-kick сдвиги
    const kicks = [
      { x: 0, y: 0 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: -2, y: 0 },
      { x: 2, y: 0 },
    ];
    for (const k of kicks) {
      if (!board.checkCollision(this.x + k.x, this.y + k.y, rotated)) {
        this.matrix = rotated;
        this.x += k.x;
        this.y += k.y;
        return true;
      }
    }
    return false;
  }

  // Попытка сдвига по X/Y
  move(dx, dy, board) {
    if (!board.checkCollision(this.x + dx, this.y + dy, this.matrix)) {
      this.x += dx;
      this.y += dy;
      return true;
    }
    return false;
  }
}

// ===================== КЛАСС ПОЛЯ (BOARD) ===================== //

class Board {
  constructor(rows, cols) {
    this.rows = rows;
    this.cols = cols;
    // Матрица поля: null / символ фигуры
    this.grid = this.createEmpty();
    // Для анимации очистки линий
    this.clearingLines = []; // массив индексов строк, которые "мигают"
    this.clearTimer = 0;
  }

  createEmpty() {
    const g = [];
    for (let y = 0; y < this.rows; y++) {
      const row = new Array(this.cols).fill(null);
      g.push(row);
    }
    return g;
  }

  reset() {
    this.grid = this.createEmpty();
    this.clearingLines = [];
    this.clearTimer = 0;
  }

  // Проверка коллизий фигуры с полем/границами
  checkCollision(x, y, matrix) {
    for (let row = 0; row < matrix.length; row++) {
      for (let col = 0; col < matrix[row].length; col++) {
        if (!matrix[row][col]) continue;
        const bx = x + col;
        const by = y + row;
        // Выше поля по Y — не считаем коллизией, пока не вышло за нижнюю/боковые границы
        if (bx < 0 || bx >= this.cols || by >= this.rows) {
          return true;
        }
        if (by >= 0 && this.grid[by][bx]) {
          return true;
        }
      }
    }
    return false;
  }

  // "Приклеить" фигуру к полю
  lockTetromino(tetromino) {
    for (let row = 0; row < tetromino.matrix.length; row++) {
      for (let col = 0; col < tetromino.matrix[row].length; col++) {
        if (!tetromino.matrix[row][col]) continue;
        const x = tetromino.x + col;
        const y = tetromino.y + row;
        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
          this.grid[y][x] = tetromino.type;
        }
      }
    }
  }

  // Проверка и пометка заполненных линий
  findFullLines() {
    const full = [];
    for (let y = 0; y < this.rows; y++) {
      if (this.grid[y].every((cell) => cell !== null)) {
        full.push(y);
      }
    }
    return full;
  }

  // Запуск анимации очистки линий
  startClearAnimation(lines) {
    this.clearingLines = lines;
    this.clearTimer = 0.0;
  }

  // Фактическое удаление линий после анимации
  removeLines() {
    let removed = 0;
    const newGrid = [];
    for (let y = 0; y < this.rows; y++) {
      if (this.clearingLines.includes(y)) {
        removed++;
      } else {
        newGrid.push(this.grid[y]);
      }
    }
    while (newGrid.length < this.rows) {
      newGrid.unshift(new Array(this.cols).fill(null));
    }
    this.grid = newGrid;
    this.clearingLines = [];
    this.clearTimer = 0;
    return removed;
  }
}

// ===================== СИСТЕМА ЧАСТИЦ ===================== //

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 80;
    this.vy = -Math.random() * 80 - 40;
    this.life = 0.5 + Math.random() * 0.4; // в секундах
    this.age = 0;
    this.color = color;
  }

  update(dt) {
    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // простая "гравитация"
    this.vy += 220 * dt;
  }

  get alive() {
    return this.age < this.life;
  }

  render(ctx) {
    const t = 1 - this.age / this.life;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - 2, this.y - 2, 4, 4);
    ctx.restore();
  }
}

// ===================== ПРОСТЫЕ ЗВУКОВЫЕ ЭФФЕКТЫ ===================== //

class SoundManager {
  constructor() {
    this.ctx = null;
  }

  // Инициализация аудио-контекста по первому пользовательскому действию
  ensureContext() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this.ctx = null;
      }
    }
  }

  beep(freq, duration = 0.08, type = "square", volume = 0.15) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    osc.start(now);
    osc.stop(now + duration);
  }

  rotate() {
    this.beep(880, 0.06, "square", 0.12);
  }

  move() {
    this.beep(600, 0.04, "square", 0.08);
  }

  hardDrop() {
    this.beep(200, 0.12, "sawtooth", 0.18);
  }

  lineClear() {
    this.beep(1200, 0.15, "triangle", 0.2);
  }

  levelUp() {
    this.beep(900, 0.12, "square", 0.18);
    setTimeout(() => this.beep(1200, 0.12, "square", 0.18), 120);
  }

  gameOver() {
    this.beep(200, 0.25, "sawtooth", 0.2);
  }
}

// ===================== ОСНОВНОЙ КЛАСС ИГРЫ ===================== //

class Game {
  constructor(canvas, nextCanvas, holdCanvas) {
    // Основной Canvas
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    // Канвасы для предпросмотра
    this.nextCanvas = nextCanvas;
    this.nextCtx = nextCanvas.getContext("2d");
    this.holdCanvas = holdCanvas;
    this.holdCtx = holdCanvas.getContext("2d");

    // Логика
    this.board = new Board(ROWS, COLS);
    this.current = null;
    this.nextQueue = [];
    this.holdPiece = null;
    this.canHoldThisTurn = true;

    // Система частиц
    this.particles = [];

    // Статистика
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.highScore = parseInt(localStorage.getItem(LOCAL_STORAGE_KEY) || "0", 10);

    // Состояние
    this.running = false;
    this.paused = false;
    this.gameOver = false;

    // Управление мышью
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseGravityFactor = 1.0;

    // Таймеры
    this.dropTimer = 0;
    this.lastTime = 0;

    // Вспомогательное
    this.sound = new SoundManager();

    // DOM элементы для отображения
    this.scoreEl = document.getElementById("score");
    this.linesEl = document.getElementById("lines");
    this.levelEl = document.getElementById("level");
    this.highScoreEl = document.getElementById("highScore");
    this.updateStats();

    // Инициализация
    this.initMouseControls();
    this.initQueue();
    this.spawnPiece();

    // Запуск игрового цикла
    requestAnimationFrame((t) => this.loop(t));
  }

  // ===================== ИНИЦИАЛИЗАЦИЯ ===================== //

  initQueue() {
    this.nextQueue = [];
    this.refillBag();
  }

  // "Мешок" фигур 7-бэг
  refillBag() {
    const bag = [...TETROMINO_TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.nextQueue.push(...bag);
  }

  spawnPiece() {
    if (this.nextQueue.length < 7) {
      this.refillBag();
    }
    const type = this.nextQueue.shift();
    this.current = new Tetromino(type);
    this.canHoldThisTurn = true;
    // Если сразу коллизия — игра окончена
    if (this.board.checkCollision(this.current.x, this.current.y, this.current.matrix)) {
      this.setGameOver();
    }
  }

  // Управление мышью
  initMouseControls() {
    // Движение мыши — определяем желаемую колонку и гравитацию
    this.canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
      this.updateMouseGravityFactor();
      this.updateMouseHorizontalPosition();
    });

    // Левая / средняя / правая кнопки
    this.canvas.addEventListener("mousedown", (e) => {
      // Гарантируем инициализацию аудио
      this.sound.ensureContext();

      if (!this.running || this.paused || this.gameOver) {
        return;
      }
      // 0 — ЛКМ, 1 — СКМ, 2 — ПКМ
      if (e.button === 0) {
        // Поворот
        if (this.current && this.current.rotate(this.board)) {
          this.sound.rotate();
        }
      } else if (e.button === 1) {
        // Hold
        this.handleHold();
      } else if (e.button === 2) {
        // Hard drop
        this.handleHardDrop();
      }
    });

    // Отключаем контекстное меню по ПКМ
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
  }

  updateMouseGravityFactor() {
    // Нормализуем положение по вертикали в диапазон [0..1]
    const h = this.canvas.clientHeight || this.canvas.height;
    const yNorm = Math.min(1, Math.max(0, this.mouseY / h));
    // Вверху — медленно, внизу — быстро
    this.mouseGravityFactor =
      MIN_MOUSE_GRAVITY_FACTOR +
      (MAX_MOUSE_GRAVITY_FACTOR - MIN_MOUSE_GRAVITY_FACTOR) * yNorm;
  }

  updateMouseHorizontalPosition() {
    if (!this.current) return;
    const w = this.canvas.clientWidth || this.canvas.width;
    // Желаемая колонка
    const colWidth = w / COLS;
    const targetCol = Math.floor(this.mouseX / colWidth);
    if (isNaN(targetCol)) return;

    // Текущая "логическая" колонка фигуры
    const currentCol = this.current.x;
    const diff = targetCol - currentCol;
    if (diff === 0) return;

    const step = diff > 0 ? 1 : -1;
    // Пытаемся шаг за шагом подвинуть фигуру, пока не упрёмся в стену
    if (this.current.move(step, 0, this.board)) {
      this.sound.move();
    }
  }

  // ===================== СТАРТ / ПАУЗА / РЕСТАРТ ===================== //

  start() {
    if (this.running && !this.gameOver) return;
    this.running = true;
    this.paused = false;
    if (this.gameOver) {
      this.resetGame();
    }
  }

  pause() {
    if (!this.running) return;
    this.paused = !this.paused;
  }

  resetGame() {
    this.board.reset();
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.updateStats();
    this.initQueue();
    this.spawnPiece();
    this.gameOver = false;
    this.dropTimer = 0;
  }

  setGameOver() {
    this.gameOver = true;
    this.running = false;
    this.sound.gameOver();
    // Обновление рекорда
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(LOCAL_STORAGE_KEY, String(this.highScore));
    }
    this.updateStats();
  }

  // ===================== ЛОГИКА HOLD / HARD DROP ===================== //

  handleHold() {
    if (!this.current || !this.canHoldThisTurn) return;
    this.canHoldThisTurn = false;
    const tmp = this.holdPiece;
    this.holdPiece = new Tetromino(this.current.type);
    this.holdPiece.matrix = cloneMatrix(this.current.matrix);
    if (tmp) {
      this.current = new Tetromino(tmp.type);
    } else {
      this.spawnPiece();
    }
  }

  handleHardDrop() {
    if (!this.current) return;
    let distance = 0;
    while (!this.board.checkCollision(this.current.x, this.current.y + 1, this.current.matrix)) {
      this.current.y++;
      distance++;
    }
    // Небольшой бонус за hard drop
    this.score += distance * 2;
    this.board.lockTetromino(this.current);
    this.afterPieceLocked(true);
    this.sound.hardDrop();
  }

  // ===================== ОЧКИ, УРОВНИ, ЛИНИИ ===================== //

  updateStats() {
    this.scoreEl.textContent = this.score;
    this.linesEl.textContent = this.lines;
    this.levelEl.textContent = this.level;
    this.highScoreEl.textContent = this.highScore;
  }

  handleLinesCleared(count) {
    if (!count) return;
    const base = SCORE_PER_LINES[count] || 0;
    // Множитель от уровня
    this.score += base * this.level;
    this.lines += count;

    // Повышение уровня
    const newLevel = Math.floor(this.lines / LINES_PER_LEVEL) + 1;
    if (newLevel > this.level) {
      this.level = newLevel;
      this.sound.levelUp();
    }

    // Рекорд
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem(LOCAL_STORAGE_KEY, String(this.highScore));
    }

    this.sound.lineClear();
    this.updateStats();
  }

  // ===================== ИГРОВОЙ ЦИКЛ ===================== //

  loop(timestamp) {
    const dt = (timestamp - this.lastTime) / 1000 || 0;
    this.lastTime = timestamp;

    if (this.running && !this.paused && !this.gameOver) {
      this.update(dt);
    }
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    // Обновляем частицы
    this.particles = this.particles.filter((p) => {
      p.update(dt);
      return p.alive;
    });

    // Анимация очистки линий
    if (this.board.clearingLines.length > 0) {
      this.board.clearTimer += dt;
      if (this.board.clearTimer >= 0.3) {
        const removed = this.board.removeLines();
        this.handleLinesCleared(removed);
      }
      // Пока идёт анимация, не двигаем фигуру
      return;
    }

    if (!this.current) return;

    // Гравитация с учётом уровня и положения мыши
    const baseInterval =
      LEVEL_SPEED[Math.min(LEVEL_SPEED.length - 1, this.level - 1)] || 200;
    const effectiveInterval = baseInterval / this.mouseGravityFactor;

    this.dropTimer += dt * 1000;
    if (this.dropTimer >= effectiveInterval) {
      this.dropTimer = 0;
      // Пытаемся опустить фигуру
      if (!this.current.move(0, 1, this.board)) {
        // Фигура упала и "приклеивается"
        this.board.lockTetromino(this.current);
        this.afterPieceLocked(false);
      }
    }
  }

  afterPieceLocked(fromHardDrop) {
    // Генерируем частицы вокруг упавшей фигуры
    this.spawnLockParticles(this.current);
    // Проверяем линии
    const full = this.board.findFullLines();
    if (full.length > 0) {
      this.board.startClearAnimation(full);
    }
    this.spawnPiece();
  }

  spawnLockParticles(tetromino) {
    const typeColor = COLORS[tetromino.type] || "#ffffff";
    const pieceCells = [];
    for (let y = 0; y < tetromino.matrix.length; y++) {
      for (let x = 0; x < tetromino.matrix[y].length; x++) {
        if (!tetromino.matrix[y][x]) continue;
        const gx = tetromino.x + x;
        const gy = tetromino.y + y;
        if (gy >= 0) {
          pieceCells.push({ x: gx, y: gy });
        }
      }
    }
    pieceCells.forEach((c) => {
      for (let i = 0; i < 2; i++) {
        const px = (c.x + 0.5) * CELL_SIZE;
        const py = (c.y + 0.5) * CELL_SIZE;
        this.particles.push(new Particle(px, py, typeColor));
      }
    });
  }

  // ===================== ОТРИСОВКА ===================== //

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Рисуем фон
    ctx.fillStyle = "#050815";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Сетка
    this.drawGrid(ctx);

    // Поле
    this.drawBoard(ctx);

    // Призрачная фигура
    if (this.current && !this.gameOver) {
      this.drawGhost(ctx);
    }

    // Текущая фигура
    if (this.current) {
      this.drawTetromino(ctx, this.current, false);
    }

    // Частицы
    this.particles.forEach((p) => p.render(ctx));

    // Затемнение при паузе/окончании
    if (this.paused || this.gameOver || !this.running) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "20px system-ui";
      let text = "";
      if (this.gameOver) {
        text = "Игра окончена";
      } else if (!this.running) {
        text = "Нажмите Старт";
      } else if (this.paused) {
        text = "Пауза";
      }
      ctx.fillText(text, this.canvas.width / 2, this.canvas.height / 2);
      ctx.restore();
    }

    // Отрисуем next / hold
    this.drawPreview();
  }

  drawGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = COLORS.GRID;
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_SIZE + 0.5, 0);
      ctx.lineTo(x * CELL_SIZE + 0.5, ROWS * CELL_SIZE);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_SIZE + 0.5);
      ctx.lineTo(COLS * CELL_SIZE, y * CELL_SIZE + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBoard(ctx) {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const type = this.board.grid[y][x];
        if (!type) continue;
        const isClearing = this.board.clearingLines.includes(y);
        this.drawCell(ctx, x, y, COLORS[type], isClearing);
      }
    }
  }

  drawCell(ctx, x, y, color, blinking) {
    const px = x * CELL_SIZE;
    const py = y * CELL_SIZE;
    ctx.save();

    // Эффект "мигания" при очистке линии
    if (blinking) {
      const t = (Math.sin(this.board.clearTimer * 20) + 1) / 2; // [0..1]
      ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * t})`;
    } else {
      ctx.fillStyle = color;
    }
    ctx.fillRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2);

    // Небольшой "объём"
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.strokeRect(px + 0.5, py + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);

    ctx.restore();
  }

  drawTetromino(ctx, tetromino, isGhost) {
    const color = isGhost ? COLORS.GHOST : COLORS[tetromino.type];
    for (let y = 0; y < tetromino.matrix.length; y++) {
      for (let x = 0; x < tetromino.matrix[y].length; x++) {
        if (!tetromino.matrix[y][x]) continue;
        const gx = tetromino.x + x;
        const gy = tetromino.y + y;
        if (gy < 0) continue;
        if (gx < 0 || gx >= COLS || gy >= ROWS) continue;
        this.drawCell(ctx, gx, gy, color, false);
      }
    }
  }

  drawGhost(ctx) {
    const ghost = this.current.clone();
    // Опускаем до коллизии
    while (!this.board.checkCollision(ghost.x, ghost.y + 1, ghost.matrix)) {
      ghost.y++;
    }
    this.drawTetromino(ctx, ghost, true);
  }

  drawPreview() {
    // Next
    this.drawSmallPiece(this.nextCtx, this.nextCanvas, this.nextQueue[0]);
    // Hold
    this.drawSmallPiece(
      this.holdCtx,
      this.holdCanvas,
      this.holdPiece ? this.holdPiece.type : null
    );
  }

  drawSmallPiece(ctx, canvas, type) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#050815";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!type) return;

    const matrix = TETROMINOS[type];
    const color = COLORS[type];
    // Вычисляем границы, чтобы центрировать фигуру
    let minX = 4,
      maxX = -1,
      minY = 4,
      maxY = -1;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (!matrix[y][x]) continue;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    const pieceW = (maxX - minX + 1) * CELL_SIZE * 0.5;
    const pieceH = (maxY - minY + 1) * CELL_SIZE * 0.5;
    const offsetX = (canvas.width - pieceW) / 2;
    const offsetY = (canvas.height - pieceH) / 2;

    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (!matrix[y][x]) continue;
        const px = offsetX + (x - minX) * CELL_SIZE * 0.5;
        const py = offsetY + (y - minY) * CELL_SIZE * 0.5;
        ctx.fillStyle = color;
        ctx.fillRect(px + 1, py + 1, CELL_SIZE * 0.5 - 2, CELL_SIZE * 0.5 - 2);
        ctx.strokeStyle = "rgba(0,0,0,0.4)";
        ctx.strokeRect(px + 0.5, py + 0.5, CELL_SIZE * 0.5 - 1, CELL_SIZE * 0.5 - 1);
      }
    }
  }
}

// ===================== ИНИЦИАЛИЗАЦИЯ ИГРЫ В DOM ===================== //

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const nextCanvas = document.getElementById("nextCanvas");
  const holdCanvas = document.getElementById("holdCanvas");

  // Фиксируем логический размер Canvas
  canvas.width = COLS * CELL_SIZE;
  canvas.height = ROWS * CELL_SIZE;

  const game = new Game(canvas, nextCanvas, holdCanvas);

  // Кнопки управления
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");

  startBtn.addEventListener("click", () => game.start());
  pauseBtn.addEventListener("click", () => game.pause());
  restartBtn.addEventListener("click", () => {
    game.sound.ensureContext();
    game.resetGame();
    game.running = true;
    game.paused = false;
  });
});

