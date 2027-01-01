"""Check data/pieces.json against the totals printed in the rulebooks, then print supply."""
import json
from collections import Counter
from pathlib import Path

data = json.loads((Path(__file__).parent.parent / "data" / "pieces.json").read_text())
ids = {s["id"] for s in data["sets"]}
tiles, discs = Counter(), Counter()
for s in data["sets"]:
    got = (sum(h["count"] for h in s["hexes"]), sum(s["discs"].values()))
    want = (s["printed"]["hexes"], s["printed"]["discs"])
    assert got == want, f"{s['id']}: counted {got}, rulebook {want}"
    assert ids.issuperset(s["requires"]), s["id"]
    for h in s["hexes"]:
        tiles[" / ".join(h["faces"])] += h["count"]
    discs.update(s["discs"])
print("OK. All boxes combined:")
print(" tiles:", dict(tiles.most_common()))
print(" discs:", {n: discs[n] for n in sorted(discs, key=int)})
