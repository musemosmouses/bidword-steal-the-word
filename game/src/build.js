// build.js — the build phase for BIDWORD v3: spelling a word from the rack,
// the steal (spell a word with a rival tile to take it), scoring, and the
// final results table. The steal is the v3 twist: it is a word challenge,
// not a purchase — you take a rival tile by showing you can use it.
function startBuild(game) {
  game.phase = "build";
  game.currentWord = "";
  game.usedTiles = [];
  game.stealUsed = false;
  game.stolenTile = null;
  game.feedback = "Build your word — click your rack tiles, then submit.";
  game.stealOptionsCache = stealOptions(game);
}

// The best word the player can spell from their rack right now. This is the
// live preview chip shown on every screen.
function bestPreview(game) {
  return bestWordForRack(game.racks.you);
}

// Click a rack tile to add its letter to the word being built.
function pickTile(game, index) {
  if (game.phase !== "build") return false;
  if (index < 0 || index >= game.racks.you.length) return false;
  if (game.usedTiles.includes(index)) return false;
  if (game.currentWord.length >= 8) return false;
  game.usedTiles.push(index);
  game.currentWord += game.racks.you[index];
  game.feedback = "";
  return true;
}

// Take the last letter back off the word (Backspace).
function unpickTile(game) {
  if (game.phase !== "build") return false;
  if (!game.currentWord.length) return false;
  game.usedTiles.pop();
  game.currentWord = game.currentWord.slice(0, -1);
  game.feedback = "";
  return true;
}

// Clear the whole word being built.
function clearWord(game) {
  if (game.phase !== "build") return false;
  game.currentWord = "";
  game.usedTiles = [];
  game.feedback = "";
  return true;
}

// Submit the word being built. A word under 2 letters or not in the list
// stays in the build phase with feedback; a valid word ends the game.
function submitWord(game) {
  if (game.phase !== "build") return false;
  const word = game.currentWord.toUpperCase();
  if (word.length < 2) {
    game.feedback = "Spell at least 2 letters first.";
    return false;
  }
  if (!isWord(word)) {
    game.feedback = '"' + word + '" is not a word yet — keep building.';
    return false;
  }
  game.playerWord = word;
  game.feedback = '"' + word + '" is valid — ' + wordScore(word) + " pts!";
  computeResults(game);
  game.phase = "results";
  return true;
}

// Finish without a word at all: the player scores on coins alone.
function finishWithoutWord(game) {
  if (game.phase !== "build") return false;
  game.playerWord = null;
  game.feedback = "No word — scoring on coins alone.";
  computeResults(game);
  game.phase = "results";
  return true;
}

// Every steal on offer: for each rival tile, the best word the player can
// spell using that tile plus their own rack. A tile only appears here when
// it completes a real word — that is what makes the steal a word challenge.
// Sorted best-first so the strongest steal is on top.
function stealOptions(game) {
  if (game.stealUsed) return [];
  const options = [];
  for (const rival of RIVALS) {
    const rack = game.racks[rival.id];
    for (let i = 0; i < rack.length; i++) {
      const letter = rack[i];
      const withTile = game.racks.you.concat([letter]);
      const found = bestWordForRack(withTile, letter);
      if (!found) continue;
      options.push({
        rivalId: rival.id,
        rivalName: rival.name,
        tileIndex: i,
        letter: letter,
        word: found.word,
        points: found.points
      });
    }
  }
  options.sort((a, b) => b.points - a.points || b.word.length - a.word.length);
  // A rival holding two of the same letter offers the same steal twice —
  // keep only the first per (rival, letter) so the panel never repeats itself.
  const seen = new Set();
  return options.filter((o) => {
    const key = o.rivalId + ":" + o.letter;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Steal a rival tile by spelling a word with it. The tile joins the player's
// rack, the steal is spent, and the player keeps building their final word
// from the bigger rack. The word that unlocked the tile is shown as proof.
function stealTile(game, rivalId, tileIndex) {
  if (game.phase !== "build" || game.stealUsed) return false;
  const options = stealOptions(game);
  const pick = options.find((o) => o.rivalId === rivalId && o.tileIndex === tileIndex);
  if (!pick) return false;
  game.racks[rivalId].splice(tileIndex, 1);
  game.racks.you.push(pick.letter);
  game.stealUsed = true;
  game.stolenTile = { letter: pick.letter, word: pick.word, from: pick.rivalName };
  game.feedback = "You stole " + pick.letter + " from " + pick.rivalName + " by spelling " + pick.word + "!";
  game.stealOptionsCache = stealOptions(game);
  return true;
}

// Score one player's final standing. word may be null (no word: coins only).
function scorePlayer(game, id, word) {
  const rack = game.racks[id];
  const wordPoints = word ? wordScore(word) : 0;
  const unused = word ? rack.length - word.length : rack.length;
  const coinsBonus = Math.floor(game.coins[id] / 10);
  return {
    id: id,
    word: word,
    wordPoints: wordPoints,
    unused: unused,
    unusedPenalty: unused * 2,
    coinsBonus: coinsBonus,
    total: wordPoints - unused * 2 + coinsBonus
  };
}

// Rank all four players and store the table. Rivals play their best word;
// a rival with no word in its rack scores on coins alone.
function computeResults(game) {
  const rows = [];
  rows.push(scorePlayer(game, "you", game.playerWord || null));
  for (const rival of RIVALS) {
    const best = rivalBestWord(game.racks[rival.id]);
    rows.push(scorePlayer(game, rival.id, best ? best.word : null));
  }
  rows.sort((a, b) => b.total - a.total || (b.wordPoints || 0) - (a.wordPoints || 0));
  rows.forEach((row, i) => { row.rank = i + 1; });
  game.results = rows;
  return rows;
}

// The player's rank in the finished table (1 = winner). Null before results.
function playerRank(game) {
  if (!game.results) return null;
  const row = game.results.find((r) => r.id === "you");
  return row ? row.rank : null;
}

// The results headline: a win reads as a win, anything else names the winner.
function resultsHeadline(game) {
  if (!game.results || !game.results.length) return "";
  const top = game.results[0];
  if (top.id === "you") return "You win the auction house!";
  const winner = top.id === "you" ? "You" : rivalById(top.id).name;
  return winner + " takes the night — you came #" + playerRank(game) + ".";
}

// Expose the build phase for the page and for the playtest harness.
window.startBuild = startBuild;
window.bestPreview = bestPreview;
window.pickTile = pickTile;
window.unpickTile = unpickTile;
window.clearWord = clearWord;
window.submitWord = submitWord;
window.finishWithoutWord = finishWithoutWord;
window.stealOptions = stealOptions;
window.stealTile = stealTile;
window.scorePlayer = scorePlayer;
window.computeResults = computeResults;
window.playerRank = playerRank;
window.resultsHeadline = resultsHeadline;
