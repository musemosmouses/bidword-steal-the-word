// main.js — boot for BIDWORD v3: create the game, run the auction, wire the
// keyboard and the ?shot= presets, and render the first screen.
// The ?shot= presets are also the playtest's way in: they auto-play the game
// to a chosen screen with a fixed seed, so every screenshot is reproducible.
function createGame(seed) {
  const rng = mulberry32(seed);
  const deck = makeDeck(rng);
  const game = {
    seed: seed,
    mode: "Arcade",
    rng: rng,
    deck: deck,
    coins: { you: 100, mabel: 100, rex: 100, ivy: 100 },
    racks: {
      you: deck.slice(0, 3),
      mabel: deck.slice(3, 6),
      rex: deck.slice(6, 9),
      ivy: deck.slice(9, 12)
    },
    lotIndex: 0,
    phase: "title",
    currentBid: 0,
    highBidder: null,
    passed: { you: false, mabel: false, rex: false, ivy: false },
    turn: "you",
    turnOrder: ["you", "mabel", "rex", "ivy"],
    roundRaises: 0,
    actedThisRound: {},
    bidLog: [],
    currentWord: "",
    usedTiles: [],
    stealUsed: false,
    stolenTile: null,
    feedback: "",
    stealOptionsCache: [],
    playerWord: null,
    results: null,
    shareFeedback: ""
  };
  return game;
}

// The Daily seed: today's date as YYYYMMDD, so everyone who plays today
// gets the same game. Arcade is a fresh random seed each time.
function dailySeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function startDailyMode() {
  window.game = createGame(dailySeed());
  window.game.mode = "Daily";
  startGame(window.game);
  render(window.game);
}

function startArcadeMode() {
  window.game = createGame(Date.now() % 100000);
  window.game.mode = "Arcade";
  startGame(window.game);
  render(window.game);
}

// Leave the title screen and open the first lot.
function startGame(game) {
  game.phase = "auction";
  game.lotIndex = 0;
  startLot(game);
}

// The playtest policy: the player raises +5 while they can, otherwise passes.
// One policy, used by every auto-play helper, so results are comparable.
function playtestPolicy(game) {
  if (game.phase !== "auction" || game.turn !== "you") return false;
  if (playerCanRaise(game) && game.coins.you >= game.currentBid + 5) {
    raise(game, 5);
  } else {
    pass(game);
  }
  return true;
}

// Auto-play lots until the game reaches the given lot index (staying in the
// auction phase), leaving it on the player's turn with a bid on the board.
function simulateToLot(game, targetLot) {
  startGame(game);
  let guard = 0;
  while (game.phase === "auction" && game.lotIndex < targetLot && guard++ < 500) {
    if (game.turn === "you") playtestPolicy(game);
    else runRivalTurns(game);
  }
  // Put a bid on the board for the screenshot, if the player can.
  if (game.phase === "auction" && game.turn === "you" && playerCanRaise(game)) {
    raise(game, 5);
  }
  return game;
}

// Auto-play all ten lots, then spell the best word in the build phase so the
// build screen shows a complete, valid word.
function simulateToBuild(game) {
  simulateToLot(game, LOT_COUNT);
  if (game.phase !== "build") return game;
  const best = bestPreview(game);
  if (best) {
    // Pick the tiles for the best word, in order, from the rack.
    const used = [];
    for (const letter of best.word) {
      const idx = game.racks.you.findIndex((t, i) => t === letter && !used.includes(i));
      if (idx === -1) break;
      used.push(idx);
    }
    if (used.length === best.word.length) {
      for (const idx of used) pickTile(game, idx);
    }
  }
  return game;
}

// Auto-play the whole game: all lots, then the best word, then results.
function simulateToEnd(game) {
  simulateToBuild(game);
  if (game.phase === "build") submitWord(game);
  return game;
}

// Read the ?shot= preset (start, auction, build, end) and the ?seed= seed.
function applyShot(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = (params.get("shot") || "start").toLowerCase();
  if (shot === "auction") simulateToLot(game, 4);
  else if (shot === "build") simulateToBuild(game);
  else if (shot === "end") simulateToEnd(game);
  return game;
}

// Keyboard: Enter = start (title), B = raise +5, N = raise +10, P = pass
// (auction); Enter = submit word, Backspace = take a letter back (build).
// The handler always reads window.game, never a closed-over game object:
// Play again and Daily mode replace window.game, and the keyboard must keep
// working on the new game.
function bindKeyboard() {
  window.addEventListener("keydown", (event) => {
    const game = window.game;
    if (!game) return;
    const key = event.key.toLowerCase();
    if (game.phase === "title" && key === "enter") { startGame(game); render(game); }
    else if (game.phase === "auction" && game.turn === "you") {
      if (key === "b") { raise(game, 5); render(game); }
      if (key === "n") { raise(game, 10); render(game); }
      if (key === "p") { pass(game); render(game); }
    } else if (game.phase === "build") {
      if (key === "enter") { submitWord(game); render(game); }
      if (key === "backspace") { event.preventDefault(); unpickTile(game); render(game); }
      if (key === "escape") { clearWord(game); render(game); }
    }
  });
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get("seed") || "42", 10) || 42;
  const game = createGame(seed);
  window.game = game;
  applyShot(game);
  bindKeyboard();
  render(game);
  return game;
}

document.addEventListener("DOMContentLoaded", boot);

// A compact summary of the game for the playtest harness to assert on.
function gameState(game) {
  return {
    phase: game.phase,
    lotIndex: game.lotIndex,
    coins: { ...game.coins },
    racks: {
      you: [...game.racks.you],
      mabel: [...game.racks.mabel],
      rex: [...game.racks.rex],
      ivy: [...game.racks.ivy]
    },
    currentWord: game.currentWord,
    playerWord: game.playerWord,
    stealUsed: game.stealUsed,
    results: game.results ? game.results.map((r) => ({ id: r.id, word: r.word, total: r.total, rank: r.rank })) : null
  };
}

// Expose the boot and the simulators for the page and the playtest harness.
window.createGame = createGame;
window.startGame = startGame;
window.dailySeed = dailySeed;
window.startDailyMode = startDailyMode;
window.startArcadeMode = startArcadeMode;
window.playtestPolicy = playtestPolicy;
window.simulateToLot = simulateToLot;
window.simulateToBuild = simulateToBuild;
window.simulateToEnd = simulateToEnd;
window.applyShot = applyShot;
window.gameState = gameState;
window.boot = boot;
