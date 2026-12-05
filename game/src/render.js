// render.js — renders the four screens of BIDWORD v3 into #app.
// Title/How-to, Auction, Build, Results. One render(game) redraws the whole
// screen; the buttons call the game functions, then re-render. The best-word
// preview chip appears on every screen so the player always sees their best
// word, and the steal panel on the build screen shows the word each rival
// tile completes.
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function tileHtml(letter, extra) {
  return '<span class="tile' + (extra ? " " + extra : "") + '">' + esc(letter) +
    '<span class="tile-val">' + LETTER_VALUES[letter] + "</span></span>";
}

function progressDots(game) {
  let dots = '<div class="dots" aria-label="Auction progress">';
  for (let i = 0; i < LOT_COUNT; i++) {
    const cls = i < game.lotIndex ? "dot done" : i === game.lotIndex ? "dot now" : "dot";
    dots += '<span class="' + cls + '"></span>';
  }
  return dots + "</div>";
}

// The live preview chip: the best word the player can spell right now.
function previewChip(game) {
  const best = bestPreview(game);
  if (!best) return '<div class="chip">No word yet — win more tiles!</div>';
  return '<div class="chip">Best word: <b>' + esc(best.word) + "</b> · " + best.points + " pts</div>";
}

function playerRow(game, id, label) {
  const name = id === "you" ? "You" : rivalById(id).name + " <span class='dim'>" + rivalById(id).title + "</span>";
  const tiles = game.racks[id].map((t) => tileHtml(t, "small")).join("");
  const leader = game.highBidder === id ? ' <span class="leader">leads ' + game.currentBid + "</span>" : "";
  const turnMark = game.turn === id && game.phase === "auction" ? ' <span class="turn-mark">●</span>' : "";
  return '<div class="player-row' + (id === "you" ? " me" : "") + '">' +
    '<div class="player-name">' + name + leader + turnMark + "</div>" +
    '<div class="player-coins">' + game.coins[id] + " coins</div>" +
    '<div class="player-tiles">' + tiles + "</div></div>";
}

function renderTitle(game) {
  return '<div class="screen title-screen">' +
    '<h1>BIDWORD</h1>' +
    '<p class="tagline">The Letter Auction: Steal the Word</p>' +
    '<p class="howto">10 auctions · 3 AI rivals · 100 coins · 1 steal —<br>spell a word to steal it.</p>' +
    '<div class="rules">' +
    "<p><b>Bid</b> for letter tiles. Highest bid takes the tile.</p>" +
    "<p><b>Build</b> one word from your rack. Longer words score more.</p>" +
    "<p><b>Steal</b> — stuck? Spell a word with a rival tile to take it.</p>" +
    "</div>" +
    '<button class="big" onclick="uiStart()">Start the auction</button>' +
    '<button onclick="uiDaily()">Daily challenge</button>' +
    '<p class="seed">' + esc(game.mode || "Arcade") + " #" + game.seed + " · press B to bid, N for +10, P to pass</p>" +
    "</div>";
}

function renderAuction(game) {
  const tile = lotTile(game);
  const leader = game.highBidder
    ? (game.highBidder === "you" ? "You" : rivalById(game.highBidder).name) + " leads at " + game.currentBid
    : "No bids yet — the lot is yours to open.";
  const canRaise = playerCanRaise(game);
  const myTurn = game.phase === "auction" && game.turn === "you";
  const log = game.bidLog.slice(-6).map((l) => "<li>" + esc(l) + "</li>").join("");
  return '<div class="screen auction-screen">' +
    '<div class="topbar">' + progressDots(game) +
    '<div class="lot-label">Lot ' + (game.lotIndex + 1) + " of " + LOT_COUNT + "</div></div>" +
    '<div class="lot">' +
    '<div class="lot-tile">' + tileHtml(tile, "big") + "</div>" +
    '<div class="lot-info"><div class="bid-line">' + esc(leader) + "</div>" +
    '<div class="lot-hint">' + (myTurn ? "Your turn — raise or pass." : "Waiting for " + (game.turn === "you" ? "you" : rivalById(game.turn).name) + "…") + "</div>" +
    previewChip(game) + "</div></div>" +
    '<div class="players">' +
    playerRow(game, "you", "You") + playerRow(game, "mabel") + playerRow(game, "rex") + playerRow(game, "ivy") +
    "</div>" +
    '<div class="actions">' +
    '<button onclick="uiRaise5()" ' + (myTurn && canRaise && game.coins.you >= game.currentBid + 5 ? "" : "disabled") + ">Raise +5</button>" +
    '<button onclick="uiRaise10()" ' + (myTurn && canRaise && game.coins.you >= game.currentBid + 10 ? "" : "disabled") + ">Raise +10</button>" +
    '<button onclick="uiPass()" ' + (myTurn ? "" : "disabled") + ">Pass</button>" +
    "</div>" +
    '<ul class="log">' + log + "</ul>" +
    "</div>";
}

function renderBuild(game) {
  const rack = game.racks.you.map((t, i) => {
    const used = game.usedTiles.includes(i);
    return '<button class="rack-tile' + (used ? " used" : "") + '" onclick="uiPick(' + i + ')" ' + (used ? "disabled" : "") + ">" + tileHtml(t) + "</button>";
  }).join("");
  const options = game.stealOptionsCache || stealOptions(game);
  let stealHtml;
  if (game.stealUsed && game.stolenTile) {
    stealHtml = '<div class="steal-note">Steal used — you took ' + esc(game.stolenTile.letter) +
      " from " + esc(game.stolenTile.from) + " by spelling " + esc(game.stolenTile.word) + ".</div>";
  } else if (!options.length) {
    stealHtml = '<div class="steal-note">No rival tile completes a word with your rack — win more tiles first.</div>';
  } else {
    stealHtml = '<div class="steal-list">' + options.slice(0, 4).map((o) =>
      '<button class="steal-btn" onclick="uiSteal(\'' + o.rivalId + "', " + o.tileIndex + ')">Steal ' + esc(o.letter) +
      " from " + esc(o.rivalName) + " — " + esc(o.word) + " +" + o.points + "</button>").join("") + "</div>";
  }
  const word = game.currentWord || "—";
  const coinsBonus = Math.floor(game.coins.you / 10);
  return '<div class="screen build-screen">' +
    '<div class="topbar">' + progressDots(game) +
    '<div class="lot-label">Build your word</div></div>' +
    '<div class="word-line">' + esc(word) + "</div>" +
    previewChip(game) +
    '<div class="coins-line">Coins left: ' + game.coins.you + " → +" + coinsBonus +
    " pts bonus · each unused tile −2 pts</div>" +
    '<div class="rack">' + rack + "</div>" +
    '<div class="feedback">' + esc(game.feedback || "") + "</div>" +
    '<div class="steal-panel"><h2>Steal a tile — spell a word with it</h2>' + stealHtml + "</div>" +
    '<div class="actions">' +
    '<button class="big" onclick="uiSubmit()">Submit word</button>' +
    '<button onclick="uiUnpick()">Backspace</button>' +
    '<button onclick="uiClear()">Clear</button>' +
    '<button onclick="uiSkip()">Skip to results</button>' +
    "</div></div>";
}

function renderResults(game) {
  const rows = (game.results || []).map((r) => {
    const name = r.id === "you" ? "You" : rivalById(r.id).name;
    return '<tr class="' + (r.id === "you" ? "me" : "") + '">' +
      "<td>#" + r.rank + "</td><td>" + esc(name) + "</td>" +
      "<td>" + (r.word ? esc(r.word) : "—") + "</td>" +
      "<td>" + r.wordPoints + "</td><td>−" + r.unusedPenalty + "</td>" +
      "<td>+" + r.coinsBonus + "</td><td><b>" + r.total + "</b></td></tr>";
  }).join("");
  return '<div class="screen results-screen">' +
    "<h1>" + esc(resultsHeadline(game)) + "</h1>" +
    '<table class="results"><thead><tr><th>#</th><th>Player</th><th>Word</th><th>Points</th><th>Unused</th><th>Coins</th><th>Total</th></tr></thead>' +
    "<tbody>" + rows + "</tbody></table>" +
    '<button class="big" onclick="uiAgain()">Play again</button>' +
    '<button onclick="uiShare()">Copy score</button>' +
    '<p class="feedback">' + esc(game.shareFeedback || "") + "</p>" +
    "</div>";
}

function render(game) {
  const app = document.getElementById("app");
  if (!app) return;
  if (game.phase === "title") app.innerHTML = renderTitle(game);
  else if (game.phase === "auction") app.innerHTML = renderAuction(game);
  else if (game.phase === "build") app.innerHTML = renderBuild(game);
  else app.innerHTML = renderResults(game);
}

// Button handlers: run the game function, then re-render.
window.uiStart = function () { startGame(window.game); render(window.game); };
window.uiRaise5 = function () { raise(window.game, 5); render(window.game); };
window.uiRaise10 = function () { raise(window.game, 10); render(window.game); };
window.uiPass = function () { pass(window.game); render(window.game); };
window.uiPick = function (i) { pickTile(window.game, i); render(window.game); };
window.uiUnpick = function () { unpickTile(window.game); render(window.game); };
window.uiClear = function () { clearWord(window.game); render(window.game); };
window.uiSubmit = function () { submitWord(window.game); render(window.game); };
window.uiSkip = function () { finishWithoutWord(window.game); render(window.game); };
window.uiSteal = function (rivalId, tileIndex) { stealTile(window.game, rivalId, tileIndex); render(window.game); };
window.uiAgain = function () { window.game = createGame(Date.now() % 100000); render(window.game); };
window.uiDaily = function () { startDailyMode(); };
window.uiShare = function () {
  const game = window.game;
  if (!game || !game.results) return;
  const me = game.results.find((r) => r.id === "you");
  const text = "I scored " + me.total + " in BIDWORD - The Letter Auction: Steal the Word! My word: " +
    (me.word || "no word") + " (" + me.wordPoints + " pts). Can you beat it?";
  const done = function () { game.shareFeedback = "Score copied!"; render(game); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, done);
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }
};

window.render = render;
window.renderTitle = renderTitle;
window.renderAuction = renderAuction;
window.renderBuild = renderBuild;
window.renderResults = renderResults;
window.previewChip = previewChip;
window.progressDots = progressDots;
