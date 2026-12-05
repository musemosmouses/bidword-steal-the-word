// auction.js — the auction state machine for BIDWORD v3.
// Ten single-tile lots. Each lot runs in rounds: every player who has not
// passed gets one turn per round, in a rotating order. A round with no raise
// ends the lot and the high bidder wins the tile. The high bidder never bids
// against themselves — when their turn comes round again they sit out.
const LOT_COUNT = 10;
const START_TILES_EACH = 3;
const TURN_ORDER = ["you", "mabel", "rex", "ivy"];

// The tile on the block for the current lot. The deck is laid out as:
// first 12 tiles are the starting racks (3 per player), then the 10 lots.
function lotTile(game) {
  return game.deck[START_TILES_EACH * 4 + game.lotIndex];
}

// Set up a fresh lot: no bid yet, nobody passed, turn order rotates so the
// player is not always first, and the log opens with the lot.
function startLot(game) {
  game.currentBid = 0;
  game.highBidder = null;
  game.passed = { you: false, mabel: false, rex: false, ivy: false };
  game.roundRaises = 0;
  game.actedThisRound = {};
  const shift = game.lotIndex % TURN_ORDER.length;
  game.turnOrder = TURN_ORDER.slice(shift).concat(TURN_ORDER.slice(0, shift));
  game.turn = game.turnOrder[0];
  game.bidLog = ["Lot " + (game.lotIndex + 1) + " of " + LOT_COUNT + " — " + lotTile(game) + " on the block."];
  runRivalTurns(game);
}

// Players who can still act this lot.
function activePlayers(game) {
  return game.turnOrder.filter((id) => !game.passed[id]);
}

// Move the turn to the next player who has not passed and has not acted
// this round. A round with no raise ends the lot.
function advanceTurn(game) {
  const order = game.turnOrder;
  let idx = order.indexOf(game.turn);
  for (let step = 1; step <= order.length; step++) {
    const next = order[(idx + step) % order.length];
    if (!game.passed[next] && !game.actedThisRound[next]) {
      game.turn = next;
      return;
    }
  }
  // Everybody left has acted this round: the round is over.
  if (game.roundRaises === 0) {
    resolveLot(game);
    return;
  }
  game.roundRaises = 0;
  game.actedThisRound = {};
  const first = order.find((id) => !game.passed[id]);
  if (!first) {
    resolveLot(game);
    return;
  }
  game.turn = first;
}

// The player raises the bid by 5 or 10. Only legal on the player's turn,
// while they have not passed and can afford it. The high bidder never bids
// against themselves, so a player who already leads cannot raise.
function raise(game, amount) {
  if (game.phase !== "auction" || game.turn !== "you" || game.passed.you) return false;
  if (game.highBidder === "you") return false;
  if (amount !== 5 && amount !== 10) return false;
  if (game.coins.you < game.currentBid + amount) return false;
  game.currentBid += amount;
  game.highBidder = "you";
  game.roundRaises += 1;
  game.actedThisRound.you = true;
  game.bidLog.push("You raise to " + game.currentBid + ".");
  advanceTurn(game);
  runRivalTurns(game);
  return true;
}

// The player passes this lot. Passing is free and final for the lot.
function pass(game) {
  if (game.phase !== "auction" || game.turn !== "you" || game.passed.you) return false;
  game.passed.you = true;
  game.actedThisRound.you = true;
  game.bidLog.push("You pass.");
  advanceTurn(game);
  runRivalTurns(game);
  return true;
}

// Run rival turns until it is the player's turn again or the lot resolves.
// The high bidder sits out their own turn (they never bid against themselves).
function runRivalTurns(game) {
  let guard = 0;
  while (game.phase === "auction" && game.turn !== "you" && guard++ < 50) {
    const rival = rivalById(game.turn);
    if (!rival) break;
    if (game.highBidder === rival.id) {
      game.actedThisRound[rival.id] = true;
      game.bidLog.push(rival.name + " holds at " + game.currentBid + ".");
      advanceTurn(game);
      continue;
    }
    const move = rivalBid(rival, game, game.rng);
    if (move === "raise10" || move === "raise5") {
      const step = move === "raise10" ? 10 : 5;
      game.currentBid += step;
      game.highBidder = rival.id;
      game.roundRaises += 1;
      game.actedThisRound[rival.id] = true;
      game.bidLog.push(rival.name + " raises to " + game.currentBid + ".");
    } else {
      game.passed[rival.id] = true;
      game.actedThisRound[rival.id] = true;
      game.bidLog.push(rival.name + " passes.");
    }
    advanceTurn(game);
  }
}

// The lot is over. The high bidder pays and takes the tile; with no bids
// at all the tile goes unsold. Then the next lot starts, or the build phase.
function resolveLot(game) {
  const tile = lotTile(game);
  if (game.highBidder) {
    game.coins[game.highBidder] -= game.currentBid;
    game.racks[game.highBidder].push(tile);
    const who = game.highBidder === "you" ? "You" : rivalById(game.highBidder).name;
    game.bidLog.push(who + " win " + tile + " for " + game.currentBid + ".");
  } else {
    game.bidLog.push(tile + " goes unsold — nobody bid.");
  }
  game.lotIndex += 1;
  if (game.lotIndex >= LOT_COUNT) {
    startBuild(game);
  } else {
    startLot(game);
  }
}

// Can the player raise right now? (Used by the renderer to disable the
// raise buttons when the player already leads the lot.)
function playerCanRaise(game) {
  return (
    game.phase === "auction" &&
    game.turn === "you" &&
    !game.passed.you &&
    game.highBidder !== "you" &&
    game.coins.you > game.currentBid
  );
}

// Expose the auction for the page and for the playtest harness.
window.LOT_COUNT = LOT_COUNT;
window.lotTile = lotTile;
window.startLot = startLot;
window.raise = raise;
window.pass = pass;
window.playerCanRaise = playerCanRaise;
window.runRivalTurns = runRivalTurns;
window.resolveLot = resolveLot;
