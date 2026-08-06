# CSC3206 Assignment 2: House Tour (A* Search)

Group AI-Mazing.

## What this program does
Implements A* Search to find a route that starts at Sunway University and
visits the residence of every group member at least once, using the road
distance data collected in Assignment 1 as the search graph.

## Files
| File | Purpose |
|---|---|
| `graph_data.py` | Defines the road network (nodes + distances) from Assignment 1, Section 2.2 |
| `astar_search.py` | The A* search algorithm: state representation, cost function `g(n)`, heuristic `h(n)`, evaluation function `f(n)`, and the search loop |
| `main.py` | Runs the search, prints the trace/solution to the console, and generates `house_tour_result.png` |
| `house_tour_result.png` | Generated output, a diagram of the road network with the solution route highlighted (created after running `main.py`) |
| `generate_visualization.py` | Runs the search with full step-logging and exports `data.js` for the interactive browser visualisation |
| `visualization.html`, `style.css`, `app.js`, `data.js` | Interactive, step-through visualisation of the A* search (search tree + frontier), the final route on a satellite map, the result diagram, and group info |
| `run.command` | Double-click to run everything and open the visualisation in one step (see below) |

## Requirements
- Python 3.8+
- `matplotlib`
- `networkx`

Install dependencies if needed:
```bash
pip install matplotlib networkx
```

## How to run
From inside this folder:
```bash
python3 main.py
```

## Expected output
1. **Console:**
   - A step-by-step trace of every node A* expands (node, locations visited
     so far, and its `f(n)` value), mirroring the iteration tables used in
     Assignment 1.
   - The final route, total distance (km), and search statistics (nodes
     expanded / generated).
2. **File:** `house_tour_result.png`, a diagram of the full road network
   with the discovered route drawn in red and numbered in visiting order.

## Quickest way to see everything
Double-click `run.command` in Finder (or run `./run.command` from a
terminal). It runs `main.py` and `generate_visualization.py`, then opens
`visualization.html` in your browser automatically, one click, all four
visualisation sections ready to explore.

The first time you double-click it, macOS may show a security prompt since
it's an unsigned script; choose "Open" (or right-click → Open) to allow it.

## Interactive visualisation
For a step-through, animated view of how A* actually explores the search
tree (frontier, expanded/stale/goal states, f/g/h at every step), plus the
final route drawn on a satellite map, `run.command` above does this for you.
To do it manually instead:

```bash
python3 generate_visualization.py   # (re)generates data.js from the current graph
open visualization.html             # or just double-click the file
```

No local server or build step is required. `visualization.html` loads
`data.js` and `app.js` directly and only needs internet access for the
satellite map tiles (Esri World Imagery) and the Leaflet library itself
(loaded from a CDN). Re-run `generate_visualization.py` any time
`graph_data.py` changes, then reopen (or refresh) `visualization.html`.

The page has four sections, reachable via the nav bar at the top or by
scrolling:
1. **Search**: the animated search tree, with Play/Pause, Step, Reset,
   Finish, a speed slider, and a scrub bar to jump to any point in the
   search, plus a live view of the frontier (priority queue).
2. **Map**: the same search animated over real satellite imagery, with the
   final route drawn once A* reaches the goal.
3. **Result**: the static `house_tour_result.png` diagram alongside an
   explanation of how to read it and the final route statistics.
4. **Group**: the AI-Mazing team and what each member contributed.

First-time visitors also see a handful of dismissible tips pointing out the
main controls; click the "?" button in the nav bar to see them again
anytime.

## Changing the problem configuration
`graph_data.py` is the only file that needs to change if the group's data
changes (e.g. a different set of members/locations, updated distances, or a
different starting point). `astar_search.py` and `main.py` do not hardcode
any location names and will automatically adapt to whatever graph
`build_graph()` returns and whatever `START` is set to.
