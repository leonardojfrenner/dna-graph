import sys
import json
import sqlite3
from pathlib import Path

api_dir = Path(r"c:\Users\leona\ws-antigravity\dna-graph\api")
sys.path.insert(0, str(api_dir))

from app.services.indexer_service import IndexerService

target_project = Path(r"C:\Users\leona\ws-tria\app-da-nutri\app_nutri")
print(f"=== EXECUTANDO FORCEREINDEX EM: {target_project} ===")

index_res = IndexerService.index_project(target_project, "app-nutri-web", force_reindex=True)
print(f"Resultado do Indexador: {index_res}")

dna_dir = target_project / ".dna-graph"
cognition_dir = dna_dir / "cognition"

print(f"\nDiretório .dna-graph existe? {dna_dir.exists()}")
print(f"Diretório cognition existe? {cognition_dir.exists()}")

if cognition_dir.exists():
    print("\n--- CONTEÚDO DA MEMÓRIA COGNITIVA PERSISTIDA (.md) ---")
    for f in sorted(cognition_dir.glob("*.md")):
        print(f"\n==================== {f.name} ====================")
        print(f.read_text(encoding="utf-8"))

db_path = dna_dir / "index.sqlite"
if db_path.exists():
    print("\n--- RESUMO DO BANCO DE DADOS (SQLite) ---")
    with sqlite3.connect(db_path) as conn:
        c = conn.cursor()
        c.execute("SELECT COUNT(*) FROM files")
        files_cnt = c.fetchone()[0]
        c.execute("SELECT COUNT(*) FROM symbols")
        syms_cnt = c.fetchone()[0]
        c.execute("SELECT COUNT(*) FROM calls")
        calls_cnt = c.fetchone()[0]
        c.execute("SELECT system_idea, purpose, domain, main_modules_json, technologies_json FROM cognitive_context")
        cog_row = c.fetchone()
        
        print(f"Total Arquivos Indexados: {files_cnt}")
        print(f"Total Símbolos AST: {syms_cnt}")
        print(f"Total Chamadas AST: {calls_cnt}")
        if cog_row:
            print(f"Ideia do Sistema: {cog_row[0]}")
            print(f"Propósito: {cog_row[1]}")
            print(f"Domínio: {cog_row[2]}")
            print(f"Módulos: {cog_row[3]}")
            print(f"Tecnologias: {cog_row[4]}")

print("\n--- GRAFO GERADO (load_graph) ---")
graph_res = IndexerService.load_graph(target_project, "app-nutri-web")
print(f"Total Nós no Grafo: {len(graph_res.nodes)}")
print(f"Total Arestas no Grafo: {len(graph_res.edges)}")

print("\nNós por Nível (Level 0 a 5):")
for lvl in range(6):
    nodes_lvl = [n for n in graph_res.nodes if n.level == lvl]
    print(f" Level {lvl} ({len(nodes_lvl)} nós):")
    for n in nodes_lvl[:10]:
        print(f"   * [{n.type}] ID: {n.id} | Name: {n.name} | Label: {n.label}")
