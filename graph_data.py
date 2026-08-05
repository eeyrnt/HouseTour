"""
graph_data.py
-------------
Holds the state-space data for the House Tour problem (Assignment 2, CSC3206).

The distances below are taken directly from Assignment 1, Section 2.2
"Distance and Travel Data" (collected via Google Maps, in kilometres).
The graph is treated as UNDIRECTED (i.e. distance A->B == distance B->A),
since travel time/distance by car between two fixed points does not
meaningfully differ by direction for this problem's assumptions.

Node abbreviations:
    SU  - Sunway University      (start location)
    P   - Puchong
    BP  - Bandar Puteri Puchong
    BK  - Bandar Kinrara
    KD  - Kota Damansara
    SK  - Seri Kembangan
    SB  - Sungai Besi
"""

# Full names, useful for printing readable output
NODE_NAMES = {
    "SU": "Sunway University",
    "P": "Puchong",
    "BP": "Bandar Puteri Puchong",
    "BK": "Bandar Kinrara",
    "KD": "Kota Damansara",
    "SK": "Seri Kembangan",
    "SB": "Sungai Besi",
}

# Approximate real-world coordinates (latitude, longitude) for each location,
# used only for plotting the route on an actual map. These are town-centre
# coordinates (not exact building addresses), since Assignment 1 only recorded
# road distances between locations, not precise geocoordinates.
LAT_LNG = {
    "SU": (3.0656, 101.6019),   # Sunway University
    "P": (3.0219, 101.6172),    # Puchong
    "BP": (3.0284, 101.6203),   # Bandar Puteri Puchong
    "BK": (3.0392, 101.6289),   # Bandar Kinrara
    "KD": (3.1478, 101.5875),   # Kota Damansara
    "SK": (3.0245, 101.7031),   # Seri Kembangan
    "SB": (3.0654, 101.7077),   # Sungai Besi
}

# Raw edge list (from, to, distance_km), exactly as reported in Assignment 1
_EDGES = [
    ("SU", "BK", 10.9),
    ("SU", "P", 6.7),
    ("BK", "P", 5.0),
    ("BK", "SK", 13.5),
    ("P", "SK", 18.0),
    ("SK", "SB", 7.3),
    ("BP", "SB", 22.9),
    ("SU", "BP", 8.8),
    ("BP", "SK", 16.8),
    ("BP", "P", 4.5),
    ("SU", "KD", 17.9),
    ("KD", "BP", 27.0),
    ("KD", "SB", 29.2),
]

START = "SU"

# Every location that MUST be visited (start + all 6 members' residences)
ALL_LOCATIONS = frozenset(NODE_NAMES.keys())


def build_graph():
    """
    Builds an adjacency-list representation of the graph:
        graph[node] = {neighbour: distance, ...}
    The graph is undirected, so each edge is inserted both ways.
    """
    graph = {node: {} for node in NODE_NAMES}
    for a, b, dist in _EDGES:
        graph[a][b] = dist
        graph[b][a] = dist
    return graph


if __name__ == "__main__":
    g = build_graph()
    for node, neighbours in g.items():
        print(f"{node} ({NODE_NAMES[node]}):")
        for nb, d in neighbours.items():
            print(f"    -> {nb} ({NODE_NAMES[nb]}): {d} km")
