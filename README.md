# Super Catan Setup

Makes big, fair Catan boards for 3 to 6 players, using the real pieces in the 6th-edition base game, Seafarers and Cities & Knights, plus the 5-6 player box for each. Bots play thousands of games on every board to find one where no seat or starting spot has a real edge. It is one file that runs in your browser, on your own computer.

Six scenarios, from one big island to a main island with smaller ones you sail to. The picture shows every hex, number, port and border piece, so you can build it on the table.

## Use it

1. Download [`fair-catan.html`](fair-catan.html) and double-click it. It opens in Chrome, Edge or Firefox. Nothing to install, and it works offline.
2. Choose players and a scenario, then press **Find a fair board**. Under **More options**, tick the expansions you're playing with.
3. Print the result and build it. The picture shows where each border piece goes, including the barbarian track.

**Wide, all 70 hexes** is the official Seafarers 5-6 border made one hex wider, using two single border pieces from the base 5-6 box that the official layout leaves over. The fit was worked out from rulebook diagrams, so trust your real pieces over the picture. **Official, 63 hexes** is the rulebook's own border.

## Expansions

Ticking or unticking a box changes the board, the pieces and the rules the bots play by.

| Seafarers | Cities & Knights | Board | Points to win |
|---|---|---|---|
| on | on or off | 70 or 63 hexes, any scenario below | see the scenario table |
| off | off | Base game: 19 hexes for 3-4 players, 30 for 5-6 | 10 |
| off | on | The same base board, with the barbarian border piece | 13 |

Without Seafarers there are no ships, sea or gold, and the ports are the ones printed on the base border, in the rulebook's fixed order. The bots always use the 5-6 player paired turns with 5 or 6 players.

## Scenarios

These need Seafarers.

| Scenario | Where you start | Bonus for your first settlement in each new area | Points to win (with Cities & Knights) |
|---|---|---|---|
| Main island and small islands | Main island only | 2 | 14 (16) |
| Treasure islands: all gold is on the small islands | Main island only | 2 | 14 (16) |
| Across the desert: a desert wall cuts off land | Main island only | 2 | 14 (16) |
| Ring island: gold island in a central lagoon | The ring only | 2 | 12 (14) |
| Several islands | Anywhere | 1 | 12 (14) |
| One big island | Anywhere | none | 10 (13) |

The first and third follow the official Heading for New Shores and Through the Desert rules, on random maps. The rest are house scenarios. In the first four, ports are only on the main island. The Cities & Knights rulebook advises against combining it with many small islands, because barbarian attacks hit harder there.

## Train the bots on your own computer

[`train-bot.html`](train-bot.html) teaches the bots to play Cities & Knights better. Download it, double-click it and press **Start training**. Nothing to install, and it works offline.

The bots play themselves, and a small neural network that chooses what to build or save for next learns from who won. Every 25 rounds the learner plays the best bot so far, on boards neither has seen, and replaces it only if it clearly wins more. Progress saves itself in the browser. **Save bot to a file** keeps a copy you can open again later, on any computer.

`fair-catan.html` still uses the standard bots. A trained bot isn't used there automatically.

## How it decides

1. It draws candidate boards that follow the setup rules: no touching 6s and 8s, no touching 2s and 12s, none of them on gold, no ports sharing a corner, and never more pieces than your boxes hold.
2. Bots play on every candidate, starting in different places each game. The fairest ones get more games.
3. The best board plays a fresh set of games that the search never saw. Only those count towards the verdict.

A board's unfairness score adds up three things (seats count double, because nobody chooses their seat), and a fair board has to pass all three:

- **Seats:** every seat wins within 2.5 percentage points of an even share, after allowing for luck.
- **Starting spots:** how much more some starting places win than others, typically (root mean square) no more than 6 points.
- **Winner's lead:** how far the winner finishes ahead of the other players' average, as a share of the winner's points. The limit is 36%, or 39% in the scenarios with 2-point bonuses, where winners naturally finish further ahead. Someone always wins, so this never gets near zero: ordinary test boards ranged from about 32% to 37%.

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
- `src/net.js` the neural network, `src/trainer.js` the self-play training, `src/train.html` the training page and `data/start-bot.json` the bot it starts from; `node build.js` also joins these into `train-bot.html`
- `test/engine.test.js` checks (`node test/engine.test.js`); `test/trainer.test.js` checks the training
- `data/`, `docs/catan-reference.md` every piece and rule looked up from the rulebooks
