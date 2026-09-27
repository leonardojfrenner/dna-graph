import re
import logging
from pathlib import Path
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)

try:
    from tree_sitter_languages import get_language, get_parser
    TREE_SITTER_AVAILABLE = True
except ImportError:
    TREE_SITTER_AVAILABLE = False
    logger.warning("tree_sitter_languages não instalado. Usando parser regex como fallback.")

LANG_MAP = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".dart": "dart",
    ".kt": "kotlin",
    ".kts": "kotlin",
    ".swift": "swift",
    ".cs": "c_sharp",
    ".java": "java",
    ".c": "c",
    ".cpp": "cpp",
    ".h": "cpp",
    ".hpp": "cpp",
    ".go": "go",
    ".rs": "rust",
    ".rb": "ruby",
    ".php": "php",
    ".vue": "vue",
    ".svelte": "svelte",
    ".scala": "scala"
}

# Componentes visuais/layout primitivos de UI que não possuem relevância de arquitetura de negócio
IGNORED_UI_WIDGETS = {
    "SizedBox", "Text", "Icon", "Padding", "Divider", "Column", "Row", "Expanded", "Spacer",
    "Container", "Center", "Card", "SnackBar", "Positioned", "Flexible", "SingleChildScrollView",
    "Scaffold", "AppBar", "Wrap", "Align", "InkWell", "GestureDetector", "ElevatedButton",
    "TextButton", "IconButton", "OutlinedButton", "Checkbox", "Switch", "CircularProgressIndicator",
    "LinearProgressIndicator", "Image", "ListView", "GridView", "Stack", "Opacity", "ColoredBox",
    "Transform", "ClipRRect", "SafeArea", "FittedBox", "SliverToBoxAdapter", "SliverList",
    "SliverGrid", "NavigationDestination", "Margin", "Border", "BoxDecoration", "TextStyle",
    "EdgeInsets", "Color", "Colors", "Key", "Material", "MaterialApp", "Theme", "ThemeData",
    "Focus", "Semantics", "ListTile", "Drawer", "BottomNavigationBar", "TabBar", "TabBarView",
    "PreferredSize", "WillPopScope", "PopScope", "Builder", "StatefulBuilder", "LayoutBuilder",
    "OrientationBuilder", "FutureBuilder", "StreamBuilder", "Hero", "MaterialPageRoute",
    "CupertinoPageRoute", "AnimatedContainer", "AnimatedOpacity", "AnimatedCrossFade"
}

# Métodos de ciclo de vida e renderização padrão de frameworks
IGNORED_LIFECYCLE_METHODS = {
    "createState", "initState", "dispose", "didUpdateWidget", "didChangeDependencies",
    "build", "paint", "shouldRepaint", "toString", "noSuchMethod", "equals", "hashCode", "render"
}

# Chamadas genéricas de utilitários, log e métodos primitivos de linguagem
IGNORED_CALLS = IGNORED_UI_WIDGETS | IGNORED_LIFECYCLE_METHODS | {
    "print", "logger", "debugPrint", "setState", "emit", "notifyListeners", "add", "remove",
    "clear", "map", "where", "toList", "indexOf", "split", "join", "jsonDecode", "jsonEncode",
    "super", "this", "catch", "try", "then", "catchError", "whenComplete", "parse", "of",
    "maybeOf", "pop", "push", "pushNamed", "format", "now", "min", "max", "sub", "substring"
}



class TreeSitterService:
    @staticmethod
    def is_parsable_code(file_path: Path) -> bool:
        ext = file_path.suffix.lower()
        return ext in LANG_MAP or ext == ".md"

    @staticmethod
    def parse_file(file_path: Path, relative_path: str) -> Dict[str, Any]:
        ext = file_path.suffix.lower()
        if ext == ".md":
            return TreeSitterService.parse_markdown_file(file_path, relative_path)

        lang_name = LANG_MAP.get(ext)
        if not lang_name:
            return TreeSitterService._empty_parse_result(relative_path)

        try:
            content_bytes = file_path.read_bytes()
            content_str = content_bytes.decode("utf-8", errors="replace")
        except Exception as e:
            logger.error(f"Error reading file {file_path}: {e}")
            return TreeSitterService._empty_parse_result(relative_path)

        if TREE_SITTER_AVAILABLE:
            try:
                parser = get_parser(lang_name)
                tree = parser.parse(content_bytes)
                return TreeSitterService._extract_from_ast(tree.root_node, content_str, relative_path, lang_name)
            except Exception as ex:
                logger.debug(f"Tree-sitter parser for {lang_name} not available, using enhanced regex parser for {relative_path}.")

        return TreeSitterService._parse_regex_fallback(content_str, relative_path, lang_name)

    @staticmethod
    def parse_markdown_file(file_path: Path, relative_path: str) -> Dict[str, Any]:
        """
        Documentos Markdown (.md) alimentam exclusivamente a Camada de Conhecimento Cognitivo (Knowledge Base)
        para raciocínio do LLM e detecção de Documentation Drift.
        Eles NÃO geram nós no grafo de código sintático (Code Graph).
        """
        try:
            content = file_path.read_text(encoding="utf-8", errors="replace")
        except Exception:
            return TreeSitterService._empty_parse_result(relative_path)

        rules: List[Dict[str, Any]] = []
        lines = content.splitlines()
        parent_header = file_path.name

        for i, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str:
                continue

            if line_str.startswith("#"):
                match = re.match(r"^(#+)\s+(.*)", line_str)
                if match:
                    parent_header = match.group(2).strip()
            else:
                low = line_str.lower()
                if any(kw in low for kw in [
                    "regra", "atenção", "importante", "warning", "must", "pattern",
                    "convenção", "arquitetura", "decisão", "requisito", "instrução",
                    "fase", "entrega", "setup", "fluxo", "critério", "dod"
                ]) or line_str.startswith(("- ", "* ", "1.", "2.", "3.", "4.", "5.")):
                    if len(line_str) >= 5:
                        rules.append({
                            "category": "knowledge_base",
                            "rule_text": f"[{parent_header}] {line_str}",
                            "symbol_id": relative_path,
                            "line": i
                        })

        return {
            "relative_path": relative_path,
            "language": "markdown",
            "symbols": [],
            "calls": [],
            "imports": [],
            "relationships": [],
            "cognitive_rules": rules
        }

    @staticmethod
    def _extract_from_ast(root_node: Any, content: str, relative_path: str, lang: str) -> Dict[str, Any]:
        symbols: List[Dict[str, Any]] = []
        calls: List[Dict[str, Any]] = []
        imports: List[Dict[str, Any]] = []
        relationships: List[Dict[str, Any]] = []

        lines = content.splitlines()
        current_class: Optional[str] = None

        def traverse(node: Any):
            nonlocal current_class
            ntype = node.type

            if ntype in ["function_definition", "function_declaration", "method_definition", "arrow_function"]:
                name = TreeSitterService._get_node_name(node, content)
                if name and name not in IGNORED_UI_WIDGETS and name not in IGNORED_LIFECYCLE_METHODS:
                    start_line = node.start_point[0] + 1
                    end_line = node.end_point[0] + 1
                    kind = "method" if current_class else "function"
                    sym_id = f"{relative_path}:{name}:{start_line}"
                    sig = lines[start_line - 1].strip() if start_line <= len(lines) else name

                    symbols.append({
                        "id": sym_id,
                        "name": name,
                        "kind": kind,
                        "signature": sig[:120],
                        "line": start_line,
                        "end_line": end_line,
                        "code_snippet": "\n".join(lines[start_line-1:end_line])[:500]
                    })

                    if current_class:
                        relationships.append({
                            "from_symbol_id": f"{relative_path}:{current_class}",
                            "kind": "contains",
                            "to_name": name,
                            "line": start_line
                        })

            elif ntype in ["class_definition", "class_declaration", "interface_declaration", "struct_specifier"]:
                name = TreeSitterService._get_node_name(node, content)
                if name and name not in IGNORED_UI_WIDGETS:
                    start_line = node.start_point[0] + 1
                    end_line = node.end_point[0] + 1
                    sym_id = f"{relative_path}:{name}"
                    sig = lines[start_line - 1].strip() if start_line <= len(lines) else name

                    symbols.append({
                        "id": sym_id,
                        "name": name,
                        "kind": "class",
                        "signature": sig[:120],
                        "line": start_line,
                        "end_line": end_line,
                        "code_snippet": "\n".join(lines[start_line-1:end_line])[:500]
                    })

                    prev_class = current_class
                    current_class = name
                    for child in node.children:
                        traverse(child)
                    current_class = prev_class
                    return

            elif ntype in ["call_expression", "call", "invocation"]:
                callee = TreeSitterService._get_callee_name(node, content)
                if callee and callee not in IGNORED_CALLS:
                    line = node.start_point[0] + 1
                    calls.append({
                        "caller_line": line,
                        "callee_name": callee
                    })

            elif ntype in ["import_statement", "import_from_statement", "import_declaration"]:
                imp_text = content[node.start_byte:node.end_byte].strip()
                line = node.start_point[0] + 1
                imports.append({
                    "raw_target": imp_text[:120],
                    "line": line
                })

            for child in node.children:
                traverse(child)

        traverse(root_node)

        return {
            "relative_path": relative_path,
            "language": lang,
            "symbols": symbols,
            "calls": calls,
            "imports": imports,
            "relationships": relationships,
            "cognitive_rules": []
        }

    @staticmethod
    def _get_node_name(node: Any, content: str) -> Optional[str]:
        for child in node.children:
            if child.type in ["identifier", "property_identifier", "name", "type_identifier"]:
                return content[child.start_byte:child.end_byte].strip()
        return None

    @staticmethod
    def _get_callee_name(node: Any, content: str) -> Optional[str]:
        if node.children:
            fn_node = node.children[0]
            if fn_node.type in ["identifier", "property_identifier", "attribute"]:
                return content[fn_node.start_byte:fn_node.end_byte].strip()
            elif fn_node.type == "member_expression":
                return content[fn_node.start_byte:fn_node.end_byte].strip().split(".")[-1]
        return None

    @staticmethod
    def _parse_regex_fallback(content: str, relative_path: str, lang: str) -> Dict[str, Any]:
        symbols: List[Dict[str, Any]] = []
        calls: List[Dict[str, Any]] = []
        imports: List[Dict[str, Any]] = []
        relationships: List[Dict[str, Any]] = []
        lines = content.splitlines()

        class_pattern = re.compile(
            r"^\s*(?:abstract\s+|public\s+|private\s+|protected\s+)*(class|enum|mixin|extension|struct|interface)\s+([a-zA-Z0-9_]+)"
        )

        func_pattern = re.compile(
            r"^\s*(?:@\w+\s+)*(?:def|function|async function|void|Future|Widget|String|int|double|bool|dynamic|var|let|const|[A-Z][a-zA-Z0-9_<>?]*)\s+([a-zA-Z0-9_]+)\s*\("
        )

        import_pattern = re.compile(
            r"^\s*(import|from|require|using|include)\s+['\"<]?([a-zA-Z0-9_./:\-]+)['\">]?"
        )

        call_pattern = re.compile(r"([a-zA-Z0-9_]+)\s*\(")

        current_class: Optional[str] = None
        current_class_id: Optional[str] = None

        control_keywords = {
            "if", "else", "while", "for", "switch", "case", "catch", "try",
            "return", "super", "this", "class", "def", "function", "new",
            "const", "let", "var", "final", "static", "void", "async", "await",
            "import", "from", "export", "get", "set"
        }

        for idx, line in enumerate(lines, 1):
            sline = line.strip()
            if not sline or sline.startswith("//") or sline.startswith("#") or sline.startswith("/*"):
                continue

            c_match = class_pattern.match(line)
            if c_match:
                kw, name = c_match.groups()
                if name not in IGNORED_UI_WIDGETS:
                    sym_id = f"{relative_path}:{name}"
                    current_class = name
                    current_class_id = sym_id
                    symbols.append({
                        "id": sym_id,
                        "name": name,
                        "kind": "class",
                        "signature": sline[:120],
                        "line": idx,
                        "end_line": min(idx + 50, len(lines)),
                        "code_snippet": "\n".join(lines[idx-1:min(idx+30, len(lines))])[:500]
                    })
                continue

            f_match = func_pattern.match(line)
            if f_match:
                name = f_match.group(1)
                if name not in control_keywords and name not in IGNORED_UI_WIDGETS and name not in IGNORED_LIFECYCLE_METHODS:
                    kind = "method" if current_class else "function"
                    sym_id = f"{relative_path}:{name}:{idx}"
                    symbols.append({
                        "id": sym_id,
                        "name": name,
                        "kind": kind,
                        "signature": sline[:120],
                        "line": idx,
                        "end_line": min(idx + 30, len(lines)),
                        "code_snippet": "\n".join(lines[idx-1:min(idx+20, len(lines))])[:400]
                    })

                    if current_class_id:
                        relationships.append({
                            "from_symbol_id": current_class_id,
                            "kind": "contains",
                            "to_name": name,
                            "line": idx
                        })

            imp_match = import_pattern.match(line)
            if imp_match:
                imports.append({
                    "raw_target": sline[:120],
                    "line": idx
                })

            call_matches = call_pattern.findall(line)
            for cname in call_matches:
                if cname not in control_keywords and cname not in IGNORED_CALLS and not (f_match and cname == f_match.group(1)):
                    calls.append({
                        "caller_line": idx,
                        "callee_name": cname
                    })

        return {
            "relative_path": relative_path,
            "language": lang,
            "symbols": symbols,
            "calls": calls,
            "imports": imports,
            "relationships": relationships,
            "cognitive_rules": []
        }

    @staticmethod
    def _empty_parse_result(relative_path: str) -> Dict[str, Any]:
        return {
            "relative_path": relative_path,
            "language": "unknown",
            "symbols": [],
            "calls": [],
            "imports": [],
            "relationships": [],
            "cognitive_rules": []
        }
