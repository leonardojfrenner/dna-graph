import os
from pathlib import Path

def print_safe(txt):
    print(txt.encode("ascii", "replace").decode("ascii"))

agent_repo = Path(r"C:\Users\leona\ws-tria\app-da-nutri-agent")
web_repo = Path(r"C:\Users\leona\ws-tria\app-da-nutri\app_nutri")
mobile_repo = Path(r"C:\Users\leona\ws-tria\app-da-nutri-mobile\app_nutri")

print_safe("=== 1. INSPECIONANDO ARQUITETURA DIAGRAMA NO AGENTE ===")
diag_p = agent_repo / "arquitetura_diagrama.txt"
if diag_p.exists():
    print_safe(diag_p.read_text(encoding="utf-8", errors="ignore"))

print_safe("\n=== 2. INSPECIONANDO SIMULATOR_APP.PY / MAIN DO AGENTE ===")
sim_p = agent_repo / "simulator_app.py"
if sim_p.exists():
    print_safe(sim_p.read_text(encoding="utf-8", errors="ignore")[:2000])

print_safe("\n=== 3. INSPECIONANDO ROTAS DA API EM WEB (routes/api.php) ===")
routes_p = web_repo / "routes" / "api.php"
if routes_p.exists():
    print_safe(routes_p.read_text(encoding="utf-8", errors="ignore")[:3000])

print_safe("\n=== 4. BUSCANDO CHAMADAS A AGENT_API_URL NO CÓDIGO LARAVEL ===")
for p in web_repo.rglob("*.php"):
    if "vendor" in str(p) or "storage" in str(p):
        continue
    try:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        if "AGENT_API_URL" in txt or "agent" in p.name.lower() or "aichat" in p.name.lower():
            print_safe(f" -> Encontrado em: {p.relative_to(web_repo)}")
            for line in txt.splitlines():
                if any(k in line.lower() for k in ["agent", "http::", "guzzle", "api/v2", "webhook", "chat"]):
                    print_safe(f"    {line.strip()[:120]}")
    except Exception:
        pass
