import os
from pathlib import Path

repos = {
    "AGENT": Path(r"C:\Users\leona\ws-tria\app-da-nutri-agent"),
    "MOBILE": Path(r"C:\Users\leona\ws-tria\app-da-nutri-mobile"),
    "WEB": Path(r"C:\Users\leona\ws-tria\app-da-nutri\app_nutri")
}

for name, repo_path in repos.items():
    print(f"\n==================================================")
    print(f"INSPECIONANDO REPOSITÓRIO {name}: {repo_path}")
    print(f"==================================================")
    print(f"Existe? {repo_path.exists()}")
    if not repo_path.exists():
        continue
    
    # Listar arquivos principais na raiz
    root_files = [p.name for p in repo_path.iterdir() if p.is_file()]
    print(f"Arquivos na Raiz: {root_files[:20]}")
    
    # Procurar por .env, .env.example, config, docker, docker-compose, README
    env_files = list(repo_path.glob("*.env*")) + list(repo_path.glob(".env*"))
    print(f"Arquivos .env: {[f.name for f in env_files]}")
    
    for ef in env_files[:3]:
        try:
            content = ef.read_text(encoding="utf-8", errors="ignore")
            print(f"\n--- Conteúdo de {ef.name} ---")
            db_lines = [l for l in content.splitlines() if any(k in l.lower() for k in ["db_", "database", "mysql", "postgres", "sqlite", "host", "port", "agent", "ai_", "url", "api"])]
            print("\n".join(db_lines[:25]))
        except Exception as e:
            print(f"Erro ao ler {ef.name}: {e}")

    # Procurar READMEs ou docs
    readmes = list(repo_path.glob("*README*")) + list(repo_path.glob("*readme*"))
    for rm in readmes[:2]:
        try:
            print(f"\n--- Resumo de {rm.name} ---")
            print(rm.read_text(encoding="utf-8", errors="ignore")[:1000])
        except Exception as e:
            print(f"Erro ao ler {rm.name}: {e}")
