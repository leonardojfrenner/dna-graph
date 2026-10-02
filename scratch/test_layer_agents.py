import sys
from pathlib import Path

api_dir = Path(r"c:\Users\leona\ws-antigravity\dna-graph\api")
sys.path.insert(0, str(api_dir))

from app.services.indexer_service import IndexerService

projects = [
    (Path(r"C:\Users\leona\ws-tria\app-da-nutri-mobile\app_nutri"), "app-da-nutri-mobile"),
    (Path(r"C:\Users\leona\ws-tria\app-da-nutri\app_nutri"), "app-nutri-web")
]

for target_project, proj_id in projects:
    print(f"\n==================================================")
    print(f"Indexing & Loading Graph for: {proj_id} ({target_project})")
    print(f"==================================================")
    IndexerService.index_project(target_project, proj_id, force_reindex=True)
    graph_res = IndexerService.load_graph(target_project, proj_id)

    print(f"Total Nodes: {len(graph_res.nodes)}, Total Edges: {len(graph_res.edges)}")

    level1_nodes = [n for n in graph_res.nodes if n.level == 1]
    print("\n=== LEVEL 1 DISCOVERED NODES ===")
    for n in level1_nodes:
        print(f" - [{n.type}] ID: {n.id} | Name: {n.name} | Label: {n.label} | Desc: {n.description}")

    level1_node_ids = set(n.id for n in level1_nodes)
    level1_edges = [e for e in graph_res.edges if e.source in level1_node_ids or e.target in level1_node_ids]
    print("\n=== LEVEL 1 DISCOVERED EDGES ===")
    for e in level1_edges:
        print(f" - Edge: {e.source} --({e.label})--> {e.target} (Type: {e.type}, Directed: {e.directed})")
