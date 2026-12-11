/* =========================================================
   PUZZLE BUDAYA NUSANTARA — 5x5 Puzzle Engine & Dashboard
   100% Lokal (HTML + CSS + JS murni, localStorage, Web Audio)
   ========================================================= */

const GRID_SIZE = 5;           // 5 x 5 = 25 kotak
const TOTAL_TILES = GRID_SIZE * GRID_SIZE;
const MAX_TIME_SECONDS = 300;  // Batas waktu maksimal dalam detik (default: 300 = 5 menit)
const ADMIN_PIN = '1234';      // PIN panitia/admin untuk reset dashboard
const STORAGE_KEY_LEADERBOARD = 'puzzle_budaya_nusantara_leaderboard_v1';
const STORAGE_KEY_SOUND = 'puzzle_budaya_nusantara_sound_v1';

/* =========================================================
   STATE APLIKASI
   ========================================================= */
const state = {
  player: null,               // { nama, prodi, angkatan, identityKey }
  cardsOrder: [],             // 6 kategori diacak untuk tampilan kartu misteri
  openMode: false,            // false = kartu misteri, true = kartu terbuka
  selectLocked: false,
  selectedCategory: null,

  board: [],                  // Array length 25: board[pos] = originalTileIndex (0..24)
  selectedPos: null,          // Posisi tile yang sedang dipilih (tap mode)
  dragSrcPos: null,           // Posisi tile yang sedang di-drag
  moves: 0,
  showNumbers: false,
  peekTimeout: null,

  timerInterval: null,
  elapsedSeconds: 0,
  gameFinished: false,

  lastFinishedEntryId: null,
  lastPlaySummary: null,      // { category, score, timeSeconds, moves, completed }
  soundEnabled: true,
  confettiFrameId: null,
  confirmCallback: null
};

/* =========================================================
   UTILITAS UMUM
   ========================================================= */
const $ = (id) => document.getElementById(id);

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function makeIdentityKey(nama, prodi, angkatan) {
  return `${nama.trim().replace(/\s+/g, ' ').toLowerCase()}|${prodi.trim().toLowerCase()}|${String(angkatan).trim()}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* =========================================================
   EFEK SUARA (Web Audio API — 100% lokal tanpa file mp3)
   ========================================================= */
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.12, type = 'sine', volume = 0.12, delay = 0) {
  if (!state.soundEnabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const SFX = {
  click() {
    playTone(520, 0.06, 'triangle', 0.09);
  },
  swap() {
    playTone(460, 0.06, 'triangle', 0.09, 0);
    playTone(620, 0.08, 'triangle', 0.09, 0.05);
  },
  snap() {
    playTone(660, 0.08, 'triangle', 0.12, 0);
    playTone(880, 0.12, 'triangle', 0.12, 0.06);
  },
  flip() {
    playTone(340, 0.08, 'sine', 0.1, 0);
    playTone(580, 0.11, 'triangle', 0.1, 0.06);
  },
  tick() {
    playTone(440, 0.1, 'sine', 0.11);
  },
  go() {
    playTone(587, 0.1, 'triangle', 0.13, 0);
    playTone(880, 0.22, 'triangle', 0.14, 0.09);
  },
  finish(completed) {
    if (completed) {
      [523, 659, 784, 1046].forEach((n, i) => playTone(n, 0.22, 'triangle', 0.14, i * 0.09));
    } else {
      [440, 392, 330].forEach((n, i) => playTone(n, 0.18, 'sine', 0.1, i * 0.1));
    }
  }
};

function updateSoundUI() {
  $('sound-icon').textContent = state.soundEnabled ? '🔊' : '🔇';
  $('sound-label').textContent = state.soundEnabled ? 'Suara On' : 'Suara Off';
}

/* =========================================================
   LOCAL STORAGE (PAPAN PERINGKAT & DASHBOARD)
   ========================================================= */
function loadLeaderboard() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLeaderboard(entries) {
  try {
    localStorage.setItem(STORAGE_KEY_LEADERBOARD, JSON.stringify(entries));
  } catch {
    // Abaikan jika storage penuh
  }
}

function sortLeaderboard(entries) {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.timeSeconds !== b.timeSeconds) return a.timeSeconds - b.timeSeconds;
    if (a.moves !== b.moves) return a.moves - b.moves;
    return (a.timestamp || 0) - (b.timestamp || 0);
  });
}

/* =========================================================
   NAVIGASI LAYAR
   ========================================================= */
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach((sec) => {
    sec.classList.toggle('active', sec.id === screenId);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================================================
   KONFETI SELEBRASI
   ========================================================= */
function launchConfetti() {
  const canvas = $('confetti-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#D62828', '#FFDE59', '#86EFAC', '#D8B4FE', '#7DD3FC', '#FDBA74'];
  const pieces = Array.from({ length: 130 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height * 0.6,
    w: 7 + Math.random() * 8,
    h: 5 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    vx: (Math.random() - 0.5) * 3.5,
    vy: 2.5 + Math.random() * 4.5,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2
  }));

  const start = performance.now();
  function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });

    if (now - start < 3200) {
      state.confettiFrameId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  if (state.confettiFrameId) cancelAnimationFrame(state.confettiFrameId);
  state.confettiFrameId = requestAnimationFrame(frame);
}

/* =========================================================
   LAYAR 1: FORM IDENTITAS
   ========================================================= */
function populateSelects() {
  const prodiSelect = $('select-prodi');
  const filterProdi = $('filter-prodi');
  window.PRODI_LIST.forEach((p) => {
    prodiSelect.add(new Option(p, p));
    filterProdi.add(new Option(p, p));
  });

  const angkatanSelect = $('select-angkatan');
  const filterAngkatan = $('filter-angkatan');
  window.ANGKATAN_LIST.forEach((a) => {
    angkatanSelect.add(new Option(a, a));
    filterAngkatan.add(new Option(a, a));
  });

  const filterCat = $('filter-category');
  window.PUZZLE_CATEGORIES.forEach((c) => {
    filterCat.add(new Option(`${c.icon} ${c.name}`, c.id));
  });

  $('home-time-limit').textContent = MAX_TIME_SECONDS;
  $('game-timer-max').textContent = `/ ${formatTime(MAX_TIME_SECONDS)}`;
}

function showFormAlert(msg) {
  const box = $('form-alert');
  box.textContent = msg;
  box.classList.remove('hidden');
}

function hideFormAlert() {
  $('form-alert').classList.add('hidden');
}

function handleStartForm(e) {
  e.preventDefault();
  hideFormAlert();

  const nama = $('input-nama').value.trim().replace(/\s+/g, ' ');
  const prodi = $('select-prodi').value;
  const angkatan = $('select-angkatan').value;

  if (!nama || nama.length < 2) {
    showFormAlert('Yuk isi Nama Lengkap kamu minimal 2 huruf dulu ya!');
    $('input-nama').focus();
    return;
  }
  if (!prodi) {
    showFormAlert('Pilih Program Studi kamu dulu ya!');
    $('select-prodi').focus();
    return;
  }
  if (!angkatan) {
    showFormAlert('Pilih Angkatan kamu dulu ya!');
    $('select-angkatan').focus();
    return;
  }

  SFX.click();
  state.player = {
    nama,
    prodi,
    angkatan,
    identityKey: makeIdentityKey(nama, prodi, angkatan)
  };

  openCategorySelectScreen();
}

/* =========================================================
   LAYAR 2: PILIH / GACHA 6 KATEGORI
   ========================================================= */
function openCategorySelectScreen() {
  state.selectLocked = false;
  state.cardsOrder = shuffleArray(window.PUZZLE_CATEGORIES);
  renderCategoryGrid();
  showScreen('screen-select');
}

function renderCategoryGrid() {
  const grid = $('category-grid');
  grid.innerHTML = '';

  const toggleBtn = $('btn-toggle-peek-cards');
  toggleBtn.textContent = state.openMode
    ? '🎴 Kembali ke Mode Kartu Misteri'
    : '👀 Mode Pilih Kategori Terbuka';

  state.cardsOrder.forEach((cat, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.catId = cat.id;

    if (!state.openMode) {
      card.className = 'gacha-card mystery';
      card.innerHTML = `
        <div class="mystery-q">?</div>
        <div class="mystery-label">Kartu Misteri #${idx + 1}</div>
        <div class="mystery-sub">Klik untuk buka tema puzzle 5×5</div>
      `;
    } else {
      card.className = 'gacha-card open-card';
      card.innerHTML = `
        <img class="open-card-thumb" src="${escapeHtml(cat.image)}" alt="${escapeHtml(cat.title)}" />
        <div class="open-card-body">
          <span class="pill ${cat.badgeClass}">${cat.icon} ${escapeHtml(cat.name)}</span>
          <h3 class="open-card-title">${escapeHtml(cat.title)}</h3>
          <p class="open-card-origin">📍 ${escapeHtml(cat.origin)}</p>
        </div>
      `;
    }

    card.addEventListener('click', () => {
      if (state.selectLocked) return;
      selectCategoryAndLaunch(cat);
    });

    grid.appendChild(card);
  });
}

function triggerRandomGacha() {
  if (state.selectLocked) return;
  state.selectLocked = true;
  SFX.flip();

  const cards = Array.from($('category-grid').querySelectorAll('.gacha-card'));
  let step = 0;
  const totalSteps = 10;

  const spinInterval = setInterval(() => {
    cards.forEach((c) => c.classList.remove('spinning'));
    const pickIdx = Math.floor(Math.random() * cards.length);
    cards[pickIdx].classList.add('spinning');
    SFX.click();
    step++;

    if (step >= totalSteps) {
      clearInterval(spinInterval);
      const chosen = state.cardsOrder[pickIdx];
      setTimeout(() => {
        cards.forEach((c) => c.classList.remove('spinning'));
        selectCategoryAndLaunch(chosen, true);
      }, 220);
    }
  }, 95);
}

function selectCategoryAndLaunch(category, alreadyLocked = false) {
  if (!alreadyLocked && state.selectLocked) return;
  state.selectLocked = true;
  state.selectedCategory = category;
  SFX.flip();

  // Tampilkan popup reveal tema + hitung mundur 3-2-1
  $('reveal-icon').textContent = category.icon;
  $('reveal-category-name').textContent = category.name;
  $('reveal-item-name').textContent = `${category.title} • ${category.origin}`;
  $('reveal-cheer').textContent = category.cheer;

  $('reveal-theme-stage').classList.remove('hidden');
  $('reveal-countdown-stage').classList.add('hidden');
  $('popup-reveal').classList.remove('hidden');

  setTimeout(() => {
    $('reveal-theme-stage').classList.add('hidden');
    $('reveal-countdown-stage').classList.remove('hidden');
    runCountdown(3);
  }, 1500);
}

function runCountdown(n) {
  const numEl = $('countdown-number');
  if (n > 0) {
    numEl.textContent = n;
    SFX.tick();
    setTimeout(() => runCountdown(n - 1), 650);
  } else {
    numEl.textContent = 'GAS!';
    SFX.go();
    setTimeout(() => {
      $('popup-reveal').classList.add('hidden');
      startPuzzleGame();
    }, 520);
  }
}

/* =========================================================
   LAYAR 3: ENGINE PUZZLE 5x5
   ========================================================= */
function createShuffledBoard() {
  const solved = Array.from({ length: TOTAL_TILES }, (_, i) => i);
  let shuffled = shuffleArray(solved);
  // Pastikan tidak langsung banyak yang kebetulan cocok (> 3)
  let attempts = 0;
  while (countCorrectTiles(shuffled) > 3 && attempts < 15) {
    shuffled = shuffleArray(solved);
    attempts++;
  }
  return shuffled;
}

function countCorrectTiles(boardArr) {
  let count = 0;
  for (let i = 0; i < boardArr.length; i++) {
    if (boardArr[i] === i) count++;
  }
  return count;
}

function startPuzzleGame() {
  const cat = state.selectedCategory;
  state.board = createShuffledBoard();
  state.selectedPos = null;
  state.dragSrcPos = null;
  state.moves = 0;
  state.elapsedSeconds = 0;
  state.gameFinished = false;
  state.showNumbers = false;

  // Update HUD
  const badge = $('game-category-badge');
  badge.className = `pill ${cat.badgeClass}`;
  badge.textContent = `${cat.icon} ${cat.name}`;
  $('game-player-badge').textContent = `👤 ${state.player.nama} (${state.player.angkatan})`;
  $('game-category-title').textContent = `${cat.title} (5×5)`;
  $('game-origin-text').textContent = `📍 Asal: ${cat.origin}`;

  $('ref-thumb-img').src = cat.image;
  $('peek-full-img').src = cat.image;
  $('peek-overlay').classList.add('hidden');
  $('ref-preview-box').classList.remove('hidden');
  $('btn-toggle-ref').textContent = 'Sembunyikan';
  $('btn-toggle-numbers').textContent = '🔢 Nomor Bantuan: OFF';
  $('puzzle-board').classList.remove('show-numbers');
  $('timer-chip').classList.remove('danger');

  renderPuzzleBoard();
  updateGameStatsUI();
  showScreen('screen-game');
  startTimer();
}

function renderPuzzleBoard() {
  const boardEl = $('puzzle-board');
  const imgUrl = state.selectedCategory.image;
  boardEl.innerHTML = '';

  state.board.forEach((tileIndex, pos) => {
    const tile = document.createElement('div');
    tile.className = 'puzzle-tile';
    tile.draggable = true;
    tile.dataset.pos = pos;

    // Posisi potongan gambar asli untuk tileIndex (0..24)
    const origRow = Math.floor(tileIndex / GRID_SIZE);
    const origCol = tileIndex % GRID_SIZE;
    const bgPosX = (origCol * 100) / (GRID_SIZE - 1);
    const bgPosY = (origRow * 100) / (GRID_SIZE - 1);

    tile.style.backgroundImage = `url("${imgUrl}")`;
    tile.style.backgroundPosition = `${bgPosX}% ${bgPosY}%`;

    if (tileIndex === pos) {
      tile.classList.add('correct');
    }
    if (state.selectedPos === pos) {
      tile.classList.add('selected');
    }

    const numSpan = document.createElement('span');
    numSpan.className = 'tile-num';
    numSpan.textContent = tileIndex + 1;
    tile.appendChild(numSpan);

    // Tap / Click to swap
    tile.addEventListener('click', () => handleTileClick(pos));

    // Drag & Drop handlers
    tile.addEventListener('dragstart', (e) => {
      if (state.gameFinished) return;
      state.dragSrcPos = pos;
      tile.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(pos));
    });

    tile.addEventListener('dragend', () => {
      tile.classList.remove('dragging');
      boardEl.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'));
    });

    tile.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      tile.classList.add('drag-over');
    });

    tile.addEventListener('dragleave', () => {
      tile.classList.remove('drag-over');
    });

    tile.addEventListener('drop', (e) => {
      e.preventDefault();
      tile.classList.remove('drag-over');
      const srcPos = state.dragSrcPos;
      if (srcPos !== null && srcPos !== pos) {
        swapTiles(srcPos, pos);
      }
      state.dragSrcPos = null;
    });

    boardEl.appendChild(tile);
  });
}

function handleTileClick(pos) {
  if (state.gameFinished) return;

  if (state.selectedPos === null) {
    state.selectedPos = pos;
    SFX.click();
    renderPuzzleBoard();
  } else if (state.selectedPos === pos) {
    state.selectedPos = null;
    SFX.click();
    renderPuzzleBoard();
  } else {
    const firstPos = state.selectedPos;
    state.selectedPos = null;
    swapTiles(firstPos, pos);
  }
}

function swapTiles(posA, posB) {
  if (state.gameFinished) return;

  const beforeCorrect = countCorrectTiles(state.board);
  [state.board[posA], state.board[posB]] = [state.board[posB], state.board[posA]];
  state.moves++;

  const afterCorrect = countCorrectTiles(state.board);
  if (afterCorrect > beforeCorrect) {
    SFX.snap();
  } else {
    SFX.swap();
  }

  renderPuzzleBoard();
  updateGameStatsUI();

  if (afterCorrect === TOTAL_TILES) {
    finishPuzzleGame(false);
  }
}

function updateGameStatsUI() {
  const correct = countCorrectTiles(state.board);
  $('game-progress').textContent = `${correct}/${TOTAL_TILES}`;
  $('game-moves').textContent = state.moves;
  $('game-timer').textContent = formatTime(state.elapsedSeconds);
  const pct = Math.round((correct / TOTAL_TILES) * 100);
  $('puzzle-progress-fill').style.width = `${pct}%`;
}

function startTimer() {
  stopTimer();
  state.timerInterval = setInterval(() => {
    if (state.gameFinished) return;
    state.elapsedSeconds++;
    $('game-timer').textContent = formatTime(state.elapsedSeconds);

    const remaining = MAX_TIME_SECONDS - state.elapsedSeconds;
    if (remaining <= 30) {
      $('timer-chip').classList.add('danger');
    }
    if (state.elapsedSeconds >= MAX_TIME_SECONDS) {
      finishPuzzleGame(true);
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function finishPuzzleGame(timedOut) {
  if (state.gameFinished) return;
  state.gameFinished = true;
  stopTimer();

  const score = countCorrectTiles(state.board);
  const completed = score === TOTAL_TILES;
  const cat = state.selectedCategory;

  const entry = {
    id: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    nama: state.player.nama,
    prodi: state.player.prodi,
    angkatan: state.player.angkatan,
    identityKey: state.player.identityKey,
    categoryId: cat.id,
    categoryName: cat.name,
    itemTitle: cat.title,
    score,
    totalTiles: TOTAL_TILES,
    timeSeconds: state.elapsedSeconds,
    moves: state.moves,
    completed,
    timestamp: Date.now()
  };

  const entries = loadLeaderboard();
  entries.push(entry);
  saveLeaderboard(entries);

  state.lastFinishedEntryId = entry.id;
  state.lastPlaySummary = {
    category: cat,
    score,
    timeSeconds: state.elapsedSeconds,
    moves: state.moves,
    completed
  };

  // Tampilkan modal selesai
  SFX.finish(completed);
  if (completed) {
    launchConfetti();
    $('finish-badge').textContent = '🏆';
    $('finish-title').textContent = 'Puzzle Tuntas 25/25! 🎉';
    $('finish-comment').textContent =
      state.elapsedSeconds <= 90
        ? 'Gokil parah! Kecepatanmu kayak kilat, anak Nusantara sejati! ⚡🇮🇩'
        : 'Slay banget! Kamu berhasil menyatukan 25 keping budaya Nusantara! ✨';
  } else {
    $('finish-badge').textContent = '🧩';
    $('finish-title').textContent = 'Sesi Puzzle Selesai!';
    $('finish-comment').textContent =
      score >= 15
        ? 'Keren, sudah hampir selesai! Yuk coba lagi buat tembus 25/25!'
        : 'Nice try! Kenali detail gambarnya dan gaskeun lagi next round!';
  }

  const reasonEl = $('finish-reason');
  if (timedOut) {
    reasonEl.textContent = 'Waktu habis! Progres akhirmu otomatis tercatat di dashboard.';
    reasonEl.classList.remove('hidden');
  } else {
    reasonEl.classList.add('hidden');
  }

  $('finish-score').textContent = `${score}/${TOTAL_TILES}`;
  $('finish-time').textContent = formatTime(state.elapsedSeconds);
  $('finish-moves').textContent = state.moves;
  $('finish-fact-title').textContent = `Tahukah Kamu? • ${cat.title} (${cat.origin})`;
  $('finish-fact-text').textContent = cat.fact;

  $('popup-finish').classList.remove('hidden');
}

/* =========================================================
   LAYAR 4: DASHBOARD & PAPAN PERINGKAT LOKAL
   ========================================================= */
function openDashboardScreen() {
  stopTimer();
  renderLastPlayBanner();
  renderDashboardStats();
  renderLeaderboardTable();
  showScreen('screen-dashboard');
}

function renderLastPlayBanner() {
  const banner = $('last-play-banner');
  if (!state.lastPlaySummary) {
    banner.classList.add('hidden');
    return;
  }

  const { category, score, timeSeconds, moves, completed } = state.lastPlaySummary;
  $('last-play-img').src = category.image;
  $('last-play-cat').textContent = `${category.icon} ${category.name}`;
  $('last-play-status').textContent = completed
    ? `✅ Tuntas 25/25 • ${formatTime(timeSeconds)} • ${moves} langkah`
    : `🧩 Skor ${score}/25 • ${formatTime(timeSeconds)}`;
  $('last-play-title').textContent = `${category.title} — ${category.origin}`;
  $('last-play-fact').textContent = category.fact;
  banner.classList.remove('hidden');
}

function renderDashboardStats() {
  const allEntries = sortLeaderboard(loadLeaderboard());

  // KPI 1: Total Sesi
  $('kpi-total-players').textContent = allEntries.length;

  // KPI 2 & 3: Rekor tercepat & jumlah sempurna
  const perfectEntries = allEntries.filter((e) => e.score === TOTAL_TILES);
  $('kpi-perfect-count').textContent = perfectEntries.length;
  $('kpi-best-time').textContent =
    perfectEntries.length > 0 ? formatTime(perfectEntries[0].timeSeconds) : '--:--';

  // Hitung partisipasi prodi
  const prodiCounts = {};
  const catCounts = {};
  window.PUZZLE_CATEGORIES.forEach((c) => {
    catCounts[c.id] = 0;
  });

  allEntries.forEach((e) => {
    prodiCounts[e.prodi] = (prodiCounts[e.prodi] || 0) + 1;
    if (catCounts[e.categoryId] !== undefined) {
      catCounts[e.categoryId]++;
    }
  });

  const sortedProdis = Object.entries(prodiCounts).sort((a, b) => b[1] - a[1]);
  $('kpi-top-prodi').textContent = sortedProdis.length > 0 ? sortedProdis[0][0] : '-';

  // Podium Top 3
  const podiumSec = $('podium-section');
  const podiumGrid = $('podium-grid');
  if (allEntries.length === 0) {
    podiumSec.classList.add('hidden');
  } else {
    podiumSec.classList.remove('hidden');
    podiumGrid.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉'];
    allEntries.slice(0, 3).forEach((entry, i) => {
      const div = document.createElement('div');
      div.className = `podium-card rank-${i + 1}`;
      div.innerHTML = `
        <div class="podium-medal">${medals[i]}</div>
        <div class="podium-name">${escapeHtml(entry.nama)}</div>
        <div class="podium-meta">${escapeHtml(entry.prodi)} • Angkatan ${escapeHtml(entry.angkatan)}</div>
        <div class="podium-stats">
          <span class="podium-tag">🎯 ${entry.score}/${TOTAL_TILES}</span>
          <span class="podium-tag">⏱️ ${formatTime(entry.timeSeconds)}</span>
          <span class="podium-tag">👣 ${entry.moves}</span>
        </div>
      `;
      podiumGrid.appendChild(div);
    });
  }

  // Visual bar per kategori
  const catBarsEl = $('category-bars');
  catBarsEl.innerHTML = '';
  const maxCat = Math.max(1, ...Object.values(catCounts));
  window.PUZZLE_CATEGORIES.forEach((c) => {
    const count = catCounts[c.id] || 0;
    const pct = Math.round((count / maxCat) * 100);
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = `
      <div class="bar-row-head">
        <span>${c.icon} ${escapeHtml(c.name)}</span>
        <span>${count} main</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: ${pct}%; background: ${c.accent};"></div>
      </div>
    `;
    catBarsEl.appendChild(row);
  });

  // Visual bar top prodi
  const prodiBarsEl = $('prodi-bars');
  prodiBarsEl.innerHTML = '';
  if (sortedProdis.length === 0) {
    prodiBarsEl.innerHTML = '<p style="margin:0;font-size:0.84rem;color:var(--ink-muted);">Belum ada data partisipasi prodi.</p>';
  } else {
    const maxProdi = Math.max(1, sortedProdis[0][1]);
    sortedProdis.slice(0, 6).forEach(([prodiName, count]) => {
      const pct = Math.round((count / maxProdi) * 100);
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = `
        <div class="bar-row-head">
          <span>${escapeHtml(prodiName)}</span>
          <span>${count} pemain</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${pct}%;"></div>
        </div>
      `;
      prodiBarsEl.appendChild(row);
    });
  }
}

function renderLeaderboardTable() {
  const searchVal = $('filter-search').value.trim().toLowerCase();
  const catVal = $('filter-category').value;
  const prodiVal = $('filter-prodi').value;
  const angkatanVal = $('filter-angkatan').value;

  const filtered = sortLeaderboard(loadLeaderboard()).filter((entry) => {
    if (searchVal && !entry.nama.toLowerCase().includes(searchVal)) return false;
    if (catVal !== 'all' && entry.categoryId !== catVal) return false;
    if (prodiVal !== 'all' && entry.prodi !== prodiVal) return false;
    if (angkatanVal !== 'all' && String(entry.angkatan) !== angkatanVal) return false;
    return true;
  });

  const tbody = $('leaderboard-body');
  const emptyEl = $('leaderboard-empty');
  tbody.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  filtered.forEach((entry, idx) => {
    const tr = document.createElement('tr');
    if (entry.id === state.lastFinishedEntryId) {
      tr.classList.add('highlight-row');
    }

    const rankBadge = idx === 0 ? '🥇 1' : idx === 1 ? '🥈 2' : idx === 2 ? '🥉 3' : String(idx + 1);
    const isPerfect = entry.score === TOTAL_TILES;

    tr.innerHTML = `
      <td><strong>${rankBadge}</strong></td>
      <td><strong>${escapeHtml(entry.nama)}</strong></td>
      <td>${escapeHtml(entry.prodi)}</td>
      <td>${escapeHtml(entry.angkatan)}</td>
      <td>${escapeHtml(entry.categoryName)} <small style="color:var(--ink-muted);">(${escapeHtml(entry.itemTitle || '-')})</small></td>
      <td><span class="score-pill ${isPerfect ? '' : 'partial'}">${entry.score}/${TOTAL_TILES}</span></td>
      <td><strong>${formatTime(entry.timeSeconds)}</strong></td>
      <td>${entry.moves}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* =========================================================
   EKSPOR CSV & RESET ADMIN
   ========================================================= */
function exportLeaderboardCSV() {
  const entries = sortLeaderboard(loadLeaderboard());
  if (entries.length === 0) {
    alert('Belum ada data peringkat untuk diekspor.');
    return;
  }

  const header = ['Peringkat', 'Nama', 'Prodi', 'Angkatan', 'Kategori', 'Budaya', 'Skor', 'Waktu', 'Langkah'];
  const rows = entries.map((e, i) => [
    i + 1,
    `"${String(e.nama).replace(/"/g, '""')}"`,
    `"${String(e.prodi).replace(/"/g, '""')}"`,
    e.angkatan,
    `"${String(e.categoryName).replace(/"/g, '""')}"`,
    `"${String(e.itemTitle || '').replace(/"/g, '""')}"`,
    `${e.score}/${TOTAL_TILES}`,
    formatTime(e.timeSeconds),
    e.moves
  ]);

  const csvContent = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `peringkat-puzzle-budaya-nusantara-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* =========================================================
   MODAL KONFIRMASI, PIN & KREDIT GAMBAR
   ========================================================= */
function openConfirmModal(title, message, onOk) {
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = message;
  state.confirmCallback = onOk;
  $('modal-confirm').classList.remove('hidden');
}

function renderCredits() {
  const list = $('credits-list');
  list.innerHTML = '';
  (window.IMAGE_CREDITS || []).forEach((c) => {
    const div = document.createElement('div');
    div.className = 'credit-item';
    div.innerHTML = `
      <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.item)}" />
      <div class="credit-meta">
        <strong>${escapeHtml(c.item)}</strong> (${escapeHtml(c.category)})<br />
        Foto oleh ${escapeHtml(c.author)} • Lisensi: ${escapeHtml(c.license)}<br />
        <a href="${escapeHtml(c.sourceUrl)}" target="_blank" rel="noopener noreferrer">Sumber Wikimedia Commons ↗</a>
      </div>
    `;
    list.appendChild(div);
  });
}

/* =========================================================
   EVENT BINDING & INISIALISASI
   ========================================================= */
function init() {
  try {
    const savedSound = localStorage.getItem(STORAGE_KEY_SOUND);
    if (savedSound !== null) state.soundEnabled = savedSound === 'true';
  } catch {
    // ignore
  }
  updateSoundUI();
  populateSelects();
  renderCredits();

  // Topbar
  $('brand-home').addEventListener('click', () => {
    if ($('screen-game').classList.contains('active') && !state.gameFinished) {
      openConfirmModal('Keluar dari Puzzle?', 'Progres puzzle yang sedang berjalan belum disimpan. Yakin mau kembali ke beranda?', () => {
        stopTimer();
        state.gameFinished = true;
        showScreen('screen-home');
      });
    } else {
      showScreen('screen-home');
    }
  });

  $('btn-nav-dashboard').addEventListener('click', () => {
    SFX.click();
    if ($('screen-game').classList.contains('active') && !state.gameFinished) {
      openConfirmModal('Buka Dashboard?', 'Puzzle yang sedang berjalan akan dihentikan tanpa disimpan. Lanjutkan?', () => {
        stopTimer();
        state.gameFinished = true;
        openDashboardScreen();
      });
    } else {
      openDashboardScreen();
    }
  });

  $('btn-sound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    try {
      localStorage.setItem(STORAGE_KEY_SOUND, String(state.soundEnabled));
    } catch {
      // ignore
    }
    updateSoundUI();
    if (state.soundEnabled) SFX.click();
  });

  // Home screen
  $('player-form').addEventListener('submit', handleStartForm);
  $('btn-open-dashboard').addEventListener('click', () => {
    SFX.click();
    openDashboardScreen();
  });

  // Select screen
  $('btn-gacha-random').addEventListener('click', triggerRandomGacha);
  $('btn-toggle-peek-cards').addEventListener('click', () => {
    SFX.click();
    state.openMode = !state.openMode;
    renderCategoryGrid();
  });

  // Puzzle controls
  $('btn-toggle-ref').addEventListener('click', () => {
    SFX.click();
    const box = $('ref-preview-box');
    const hidden = box.classList.toggle('hidden');
    $('btn-toggle-ref').textContent = hidden ? 'Tampilkan' : 'Sembunyikan';
  });

  $('btn-peek-hold').addEventListener('click', () => {
    if (state.gameFinished) return;
    SFX.click();
    const overlay = $('peek-overlay');
    overlay.classList.remove('hidden');
    if (state.peekTimeout) clearTimeout(state.peekTimeout);
    state.peekTimeout = setTimeout(() => {
      overlay.classList.add('hidden');
    }, 3000);
  });

  $('btn-toggle-numbers').addEventListener('click', () => {
    SFX.click();
    state.showNumbers = !state.showNumbers;
    $('puzzle-board').classList.toggle('show-numbers', state.showNumbers);
    $('btn-toggle-numbers').textContent = state.showNumbers
      ? '🔢 Nomor Bantuan: ON'
      : '🔢 Nomor Bantuan: OFF';
  });

  $('btn-reshuffle').addEventListener('click', () => {
    if (state.gameFinished) return;
    openConfirmModal('Acak Ulang Kotak?', 'Posisi 25 kotak akan diacak ulang, namun timer tetap berjalan. Lanjutkan?', () => {
      SFX.flip();
      state.board = createShuffledBoard();
      state.selectedPos = null;
      renderPuzzleBoard();
      updateGameStatsUI();
    });
  });

  $('btn-finish-early').addEventListener('click', () => {
    if (state.gameFinished) return;
    const correct = countCorrectTiles(state.board);
    openConfirmModal(
      'Selesaikan Sekarang?',
      `Saat ini baru ${correct} dari ${TOTAL_TILES} kotak yang pas. Yakin mau menyimpan hasil sekarang?`,
      () => finishPuzzleGame(false)
    );
  });

  // Finish modal
  $('btn-go-dashboard').addEventListener('click', () => {
    SFX.click();
    $('popup-finish').classList.add('hidden');
    openDashboardScreen();
  });

  // Dashboard filters & actions
  ['filter-search', 'filter-category', 'filter-prodi', 'filter-angkatan'].forEach((id) => {
    $(id).addEventListener('input', renderLeaderboardTable);
    $(id).addEventListener('change', renderLeaderboardTable);
  });

  $('btn-play-again').addEventListener('click', () => {
    SFX.click();
    $('input-nama').value = '';
    $('select-prodi').value = '';
    $('select-angkatan').value = '';
    hideFormAlert();
    showScreen('screen-home');
    $('input-nama').focus();
  });

  $('btn-export-csv').addEventListener('click', () => {
    SFX.click();
    exportLeaderboardCSV();
  });

  $('btn-reset-board').addEventListener('click', () => {
    SFX.click();
    $('input-admin-pin').value = '';
    $('pin-error').classList.add('hidden');
    $('modal-pin').classList.remove('hidden');
    $('input-admin-pin').focus();
  });

  // Confirm modal
  $('btn-confirm-cancel').addEventListener('click', () => {
    $('modal-confirm').classList.add('hidden');
    state.confirmCallback = null;
  });
  $('btn-confirm-ok').addEventListener('click', () => {
    $('modal-confirm').classList.add('hidden');
    if (typeof state.confirmCallback === 'function') {
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      cb();
    }
  });

  // PIN modal
  $('btn-pin-cancel').addEventListener('click', () => {
    $('modal-pin').classList.add('hidden');
  });
  $('btn-pin-confirm').addEventListener('click', () => {
    const pin = $('input-admin-pin').value.trim();
    if (pin !== ADMIN_PIN) {
      const err = $('pin-error');
      err.textContent = 'PIN salah! Coba lagi ya.';
      err.classList.remove('hidden');
      return;
    }
    localStorage.removeItem(STORAGE_KEY_LEADERBOARD);
    state.lastFinishedEntryId = null;
    state.lastPlaySummary = null;
    $('modal-pin').classList.add('hidden');
    renderLastPlayBanner();
    renderDashboardStats();
    renderLeaderboardTable();
  });

  // Credits modal
  $('btn-open-credits').addEventListener('click', () => {
    SFX.click();
    $('modal-credits').classList.remove('hidden');
  });
  $('btn-close-credits').addEventListener('click', () => {
    $('modal-credits').classList.add('hidden');
  });
}

document.addEventListener('DOMContentLoaded', init);
