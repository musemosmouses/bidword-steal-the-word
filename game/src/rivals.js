// rivals.js — the three AI rivals of BIDWORD v3: who they are, how they bid,
// and how each one finds the best word in its own rack.
// Written fresh for v3. The bidding is deliberately simple: every rival has
// a ceiling price for a tile, and it raises while the price is under it.
const RIVALS = [
  {
    id: "mabel",
    name: "Mabel",
    title: "the Cautious",
    color: "#7fb069",
    blurb: "Bids low and folds early. She only pays for letters she truly needs.",
    // Mabel will not chase a tile past sixteen coins over its face value.
    // She is cautious, not a pushover: a higher ceiling than the first draft
    // so she actually wins lots instead of watching Rex and Ivy take them all.
    // (Ceilings are total bids, not multiples: a +5 raise has to fit under
    // the ceiling or she folds.)
    ceiling: function (tile, game) {
      return LETTER_VALUES[tile] + 16;
    },
    raiseBy: function (tile, game) {
      return 5;
    }
  },
  {
    id: "rex",
    name: "Rex",
    title: "the Aggressive",
    color: "#e07a5f",
    blurb: "Overbids and chases vowels and big letters. He burns coins fast.",
    // Rex pays up to twice face value plus eighteen, more for vowels and big tiles.
    ceiling: function (tile, game) {
      const base = LETTER_VALUES[tile] * 2 + 18;
      const bonus = "AEIOU".includes(tile) || LETTER_VALUES[tile] >= 4 ? 5 : 0;
      return Math.round(base + bonus);
    },
    raiseBy: function (tile, game) {
      return 10;
    }
  },
  {
    id: "ivy",
    name: "Ivy",
    title: "the Vowel-Hunter",
    color: "#b388eb",
    blurb: "Pays a premium for A, E, I, O, U. Vowels are her whole game.",
    // Ivy pays a good deal over face value for consonants, much more for vowels.
    ceiling: function (tile, game) {
      return LETTER_VALUES[tile] + ("AEIOU".includes(tile) ? 22 : 12);
    },
    raiseBy: function (tile, game) {
      return "AEIOU".includes(tile) ? 10 : 5;
    }
  }
];

function rivalById(id) {
  for (const r of RIVALS) if (r.id === id) return r;
  return null;
}

// What a rival does on its turn: "raise5", "raise10", or "pass".
// A rival raises while the current bid is under its ceiling for this tile
// and it can still afford the raise. A small seeded jitter keeps two games
// with the same seed from playing out identically.
function rivalBid(rival, game, rng) {
  const tile = game.deck[game.lotIndex];
  const coins = game.coins[rival.id];
  const bid = game.currentBid;
  if (coins < bid + 5) return "pass";
  let ceiling = rival.ceiling(tile, game);
  // A little jitter (+/- 2) so rivals are not perfectly predictable.
  ceiling += Math.floor(rng() * 5) - 2;
  // The final stretch gets hotter: rivals bid a little higher in later lots,
  // so the endgame escalates instead of staying flat (lot 6 onward, +1/lot).
  ceiling += Math.max(0, game.lotIndex - 4);
  if (bid >= ceiling) return "pass";
  const step = rival.raiseBy(tile, game);
  if (bid + step > ceiling && bid + 5 > ceiling) return "pass";
  if (bid + step > ceiling) return "raise5";
  return step === 10 ? "raise10" : "raise5";
}

// The best word a rival can spell from its own rack (same search the
// player gets from the preview chip). Returns { word, points } or null.
function rivalBestWord(rack) {
  return bestWordForRack(rack);
}

// Expose the rivals for the page and for the playtest harness.
window.RIVALS = RIVALS;
window.rivalById = rivalById;
window.rivalBid = rivalBid;
window.rivalBestWord = rivalBestWord;
