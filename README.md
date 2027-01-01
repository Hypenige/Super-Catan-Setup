# Super Catan Setup

Makes big Catan boards from the pieces you own, then has bots play thousands of games on them to find one where every seat wins about equally often. It runs on your own computer.

## Use it

1. Download [`fair-catan.html`](fair-catan.html) and double-click it. It opens in Chrome, Edge or Firefox. Nothing to install, and it works offline.
2. Choose players, islands and whether you play Cities & Knights, then press **Find a fair board**.
3. Print the result and build it.

## How it decides

1. It draws candidate boards that follow the setup rules: no touching 6s and 8s, none of them on gold, no ports sharing a corner, and never more pieces than your boxes hold.
2. Bots play on every candidate. The most even ones get more games.
3. The best board plays a fresh set of games that the search never saw. Only those count towards the verdict.

"Fair" means every seat is within 2.5 percentage points of an even share of wins, after allowing for luck.

## What the bots play

Building, ships, ports, bank trades, simple one-for-one player trades, the robber, development cards, Longest Route, Largest Army, island bonus points, and the 5-6 player paired turns. With Cities & Knights: commodities, city improvements, metropolises, knights, walls, barbarian attacks and progress cards.

Simplified or left out:

- Knights count for defence and chasing the robber, but don't stand on the board or block roads.
- Alchemy, Invention, Diplomacy and Intrigue cards do nothing when drawn.
- Ships don't move once built, and there is no pirate.
- The bots are decent, not expert. A fair result means fair between equally skilled bots, which is good evidence for people but not proof.
- House choices, not official rules: 12 points to win with several islands (14 with Cities & Knights), and 1 extra point for your first settlement on each new island.

## Files

- `src/engine.js` board generator, rules and bots; `src/app.html` the page; `node build.js` joins them into `fair-catan.html`
- `test/engine.test.js` checks (`node test/engine.test.js`)
- `data/`, `docs/catan-reference.md` every piece and rule looked up from the rulebooks
