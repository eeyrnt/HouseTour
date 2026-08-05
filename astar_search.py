"""
astar_search.py
----------------
A* Search implementation for the "House Tour" problem (CSC3206 Assignment 2).

PROBLEM FORMULATION
====================
State representation:
    A state is the tuple  (current_location, frozenset_of_visited_locations).
    The `visited` set is part of the state (not just metadata) because the
    goal condition and the legal actions both depend on which locations have
    already been toured, not just on where we currently are.

Initial state:
    (START, frozenset({START}))   -> at Sunway University, having "visited" it.

Actions / transition model:
    From a state (current, visited), for every neighbour `n` of `current` in
    the road-network graph such that `n` is NOT already in `visited`, the
    action "travel to n" is legal and produces the new state
    (n, visited | {n}).
    Revisiting a location is not modelled as an action, which encodes the
    Assignment-1 assumption that no location is revisited during the trip.

Goal test:
    visited == ALL_LOCATIONS  (i.e. Sunway University + all 6 members'
    residences have each been visited at least once).

Cost function g(n):
    The cumulative road distance (km) travelled so far, i.e. the sum of the
    edge weights along the path taken from the start state to state n.

Heuristic function h(n):
    h(n) = the shortest-path distance (km) from the current location to the
    CLOSEST location that has not yet been visited.
    This is the same "problem relaxation" idea used in Assignment 1: the
    original problem requires visiting every remaining location, which is
    relaxed to "you only need to reach the nearest one and may stop there".
    Because the relaxed problem's optimal cost can never exceed the true
    remaining cost of visiting every remaining location, h(n) is admissible.

    Implementation note / refinement over Assignment 1:
    Assignment 1 estimated this "nearest unvisited node" distance using only
    the DIRECT edge weight between two locations. That is a valid estimate
    only when the two locations are directly connected by a road in the
    graph. To keep the heuristic well-defined (and still admissible) for any
    pair of locations -- including ones that are not directly linked by a
    single edge -- this implementation instead uses the actual shortest-path
    distance between locations (computed once via Dijkstra's algorithm over
    the whole graph). For every pair of directly-connected locations used in
    the Assignment 1 worked examples, this produces the identical values,
    so the two heuristics agree wherever Assignment 1 demonstrated them by
    hand; the Dijkstra-based version simply generalises correctly to the
    remaining cases.

Evaluation function:
    f(n) = g(n) + h(n)
    A* always expands the frontier node with the lowest f(n).
"""

import heapq
import itertools

from graph_data import ALL_LOCATIONS, START, build_graph


def dijkstra_all_pairs(graph):
    """
    Pre-computes shortest-path distances between every pair of nodes.
    Returns a dict: shortest[a][b] = shortest road distance between a and b.
    Used purely to build the admissible heuristic h(n); the actual search
    still only allows travelling along real edges one hop at a time.
    """
    nodes = list(graph.keys())
    shortest = {a: {b: float("inf") for b in nodes} for a in nodes}

    for source in nodes:
        dist = {n: float("inf") for n in nodes}
        dist[source] = 0
        visited = set()
        pq = [(0, source)]
        while pq:
            d, u = heapq.heappop(pq)
            if u in visited:
                continue
            visited.add(u)
            for v, w in graph[u].items():
                nd = d + w
                if nd < dist[v]:
                    dist[v] = nd
                    heapq.heappush(pq, (nd, v))
        shortest[source] = dist

    return shortest


def make_heuristic(shortest_paths):
    """Returns h(current, visited) using the nearest-unvisited-node relaxation."""

    def h(current, visited):
        unvisited = ALL_LOCATIONS - visited
        if not unvisited:
            return 0.0
        return min(shortest_paths[current][target] for target in unvisited)

    return h


class Node:
    """A search-tree node, storing enough info to reconstruct the solution path."""

    __slots__ = ("action", "f", "g", "h", "parent", "state")

    def __init__(self, state, parent, g, h, action=None):
        self.state = state          # (current_location, frozenset(visited))
        self.parent = parent        # parent Node (or None for the root)
        self.g = g                  # cost so far
        self.h = h                  # heuristic estimate
        self.f = g + h              # evaluation function
        self.action = action        # the location travelled to, to reach this node

    def path(self):
        """Reconstructs the sequence of locations from the start to this node."""
        locations, node = [], self
        while node is not None:
            locations.append(node.state[0])
            node = node.parent
        return list(reversed(locations))


def a_star_search(graph, verbose=False):
    """
    Runs A* search over the House Tour problem.

    Returns a dict with:
        path             -> list of location codes, start to goal
        cost             -> total distance travelled (km)
        nodes_expanded   -> number of nodes popped from the frontier and expanded
        nodes_generated  -> number of nodes ever created/pushed onto the frontier
        trace            -> list of per-iteration frontier snapshots (if verbose)
        nodes_log        -> every search-tree node ever generated, with layout-
                             independent info (id, parent_id, state, g/h/f, depth)
                             (if verbose)
        events           -> chronological list of {"type": generate|expand|stale|goal,
                             "node_id": ...} describing exactly how the frontier and
                             explored set evolved, step by step (if verbose)
    """
    shortest_paths = dijkstra_all_pairs(graph)
    h_func = make_heuristic(shortest_paths)

    start_state = (START, frozenset({START}))
    root = Node(start_state, parent=None, g=0.0, h=h_func(START, frozenset({START})))

    # Tie-breaker counter avoids comparing Node objects directly when f-costs are equal.
    # Each frontier entry also carries its own node_id, assigned at generation time,
    # since the same *state* can legitimately be generated more than once (via
    # different parents) before either copy is popped -- a dict keyed by state would
    # silently point at the wrong id once that happens.
    counter = itertools.count()
    frontier = [(root.f, next(counter), 0, root)]
    explored = set()

    nodes_expanded = 0
    nodes_generated = 1
    trace = []
    nodes_log = []
    events = []

    def log_node(node, node_id, parent_id):
        current, visited = node.state
        nodes_log.append({
            "id": node_id,
            "parent_id": parent_id,
            "current": current,
            "visited": sorted(visited),
            "action": node.action,
            "g": round(node.g, 2),
            "h": round(node.h, 2),
            "f": round(node.f, 2),
            "depth": len(visited) - 1,
        })

    if verbose:
        log_node(root, 0, None)
        events.append({"type": "generate", "node_id": 0})

    while frontier:
        f_val, _, this_id, node = heapq.heappop(frontier)
        current, visited = node.state

        if node.state in explored:
            if verbose:
                events.append({"type": "stale", "node_id": this_id})
            continue

        nodes_expanded += 1

        if verbose:
            trace.append({
                "iteration": nodes_expanded,
                "expanded": (current, sorted(visited)),
                "f": round(f_val, 2),
            })
            events.append({"type": "expand", "node_id": this_id, "iteration": nodes_expanded})

        # GOAL TEST (applied when a node is selected for expansion, not when generated)
        if visited == ALL_LOCATIONS:
            if verbose:
                events.append({"type": "goal", "node_id": this_id})
            return {
                "path": node.path(),
                "cost": node.g,
                "nodes_expanded": nodes_expanded,
                "nodes_generated": nodes_generated,
                "trace": trace,
                "nodes_log": nodes_log,
                "events": events,
            }

        explored.add(node.state)

        for neighbour, dist in graph[current].items():
            if neighbour in visited:
                continue  # no revisits, per Assignment 1 assumption
            new_visited = visited | {neighbour}
            new_state = (neighbour, new_visited)
            if new_state in explored:
                continue

            g_cost = node.g + dist
            h_cost = h_func(neighbour, new_visited)
            child = Node(new_state, parent=node, g=g_cost, h=h_cost, action=neighbour)
            child_id = nodes_generated
            nodes_generated += 1
            if verbose:
                log_node(child, child_id, this_id)
                events.append({"type": "generate", "node_id": child_id})
            heapq.heappush(frontier, (child.f, next(counter), child_id, child))

    # No solution found (should not happen on a connected graph, but handled for safety)
    return {
        "path": None,
        "cost": None,
        "nodes_expanded": nodes_expanded,
        "nodes_generated": nodes_generated,
        "trace": trace,
        "nodes_log": nodes_log,
        "events": events,
    }


if __name__ == "__main__":
    graph = build_graph()
    result = a_star_search(graph, verbose=True)
    print("Path:", " -> ".join(result["path"]))
    print("Cost:", result["cost"])
