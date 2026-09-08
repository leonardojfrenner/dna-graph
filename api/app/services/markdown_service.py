import re
from pathlib import Path
from typing import Dict, Any, List

class MarkdownService:
    @staticmethod
    def read_file(file_path: Path) -> str:
        if not file_path.exists():
            raise FileNotFoundError(f"Markdown file not found: {file_path}")
        return file_path.read_text(encoding="utf-8")

    @staticmethod
    def parse_structure(content: str) -> Dict[str, Any]:
        lines = content.splitlines()
        title = "Projeto Sem Nome"
        sections: List[Dict[str, Any]] = []
        current_section = None

        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue

            if stripped.startswith("# "):
                title = stripped[2:].strip()
            elif stripped.startswith("## "):
                if current_section:
                    sections.append(current_section)
                current_section = {
                    "header": stripped[3:].strip(),
                    "content": [],
                    "items": []
                }
            elif stripped.startswith("### "):
                if current_section:
                    current_section["content"].append(stripped[4:].strip())
            elif stripped.startswith("* ") or stripped.startswith("- "):
                item = stripped[2:].strip()
                if current_section:
                    current_section["items"].append(item)
                else:
                    if not sections:
                        current_section = {"header": "Geral", "content": [], "items": []}
                    current_section["items"].append(item)
            elif re.match(r"^\d+\.\s+", stripped):
                item = re.sub(r"^\d+\.\s+", "", stripped).strip()
                if current_section:
                    current_section["items"].append(item)
            else:
                if current_section:
                    current_section["content"].append(stripped)

        if current_section:
            sections.append(current_section)

        return {
            "title": title,
            "sections": sections,
            "raw_text": content
        }
