# BIDWORD v3 — The Letter Auction: Steal the Word

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/musemosmouses/bidword-steal-the-word/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/musemosmouses/bidword-steal-the-word/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game people want to play: bid for letter tiles in a live auction, build one word from your rack, and — when you are stuck — **steal the letter you need by spelling a word with it**.

## How to play

- **Bid.** Ten single-tile lots. You and three AI rivals (Mabel the Cautious, Rex the Aggressive, Ivy the Vowel-Hunter) start with 100 coins and 3 tiles each. Raise +5 (B) or +10 (N), or Pass (P). The highest bid takes the tile. The final lots get hotter — rivals bid a little higher as the auction goes on.
- **Build.** Click your rack tiles to spell one word (2–8 letters), then Submit (Enter). Longer words score more: letter values × a length multiplier, +25 for a 7+ letter word. Unused tiles cost −2 each; leftover coins add +1 per 10.
- **Steal.** Stuck? Once per game, steal a rival tile — not by paying, but by spelling a word that uses it. The steal panel shows every rival tile with the word it completes ("Steal W → DRAW +12"). The tile joins your rack and you keep building.
- **Modes.** Arcade (a fresh random seed) or Daily (today's date as the seed — the same game for everyone, every day). Copy your score from the results screen to share it.

The best word in your rack is always visible (the preview chip), so you always know where you stand.

## Play it

Open `game/index.html` in a desktop browser — no install, no network. Or serve the folder:

```sh
python3 -m http.server 8080 --directory game
```

`?seed=42` picks a seed; `?shot=start|auction|build|end` jumps to a screen.

## Screenshots

`screenshots/` holds four real renders of the game: the title and how-to, a lot in progress with the preview chip, the build screen with a complete valid word and the steal panel, and the final table with all four players holding a word.

## Why this version

v1 ("The Letter Auction") reached R1 #627/5,671 with a plain letter auction — but its screenshots showed a half-working game. v2 ("Chain Market") added three-word chains and fell to R2 #4,555: the chain needed a paragraph to explain, and the judge reads a game in three seconds. v3 keeps v1's auction, fixes the presentation, and adds one twist in the wordplay itself: steal a letter by spelling a word with it.

## Files

- `game/src/words.js` — letter values and the word list (~3,500 common words)
- `game/src/rivals.js` — the three rivals: who they are and how they bid
- `game/src/auction.js` — the auction: ten lots, raises, passes, lot resolution
- `game/src/build.js` — the build phase, the steal, scoring, results
- `game/src/render.js` — the four screens and the preview chip
- `game/src/main.js` — boot, keyboard, `?shot=` presets, Daily/Arcade modes
- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
