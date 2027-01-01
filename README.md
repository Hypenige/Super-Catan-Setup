# Super Catan Setup

Makes big, fair Catan boards for 3 to 6 players, using the real pieces in the 6th-edition base game, Seafarers and Cities & Knights, plus the 5-6 player box for each. Bots play thousands of games on every board to find one where no seat or starting spot has a real edge. It is one file that runs in your browser, on your own computer.

Seven scenarios, from one big island to a main island with smaller ones you sail to. The picture shows every hex, number, port and border piece, so you can build it on the table.

## Use it

1. Download [`fair-catan.html`](fair-catan.html) and double-click it. It opens in Chrome, Edge or Firefox. Nothing to install, and it works offline.
2. Choose players, a scenario and whether you play Cities & Knights, then press **Find a fair board**.
3. Print the result and build it. The picture shows where each border piece goes, including the barbarian track.

**Wide, all 70 hexes** is the official Seafarers 5-6 border made one hex wider, using two single border pieces from the base 5-6 box that the official layout leaves over. The fit was worked out from rulebook diagrams, so trust your real pieces over the picture. **Official, 63 hexes** is the rulebook's own border.

## Scenarios

| Scenario | Where you start | Bonus for your first settlement in each new area | Points to win (with Cities & Knights) |
|---|---|---|---|
| Main island and small islands | Main island only | 2 | 14 (16) |
| Treasure islands: all gold is on the small islands | Main island only | 2 | 14 (16) |
| Across the desert: a desert wall cuts off land | Main island only | 2 | 14 (16) |
| Ring island: gold island in a central lagoon | The ring only | 2 | 12 (14) |
| Fog islands: the sea between two islands is unexplored | Either visible island | none | 12 (14) |
| Several islands | Anywhere | 1 | 12 (14) |
| One big island | Anywhere | none | 10 (13) |

Main island, desert and fog follow the official Heading for New Shores, Through the Desert and The Fog Islands rules, on random maps. The rest are house scenarios. In the first four, ports are only on the main island.

**Fog islands:** the middle spaces stay empty at setup. Its hexes and discs sit in two shuffled face-down piles, and reaching a space with a ship or road turns a hex over and gives you one card of what it makes. Nobody can know where things will land, so the bots reshuffle the fog for every test game. Two house rules keep the discs legal: every 2 and 12 is on the visible islands, and a 6 or 8 that would land on gold or beside another 6 or 8 goes back in the pile for a different disc (unless it is the last one left). The Cities & Knights rulebook advises against combining it with Fog Islands or many small islands, because barbarian attacks hit harder there.

## How it decides

1. It draws candidate boards that follow the setup rules: no touching 6s and 8s, no touching 2s and 12s, none of them on gold, no ports sharing a corner, and never more pieces than your boxes hold.
2. Bots play on every candidate, starting in different places each game. The fairest ones get more games.
3. The best board plays a fresh set of games that the search never saw. Only those count towards the verdict.

A board's unfairness score adds up three things (seats count double, because nobody chooses their seat), and a fair board has to pass all three:

- **Seats:** every seat wins within 2.5 percentage points of an even share, after allowing for luck.
- **Starting spots:** how much more some starting places win than others, typically (root mean square) no more than 6 points.
- **Winner's lead:** how far the winner finishes ahead of the other players' average, as a share of the winner's points. The limit is 36%, or 39% in the scenarios with 2-point bonuses and in Fog islands, where bonuses or lucky finds naturally put winners further ahead. Someone always wins, so this never gets near zero: ordinary test boards ranged from about 32% to 37%.

The last two limits are our own choice, based on 56 test boards. Open **Fairness results** and tick the box there to see each starting spot's win rate on the board.

## What the bots play

Building, ships, ports, bank trades, simple one-for-one player trades, the robber, development cards, Longest Route, Largest Army, island bonus points, and the 5-6 player paired turns. With Cities & Knights: commodities, city improvements, metropolises, knights, walls, barbarian attacks and all three progress card decks. Knights stand on the board: they block rival roads and settlements, cut Longest Route, push out weaker knights and chase the robber.

Simplified or left out:

- Bots only use Diplomacy on other players' roads, never to move one of their own.
- Ships don't move once built, and there is no pirate.
- The bots are decent, not expert. A fair result means fair between equally skilled bots, which is good evidence for people but not proof.
- The no-touching rule for 2s and 12s is a house rule, and so are the points for the house scenarios above.

## Files

- `src/engine.js` board generator, rules and bots; `src/app.html` the page; `node build.js` joins them into `fair-catan.html`
- `test/engine.test.js` checks (`node test/engine.test.js`)
- `data/`, `docs/catan-reference.md` every piece and rule looked up from the rulebooks
