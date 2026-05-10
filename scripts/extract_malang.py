import osmnx as ox
import json
import os
import networkx as nx

print("Mengambil data jalan Malang Raya...")

places = [
    "Kota Malang, East Java, Indonesia",
    "Kabupaten Malang, East Java, Indonesia",
    "Kota Batu, East Java, Indonesia"
]

graphs = []
for place in places:
    print(f"  Mengambil: {place}")
    G = ox.graph_from_place(place, network_type="drive")
    graphs.append(G)

print("Menggabungkan graph...")
G = nx.compose_all(graphs)

# PENTING: Ambil hanya komponen terbesar yang terhubung
print("Membersihkan node terisolasi...")
G_undirected = G.to_undirected()
largest_cc = max(nx.connected_components(G_undirected), key=len)
G = G.subgraph(largest_cc).copy()
print(f"Node setelah dibersihkan: {G.number_of_nodes()}")

print("Memproses nodes...")
nodes_data = []
for node_id, data in G.nodes(data=True):
    nodes_data.append({
        "id": str(node_id),
        "lat": data["y"],
        "lon": data["x"]
    })

print("Memproses edges...")
edges_data = []
for u, v, data in G.edges(data=True):
    edges_data.append({
        "source": str(u),
        "target": str(v),
        "weight": data.get("length", 1)
    })

os.makedirs("public/data", exist_ok=True)

with open("public/data/nodes.json", "w") as f:
    json.dump(nodes_data, f)

with open("public/data/edges.json", "w") as f:
    json.dump(edges_data, f)

print(f"\nSelesai!")
print(f"Total: {len(nodes_data)} nodes, {len(edges_data)} edges")