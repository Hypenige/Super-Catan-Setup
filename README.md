# Super Catan Setup

Makes big Catan boards from the pieces you own, then has bots play thousands of games on them to find one where every seat wins about equally often. It runs on your own computer.

## Use it

1. Download [`fair-catan.html`](fair-catan.html) and double-click it. It opens in Chrome, Edge or Firefox. Nothing to install, and it works offline.
2. Choose players, islands and whether you play Cities & Knights, then press **Find a fair board**.
3. Print the result and build it. The picture shows where each border piece goes, including the barbarian track.

**Wide, all 70 hexes** is the official Seafarers 5-6 border made one hex wider, using two single border pieces from the base 5-6 box that the official layout leaves over. The fit was worked out from rulebook diagrams, so trust your real pieces over the picture. **Official, 63 hexes** is the rulebook's own border.

## How it decides

1. It draws candidate boards that follow the setup rules: no touching 6s and 8s, none of them on gold, no ports sharing a corner, and never more pieces than your boxes hold.
2. Bots play on every candidate, starting in different places each game. The fairest ones get more games.
3. The best board plays a fresh set of games that the search never saw. Only those count towards the verdict.

A board's unfairness score adds up three things (seats count double, because nobody chooses their seat), and a fair board has to pass all three:

- **Seats:** every seat wins within 2.5 percentage points of an even share, after allowing for luck.
- **Starting spots:** how much more some starting places win than others, typically (root mean square) no more than 6 points.
- **Winner's lead:** how far the winner finishes ahead of the other players' average, as a share of the winner's points. The limit is 36%. Someone always wins, so this never gets near zero: test boards ranged from about 32% to 37%.

The last two limits are our own choice, based on 56 test boards. Open **Fairness results** and tick the box there to see each starting spot's win rate on the board.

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
