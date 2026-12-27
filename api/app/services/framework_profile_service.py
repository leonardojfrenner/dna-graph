import os
import sys
import json
import re
from pathlib import Path
from typing import Dict, List, Any, Optional, Set

class FrameworkProfileService:
    """
    Serviço desacoplado que carrega perfis declarativos de frameworks (Laravel, FastAPI, Express, etc.)
    e catálogos de capacidades externas sem nenhuma regra hardcoded no parser.
    """

    def __init__(self, profiles_dir: Optional[Path] = None, config_dir: Optional[Path] = None):
        if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
            self.base_dir = Path(sys._MEIPASS) / "app"
        else:
            self.base_dir = Path(__file__).resolve().parent.parent
        self.profiles_dir = profiles_dir or (self.base_dir / "profiles")
        self.config_dir = config_dir or (self.base_dir / "config")
        
        self.profiles: Dict[str, Dict[str, Any]] = {}
        self.capabilities_map: Dict[str, str] = {} # library_pattern -> capability_name
        self._compiled_profiles: Dict[str, Dict[str, Any]] = {}
        self._project_profiles_cache: Dict[str, List[Dict[str, Any]]] = {}

        self.reload()

    def reload(self):
        self.profiles.clear()
        self.capabilities_map.clear()
        self._compiled_profiles.clear()
        self._project_profiles_cache.clear()

        # 1. Carrega perfis de frameworks
        if self.profiles_dir.exists():
            for f in self.profiles_dir.glob("*.json"):
                try:
                    data = json.loads(f.read_text(encoding="utf-8"))
                    pid = data.get("id") or f.stem
                    self.profiles[pid] = data
                    self._compiled_profiles[pid] = self._compile_profile(data)
                except Exception:
                    pass

        # 2. Carrega catálogo de capacidades
        cap_file = self.config_dir / "capabilities.json"
        if cap_file.exists():
            try:
                cap_data = json.loads(cap_file.read_text(encoding="utf-8"))
                for cap_name, patterns in cap_data.get("capacities", {}).items():
                    for pat in patterns:
                        self.capabilities_map[pat.lower()] = cap_name
            except Exception:
                pass

    def _compile_profile(self, profile: Dict[str, Any]) -> Dict[str, Any]:
        compiled = {
            "id": profile.get("id"),
            "name": profile.get("name"),
            "routes": [],
            "orm_relations": [],
            "migrations": []
        }

        for r in profile.get("routes", []):
            pat = r.get("pattern")
            if pat:
                try:
                    entry = {
                        "regex": re.compile(pat, re.IGNORECASE),
                        "verb_group": r.get("verb_group", 1),
                        "path_group": r.get("path_group", 2),
                        "handlers_group": r.get("handlers_group"),
                        "handler_regexes": [re.compile(hp) for hp in r.get("handler_patterns", [])]
                    }
                    compiled["routes"].append(entry)
                except Exception:
                    pass

        for o in profile.get("orm_relations", []):
            pat = o.get("pattern")
            if pat:
                try:
                    compiled["orm_relations"].append({
                        "regex": re.compile(pat, re.IGNORECASE),
                        "relation_type_group": o.get("relation_type_group"),
                        "relation_type": o.get("relation_type"),
                        "target_group": o.get("target_group", 1)
                    })
                except Exception:
                    pass

        for m in profile.get("migrations", []):
            pat = m.get("pattern")
            if pat:
                try:
                    compiled["migrations"].append({
                        "regex": re.compile(pat, re.IGNORECASE),
                        "table_group": m.get("table_group", 1)
                    })
                except Exception:
                    pass

        return compiled

    def detect_active_profiles(self, project_path: Path) -> List[Dict[str, Any]]:
        """
        Inspeciona os manifestos do projeto na raiz e subpastas imediatas para ativar
        os perfis correspondentes.
        """
        cache_key = str(project_path.resolve())
        if cache_key in self._project_profiles_cache:
            return self._project_profiles_cache[cache_key]

        manifest_contents: Dict[str, str] = {}
        for m_name in ["composer.json", "package.json", "pyproject.toml", "requirements.txt", "Pipfile"]:
            f = project_path / m_name
            if f.exists():
                try:
                    manifest_contents[m_name.lower()] = f.read_text(encoding="utf-8", errors="ignore").lower()
                except Exception:
                    pass

        active: List[Dict[str, Any]] = []
        for pid, raw_prof in self.profiles.items():
            matched = False
            for m_name in raw_prof.get("manifests", []):
                content = manifest_contents.get(m_name.lower(), "")
                if content:
                    for pkg in raw_prof.get("detection_packages", []):
                        if pkg.lower() in content:
                            matched = True
                            break
                if matched:
                    break

            if matched and pid in self._compiled_profiles:
                active.append(self._compiled_profiles[pid])

        # Se nenhum perfil específico for detectado, mantém todos disponíveis como fallback universal
        if not active:
            active = list(self._compiled_profiles.values())

        self._project_profiles_cache[cache_key] = active
        return active

    def extract_routes(self, line_str: str, active_profiles: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Aplica os padrões de rotas dos perfis ativos à linha de código."""
        results = []
        for prof in active_profiles:
            for r_entry in prof.get("routes", []):
                m = r_entry["regex"].search(line_str)
                if m:
                    verb = m.group(r_entry["verb_group"]).upper()
                    raw_path = m.group(r_entry["path_group"]).strip()

                    # Route Quality Gate universal (rejeita interpolações quebradas ou chaves sem fechar)
                    if "${" in raw_path or "{$" in raw_path or raw_path.count("{") != raw_path.count("}"):
                        continue
                    if raw_path.startswith("{") and not raw_path.startswith("{id}") and not raw_path.startswith("{uuid}") and "/" not in raw_path:
                        continue

                    clean_path = "/" + raw_path.lstrip("/")
                    route_name = f"{verb} {clean_path}"

                    target_handler = None
                    # Tenta extrair o handler
                    for hp in r_entry.get("handler_regexes", []):
                        hm = hp.search(line_str)
                        if hm:
                            if len(hm.groups()) >= 2 and hm.group(2):
                                target_handler = f"{hm.group(1)}@{hm.group(2)}"
                            else:
                                target_handler = hm.group(1)
                            break

                    if not target_handler and r_entry.get("handlers_group"):
                        h_raw = m.group(r_entry["handlers_group"]) or ""
                        cand = [c.strip() for c in h_raw.split(",") if c.strip()]
                        if cand:
                            clean_h = cand[-1].replace("(", "").replace(")", "").strip()
                            if re.match(r'^[A-Za-z0-9_.]+$', clean_h):
                                target_handler = clean_h

                    results.append({
                        "name": route_name,
                        "verb": verb,
                        "path": clean_path,
                        "handler": target_handler
                    })
        return results

    def extract_orm_relations(self, line_str: str, active_profiles: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Aplica os padrões ORM dos perfis ativos à linha de código."""
        results = []
        for prof in active_profiles:
            for orm in prof.get("orm_relations", []):
                m = orm["regex"].search(line_str)
                if m:
                    target = m.group(orm["target_group"]).strip()
                    rel_type = orm.get("relation_type")
                    if not rel_type and orm.get("relation_type_group"):
                        rel_type = m.group(orm["relation_type_group"])
                    results.append({
                        "target_name": target,
                        "relation_type": rel_type or "relates_to"
                    })
        return results

    def extract_migrations(self, line_str: str, active_profiles: List[Dict[str, Any]]) -> List[str]:
        """Aplica os padrões de criação de tabela em migrações."""
        results = []
        for prof in active_profiles:
            for mig in prof.get("migrations", []):
                m = mig["regex"].search(line_str)
                if m:
                    results.append(m.group(mig["table_group"]).strip())
        return results

    def match_capability(self, import_or_package: str) -> Optional[str]:
        """
        Verifica se um import, dependência ou namespace bate com o catálogo de capacidades.
        Retorna a capacidade funcional ou None.
        """
        cleaned = import_or_package.lower().replace("\\", "/").strip()
        for pat in sorted(self.capabilities_map.keys(), key=lambda p: len(p), reverse=True):
            if pat in cleaned:
                return self.capabilities_map[pat]
        return None

framework_profile_service = FrameworkProfileService()
