"""
main.py
-------
Entry point for the House Tour A* Search program (CSC3206 Assignment 2).

Usage:
    python3 main.py

Produces:
    1. Textual output in the console: search trace, final route, total
       distance, and search statistics (nodes expanded / generated).
    2. A graphical output: "house_tour_result.png", a diagram of the road
       network with the A*-found route highlighted.
"""

import itertools

import matplotlib

matplotlib.use("Agg")  # no display needed, just save to file
import matplotlib.pyplot as plt
import networkx as nx

from astar_search import a_star_search
from graph_data import NODE_NAMES, START, build_graph


def print_header(text):
    print("\n" + "=" * 70)
    print(text)
    print("=" * 70)


def print_trace(trace):
    print_header("A* SEARCH TRACE (nodes expanded, in order)")
    print(f"{'Iter':<6}{'Node Expanded':<25}{'Visited So Far':<35}{'f(n)'}")
    for row in trace:
        current, visited = row["expanded"]
        current_name = f"{current} ({NODE_NAMES[current]})"
        visited_str = ",".join(visited)
        print(f"{row['iteration']:<6}{current_name:<25}{visited_str:<35}{row['f']}")


def print_result(result):
    print_header("FINAL SOLUTION")
    path = result["path"]
    if path is None:
        print("No solution found.")
        return

    readable_path = " -> ".join(f"{p} ({NODE_NAMES[p]})" for p in path)
    print(f"Route            : {readable_path}")
    print(f"Total Distance   : {result['cost']:.1f} km")
    print(f"Nodes Expanded   : {result['nodes_expanded']}")
    print(f"Nodes Generated  : {result['nodes_generated']}")


def draw_solution(graph, path, filename="house_tour_result.png"):
    """
    Draws the full road network, and highlights the route found by A*
    with directional arrows and edge labels showing the order of travel.
    """
    G = nx.Graph()
    for a, neighbours in graph.items():
        for b, dist in neighbours.items():
            G.add_edge(a, b, weight=dist)

    pos = nx.spring_layout(G, seed=7, k=1.3)  # fixed seed for reproducible layout

    plt.figure(figsize=(9, 7))

    # Draw all edges (base network) in light grey
    nx.draw_networkx_edges(G, pos, edge_color="#cccccc", width=1.5)
    edge_labels = {(a, b): f"{d}km" for a, b, d in G.edges(data="weight")}
    nx.draw_networkx_edge_labels(G, pos, edge_labels=edge_labels, font_size=8,
                                  font_color="#888888")

    # Highlight the solution path
    path_edges = list(itertools.pairwise(path))
    nx.draw_networkx_edges(G, pos, edgelist=path_edges, edge_color="#d62728",
                            width=3, arrows=True, arrowstyle="-|>", arrowsize=20,
                            connectionstyle="arc3,rad=0.05")

    # Draw nodes
    node_colors = ["#2ca02c" if n == START else "#1f77b4" for n in G.nodes()]
    nx.draw_networkx_nodes(G, pos, node_color=node_colors, node_size=1600)
    labels = {n: f"{n}\n{NODE_NAMES[n]}" for n in G.nodes()}
    nx.draw_networkx_labels(G, pos, labels=labels, font_size=8, font_color="white")

    # Order-of-visit numbers next to each stop on the path
    for i, node in enumerate(path):
        x, y = pos[node]
        plt.text(x + 0.08, y + 0.08, f"#{i}", fontsize=11, fontweight="bold",
                  color="#d62728")

    plt.title("House Tour: A* Search Result\n(red = route taken, green = start)")
    plt.axis("off")
    plt.tight_layout()
    plt.savefig(filename, dpi=150)
    print(f"\nVisualization saved to: {filename}")


def main():
    graph = build_graph()
    result = a_star_search(graph, verbose=True)

    print_trace(result["trace"])
    print_result(result)

    if result["path"]:
        draw_solution(graph, result["path"])


if __name__ == "__main__":
    main()
