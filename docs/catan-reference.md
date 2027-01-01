# Catan pieces and rules reference

Goal: feed a program that generates fair setups for a very large, multi-expansion board.
Machine-readable version: [`data/pieces.json`](../data/pieces.json). Check it with `python3 scripts/check_pieces.py`.

Counts come from the official rulebooks on [catan.com/game-rules](https://www.catan.com/game-rules).
The 6th edition (2025) is the default; 5th-edition differences are noted where found. Spin-offs with their
own boards (Starfarers, Catan Junior, Rivals, New Energies, etc.) are not included.

## 0. Your collection (6th edition, 2025)

Every 6th-edition expansion except Explorers & Pirates: Base, Seafarers, Cities & Knights, Traders & Barbarians,
and the 5-6 player box for each (see [`data/owned.json`](../data/owned.json)).

- **70 standard hexes:** 7 each of hills, forest, pasture, fields, mountains; 4 gold; 5 desert; 26 sea.
- **14 special hexes:** 2 watering holes, 2 lakes, 2 Barbarian Attack castles, 2 trade castles, 3 quarries, 3 glassworks.
- **3 river tiles** covering 10 spaces: 3 mountains, 2 hills, 3 pasture, 2 swamp.
- **94 spaces in total** if everything is used.
- **56 number discs** for 47 spaces that need one (39 hexes + 8 river spaces): 4x 2, 6x each of 3, 4, 5, 6, 8, 9, 10, 11, 4x 12.
- **11 loose ports:** 5x 3:1, 2x wool, 1x each of brick, wood, wheat, ore. **8 fishing grounds** for the coast.
- **21 frame pieces,** counting the barbarian-track frame that swaps in for a base frame.
- The rulebooks for these boxes mention no terrain hex with a second terrain on its back.

The sections below cover every box, including ones not owned.

## 1. Tiles with two different terrains

A two-faced tile is **one piece**: a generator may use either face, never both.

| Box | Tile | Count |
|---|---|---|
| Treasures, Dragons & Adventurers | sea / desert | 6 |
| Legend of the Sea Robbers | forest / sea | 1 |
| Legend of the Sea Robbers | desert / sea | 1 |
| Legend of the Conquerors | pasture / swamp | 1 |
| Legend of the Conquerors | forest / swamp | 1 |
| Legend of the Conquerors | hills / swamp | 1 |
| Legend of the Conquerors | mountains / swamp | 1 |

No rulebook for the base game, Seafarers, Cities & Knights or Traders & Barbarians (or their 5-6 boxes)
describes a terrain hex with a second terrain on its back. That is absence of a statement, so glance at your own tiles.

**Several terrains printed on one fused tile** (Traders & Barbarians rivers; cells must stay in this order):

| Box | River | Cells |
|---|---|---|
| T&B | 3-hex | mountains, hills, swamp |
| T&B | 4-hex (two separate tiles in the 5th edition) | mountains, hills, pasture, swamp |
| T&B 5-6 | 3-hex (two separate tiles in the 5th edition) | mountains, pasture, pasture |

**Other two-sided pieces**

- Base frame: coast and ports on one side, plain sea on the other. Seafarers and Explorers & Pirates use the plain side.
- Explorers & Pirates hexes and discs: terrain on the front, a region marker on the back (parrot/goose in the 6th
  edition, green moon/orange sun in the 5th). This is for hidden exploration, not a second terrain.
- Number discs: number / letter (base and 5-6). Pirate lair tokens: lair / number.
- Conquerors trade stations: trade station / 2:1 harbor. Chapter boards 2 and 3 share one board.
- T,D&A canal tokens: dry / water.

## 2. Hexes per box

| Box | Hills | Forest | Pasture | Fields | Mtns | Desert | Gold | Sea | Other |
|---|--|--|--|--|--|--|--|--|---|
| Base | 3 | 4 | 4 | 4 | 3 | 1 | | | |
| Base 5-6 | 2 | 2 | 2 | 2 | 2 | 1 | | | |
| Seafarers | 2 | 1 | 1 | 1 | 2 | 2 | 2 | 19 | |
| Seafarers 5-6 | | | | | | 1 | 2 | 7 | |
| Cities & Knights (+5-6) | | | | | | | | | no hexes |
| Traders & Barbarians | | | | | | | | | watering hole/oasis, lake, 2 castles (different scenarios), quarry, glassworks, 2 rivers |
| T&B 5-6 | | | | | | | | | watering hole/oasis, lake, 2 castles, 2 quarries, 2 glassworks, 1 river |
| Explorers & Pirates | 2 | 2 | 2 | 3 | 3 | | 6 | 27 | 6 fish shoals, 6 spice farms, Council of Catan |
| E&P 5-6 | 1 | 1 | 1 | 1 | 2 | | 2 | 9 | |
| **Main line total** | **10** | **10** | **10** | **11** | **12** | **5** | **12** | **62** | |
| Treasures, Dragons & Adv. | 2 | 3 | 3 | 2 | 2 | | | | 6 sea/desert |
| Sea Robbers | | | | | | | 2 | 2 | 4 spice, forest/sea, desert/sea |
| Conquerors | 2 | 2 | 2 | 3 | 2 | | | | 9 swamp, 4 terrain/swamp |
| Crop Trust | | | | 1 | | | | | |

The 4 Oil Springs tiles lie on top of existing hexes. E&P sea = 23 loose + 4 with parrot/goose backs.

## 3. Number discs per box

| Box | 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10 | 11 | 12 | Total |
|---|--|--|--|--|--|--|--|--|--|--|--|
| Base | 1 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 18 |
| Base 5-6 (replaces the base set in the official game) | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 28 |
| Seafarers | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 10 |
| Explorers & Pirates | | 1 | 2 | 2 | 1 | 1 | 2 | 2 | 1 | | 12 |
| E&P 5-6 | 1 | 1 | 1 | 1 | | | 1 | 1 | | | 6 |
| **Main line total** | **5** | **8** | **9** | **9** | **7** | **7** | **9** | **9** | **7** | **4** | **74** |
| T,D&A | | 1 | 2 | 2 | 1 | 1 | 2 | 2 | 1 | | 12 |
| Sea Robbers | | | | 1 | 1 | | | | | | 2 |
| Conquerors | 2 | 1 | 2 | 2 | 1 | 1 | 1 | 2 | 1 | 2 | 15 |
| Crop Trust | | | | | | | 1 | | | | 1 |

**Discs are the tight constraint.** The main line has 65 producing hexes plus 8 producing river cells = 73 spaces for 74 discs.
(E&P's 8 gold fields can use pirate lair tokens instead, which frees 8 discs.)

Pips (ways to roll, out of 36): 2/12 = 1, 3/11 = 2, 4/10 = 3, 5/9 = 4, 6/8 = 5.

## 4. Ports and frames

| Box | Ports | Frame pieces |
|---|---|---|
| Base | on the frame: 4x 3:1, one 2:1 per resource | 6 |
| Base 5-6 | on the frame: 1x 3:1, 1x 2:1 wool | 4 small |
| Seafarers | loose tokens: 5x 3:1, one 2:1 per resource | 6 |
| Seafarers 5-6 | loose: 1x 2:1 wool (5th edition lists 2 harbor tokens) | 2 |
| Cities & Knights | 3:1 on the barbarian-track frame, which replaces frame 1-2 | 1 |
| T&B 5-6 | | 2 |
| Explorers & Pirates | no ports used | 8 sea + 3 mission track |
| T,D&A | | 2 |
| Conquerors | 5 trade station / 2:1 harbor tokens | 9 |

## 5. Official setup rules that matter to a generator

1. **Base:** shuffle hexes; lay discs in letter order counterclockwise from a corner, skipping deserts.
   The 5th-edition alternative is fully random discs, with **no 6 or 8 next to another 6 or 8**.
2. **Seafarers, New World:** random hexes; swap discs until no reds touch; **no red discs on gold fields**;
   ports go on land/sea or land/frame edges, **at least one edge away from every other port**.
   Players may agree to shift hexes to change the number or size of islands.
3. **Seafarers, Four Islands:** forests and pastures should not get 2, 3, 11 or 12.
4. **Seafarers, Through the Desert:** the 2 land hexes next to the desert should not get a 6 or 8.
5. **Exception:** the Fog Islands variable setup allows adjacent reds.
6. **Fishing:** the lake replaces the desert and may not be on the coast. It produces on 2, 3, 11, 12 (5-6 lake: 4, 10).
   Fishing grounds sit on coast spaces without a port.
7. **Rivers:** remove 2 hills, 2 pasture, 2 mountains, 1 desert; swamps get no disc; put the 2 on the same hex as the 12.
   For 5-6: remove 2 hills, 3 pasture, 3 mountains, 2 deserts, and do not pair the 2 with the 12.
8. **Caravans / Merchant Trains:** the oasis (watering hole) replaces the desert, at the center of the island.
9. **Barbarian Attack:** castle and desert have fixed positions; other outer-ring hexes are "coastal".
10. **Traders & Barbarians scenario:** remove 1 desert, 1 pasture, 1 fields and the 2 and 12 discs; castle, quarry and glassworks get no disc
    and go in marked border positions.
11. **Explorers & Pirates:** starting island is 14 base hexes; 16 parrot and 16 goose hexes go face down in two regions.
12. **No disc ever:** desert, sea, swamp, lake, oasis, castle, quarry, glassworks, fish shoal, spice farm, Council of Catan.

The rulebooks define no fairness score. Useful ones to add: pips per resource, pips per intersection (cap and spread),
spacing of equal numbers, clumping of equal terrain, and equal-quality starting spots per player.

## 6. Rules summary

**Base.** 10 points. Roll; hexes with that number pay 1 (settlement) or 2 (city). On a 7, anyone holding more than 7 cards discards
half and the robber moves, blocking a hex and stealing a card. Settlements must be at least two edges apart. Trade 4:1, or 3:1 / 2:1 at ports.
Longest Route needs 5+ and Largest Army 3+ knights, 2 points each.

**5-6 players.** "Paired players": after player 1's turn, player 2 (third to the left) takes an Action phase but may trade only with the supply.
This replaced the older special building phase.

**Seafarers.** Ships (1 wood + 1 wool) go on sea edges and can move if an end is open. Gold fields pay any resource.
The pirate blocks ships. Scenarios award points for settling new islands; most end at 12-14 points.

**Cities & Knights.** 13 points. Cities on forest, pasture and mountains pay 1 resource + 1 commodity (paper, cloth, coin). Commodities buy city
improvements, progress cards and 3 metropolises. Knights defend against a barbarian ship moved by the event die.
Development cards and Largest Army are not used. Add 2 points to the target when combined with Seafarers.

**Traders & Barbarians.** Variants: friendly robber, event cards, strongest ports (harbormaster), Catan for two.
Scenarios: Fishing (10), Rivers (10), Merchant Trains (12), Barbarian Attack (12), Traders & Barbarians (13).

**Explorers & Pirates.** 17 points for the full game (8 / 12 / 15 / 15 for the lead-in scenarios). No cities; harbor settlements (2 points) launch ships
that carry settlers and crews. Unexplored hexes are turned over as ships arrive. Three missions: pirate lairs, fish, spices.
A player who receives nothing from a roll gets 1 gold.

**Treasures, Dragons & Adventurers.** Six scenarios: Treasure Islands, Into the Unknown, Greater Catan, Desert Dragons, Great Canal, Enchanted Land.
Needs Seafarers; the more complex ones also need Cities & Knights. *Greater Catan* is the closest official model for a very large board: new-island
hexes start without discs and draw them on discovery, then take them from the home island once the supply runs out.

**Legend of the Sea Robbers** (needs Seafarers) and **Legend of the Conquerors** (needs Cities & Knights): linked story campaigns of 4 and 3 chapters.

**Small scenarios.** Oil Springs (oil and pollution track), Crop Trust (seed diversity), Frenemies (favors for helping), Helpers (12 helper tiles).
Only Oil Springs and Crop Trust add board pieces.

## 7. Known gaps

- Mixing editions: I did not confirm that 5th- and 6th-edition tiles and frames fit together physically.
- Conquerors' component page has misprints (1 plain mountains, "10" number tokens). The chapter tables show 2 and 15, which are used here.
- Numbers on the E&P pirate lair tokens were not all recorded; the 5-6 pair is 9 and 10 in the 5th edition.
- Sea Robbers frame pieces are not listed on its component pages (one scenario table counts a hills hex on a frame).
