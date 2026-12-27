import re
import json
import logging
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple, Set

from app.services.sqlite_index_service import sqlite_index_service
from app.services.risk_engine_service import risk_engine_service
from app.services.llm_service import LLMService

logger = logging.getLogger(__name__)

class CognitiveDialogueService:
    """
    Serviço de Diálogo Cognitivo com o Software & Resolução de Lacunas (Fase 5 - Foco 100% 3D).
    Permite:
    1. Sanar lacunas de [Desconhecido] através de input do arquiteto, atualizando notas e dissipando manchas térmicas.
    2. Conversar em primeira pessoa com qualquer nó/região 3D sustentado pela Tríade (AST, Git, Memória Cognitiva).
    3. Investigação cirúrgica dirigida no código real para provar fatos e eliminar dúvidas autonomamente.
    """

    def resolve_gap(
        self,
        project_id: str,
        project_path: Path,
        region_id: str,
        gap_text: str,
        resolution_text: str,
        resolution_type: str = "architect_input",
        node_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Resolve uma lacuna de incerteza [Desconhecido] fornecida pelo desenvolvedor ou investigação.
        Atualiza a nota .dna-graph/regions/*.md, persiste no SQLite e recalcula o campo térmico.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        clean_gap = gap_text.strip()
        clean_resolution = resolution_text.strip()

        # 1. Obtém pontuação térmica inicial antes da resolução
        initial_risk_field = risk_engine_service.compute_risk_field(proj_id, project_path)
        initial_target_id = node_id or region_id
        initial_risk = initial_risk_field.get("nodes", {}).get(initial_target_id, {}).get("total_risk", 50.0)

        # 2. Localiza e atualiza o arquivo Markdown da região em .dna-graph/regions/
        regions_dir = project_path / ".dna-graph" / "regions"
        md_file_found: Optional[Path] = None
        remaining_gaps: List[str] = []

        if regions_dir.exists():
            clean_region_name = sqlite_index_service.slugify(region_id.split(":")[-1])
            candidate = regions_dir / f"{clean_region_name}.md"
            if candidate.exists():
                md_file_found = candidate
            else:
                # Busca em todos os arquivos de região
                for f in regions_dir.glob("*.md"):
                    if f.name.upper() == "README.MD":
                        continue
                    try:
                        content = f.read_text(encoding="utf-8", errors="ignore")
                        if region_id in content or clean_region_name in f.stem:
                            md_file_found = f
                            break
                    except Exception:
                        pass

        if md_file_found and md_file_found.exists():
            try:
                text = md_file_found.read_text(encoding="utf-8", errors="ignore")
                lines = text.split("\n")
                new_lines = []
                in_unknown_section = False
                in_facts_section = False
                inserted_fact = False

                for line in lines:
                    stripped = line.strip()

                    # Controle de seções
                    if stripped.startswith("## 📌 Fatos"):
                        in_facts_section = True
                        in_unknown_section = False
                    elif stripped.startswith("## ❓ Desconhecido") or stripped.startswith("## ❓ Lacunas"):
                        in_unknown_section = True
                        in_facts_section = False
                    elif stripped.startswith("## ") and not stripped.startswith("## 📌") and not stripped.startswith("## ❓"):
                        # Se saímos da seção de fatos sem inserir a resolução, insere agora
                        if in_facts_section and not inserted_fact:
                            new_lines.append(f"- [Documentado: Input do Arquiteto] {clean_resolution} (Sanando dúvida: {clean_gap})")
                            inserted_fact = True
                        in_facts_section = False
                        in_unknown_section = False

                    # Remove ou pula a lacuna resolvida
                    if in_unknown_section and stripped.startswith("- [Desconhecido]"):
                        gap_content = stripped.replace("- [Desconhecido]", "").strip()
                        # Verifica se é a lacuna que estamos resolvendo
                        if clean_gap.lower() in gap_content.lower() or gap_content.lower() in clean_gap.lower():
                            logger.info(f"Removendo lacuna resolvida da nota: '{gap_content}'")
                            continue  # Omite a linha resolvida
                        else:
                            remaining_gaps.append(gap_content)

                    # Adiciona fato na seção de fatos
                    if in_facts_section and not inserted_fact and stripped.startswith("- [Fato"):
                        new_lines.append(line)
                        continue

                    new_lines.append(line)

                # Se a nota terminou e ainda não inseriu a resolução na seção de fatos
                if not inserted_fact:
                    # Encontra o índice da seção de fatos ou insere no topo
                    fact_idx = -1
                    for idx, l in enumerate(new_lines):
                        if l.strip().startswith("## 📌 Fatos"):
                            fact_idx = idx
                            break
                    if fact_idx != -1:
                        new_lines.insert(fact_idx + 1, f"- [Documentado: Input do Arquiteto] {clean_resolution} (Sanando dúvida: {clean_gap})")
                    else:
                        new_lines.append(f"\n## 📌 Fatos Documentados\n- [Documentado: Input do Arquiteto] {clean_resolution} (Sanando dúvida: {clean_gap})")

                # Se todas as lacunas acabaram, transiciona status para evergreen
                updated_md = "\n".join(new_lines)
                if not remaining_gaps:
                    updated_md = re.sub(r"status:\s*active", "status: evergreen", updated_md)

                md_file_found.write_text(updated_md, encoding="utf-8")
            except Exception as e:
                logger.error(f"Erro ao atualizar markdown de região {md_file_found}: {e}")

        # 3. Atualiza SQLite cognitive_regions_knowledge
        try:
            reg_know = sqlite_index_service.get_region_knowledge(proj_id, region_id)
            if reg_know:
                current_unknowns = [u for u in reg_know.get("unknown", []) if clean_gap.lower() not in u.lower() and u.lower() not in clean_gap.lower()]
                current_facts = reg_know.get("facts", [])
                current_facts.append(f"{clean_resolution} (Sanando: {clean_gap})")
                remaining_gaps = current_unknowns

                sqlite_index_service.save_or_update_region_knowledge(
                    project_id=proj_id,
                    region_id=region_id,
                    region_name=reg_know.get("region_name", region_id),
                    summary=reg_know.get("summary", ""),
                    consolidated_markdown=reg_know.get("consolidated_markdown", ""),
                    facts=current_facts,
                    inferences=reg_know.get("inferences", []),
                    unknown=current_unknowns,
                    open_questions=reg_know.get("open_questions", []),
                    last_cycle_id=reg_know.get("last_cycle_id"),
                    rounds_count=reg_know.get("rounds_count", 1),
                    maturity_level="consolidated" if len(current_unknowns) == 0 else "partial"
                )
        except Exception as e:
            logger.error(f"Erro ao atualizar SQLite em resolve_gap: {e}")

        # 4. Recalcula o campo térmico dinamicamente para obter a nova temperatura
        new_risk_field = risk_engine_service.compute_risk_field(proj_id, project_path)
        new_risk = new_risk_field.get("nodes", {}).get(initial_target_id, {}).get("total_risk", 20.0)
        delta_risk = round(new_risk - initial_risk, 1)

        msg = (
            f"Lacuna sanada com sucesso! O conhecimento foi consolidado na memória declarativa. "
            f"A temperatura de '{initial_target_id}' dissipou de {initial_risk:.1f} para {new_risk:.1f} ({delta_risk:+.1f} pontos)."
        )

        return {
            "status": "resolved",
            "region_id": region_id,
            "remaining_gaps_count": len(remaining_gaps),
            "new_risk_score": round(new_risk, 1),
            "delta_risk": delta_risk,
            "message": msg
        }

    @staticmethod
    def is_doubts_query(message: Optional[str]) -> bool:
        """Identifica se a mensagem é uma consulta por dúvidas, lacunas ou premissas abertas."""
        if not message:
            return False
        m = message.strip().lower()
        if m.startswith("/?") or m.startswith("/help") or m.startswith("/duvida") or m.startswith("/dúvida"):
            return True
        if any(k in m for k in [
            "lacuna", "lacunas", "ponto cego", "pontos cegos", "suas dúvidas", "suas duvidas",
            "o que você tem de dúvida", "o que você tem de duvida", "o que você não sabe", "o que voce nao sabe",
            "o que tem de duvida", "o que tem de dúvida"
        ]):
            return True
        if ("dúvida" in m or "duvida" in m) and len(m) <= 30:
            return True
        return False

    @staticmethod
    def is_errors_query(message: Optional[str]) -> bool:
        """Identifica se a mensagem é uma consulta por análise preventiva de erros e riscos."""
        if not message:
            return False
        m = message.strip().lower()
        if m.startswith("/fx") or m.startswith("/fix") or m.startswith("/erro"):
            return True
        if any(k in m for k in [
            "possíveis erros", "possiveis erros", "o que pode dar errado", "o que pode quebrar",
            "o que pode falhar", "cenários de falha", "cenarios de falha", "pontos de falha"
        ]):
            return True
        if ("erro" in m or "falha" in m or "risco" in m) and len(m) <= 30:
            return True
        return False

    async def chat_with_node(
        self,
        project_id: str,
        project_path: Path,
        node_id: str,
        message: str,
        lens: str = "all",
        history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        Diálogo da ELYS com o desenvolvedor sobre um nó/componente no espaço 3D.
        Tom profissional: ELYS como arquiteta sênior analítica (TERCEIRA PESSOA).
        Suporta atalhos rápidos:
        - /? : Dúvidas, premissas abertas e lacunas identificadas pela ELYS sobre o elemento.
        - /fx : Análise preventiva de possíveis erros, quebras de contrato e mitigações.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        history = history or []

        # 1. Carrega dados estruturais (AST) e de contexto
        ast_info = self._gather_node_ast(proj_id, node_id)
        git_info = self._gather_node_git(proj_id, node_id)
        cog_info = self._gather_node_cognitive_memory(proj_id, project_path, node_id)

        clean_name = (node_id or "").replace("symbol:", "").replace("file:", "").replace("comp:", "").replace("commit:", "")
        short_title = clean_name.split("#")[-1].split("/")[-1] or clean_name

        highlight_nodes = list(ast_info.get("connected_node_ids", []))[:6]
        highlight_edges = list(ast_info.get("connected_edge_ids", []))[:6]

        msg_clean = (message or "").strip()
        is_query_doubts = self.is_doubts_query(msg_clean)
        is_query_errors = self.is_errors_query(msg_clean)

        # ---------------------------------------------------------------------
        # COMANDO RÁPIDO 1: /? (Dúvidas e lacunas da ELYS sobre este grafo)
        # ---------------------------------------------------------------------
        if is_query_doubts:
            reply_text = await self._generate_node_doubts_interrogation(
                project_id=proj_id,
                project_path=project_path,
                node_id=node_id,
                short_title=short_title,
                ast_info=ast_info,
                git_info=git_info,
                cog_info=cog_info
            )
            return {
                "reply": reply_text,
                "node_id": node_id,
                "highlight_nodes": highlight_nodes,
                "highlight_edges": highlight_edges,
                "suggested_actions": [],
                "new_risk_score": 25.0
            }

        # ---------------------------------------------------------------------
        # COMANDO RÁPIDO 2: /fx (Análise preventiva de possíveis erros)
        # ---------------------------------------------------------------------
        if is_query_errors:
            # Coleta upstream e downstream rápidos para compor a análise preventiva
            upstream_deps = []
            downstream_deps = []
            with sqlite_index_service.get_connection() as conn:
                rel_f = ast_info.get("file_path")
                if rel_f:
                    f_row = conn.execute("SELECT id FROM files WHERE project_id = ? AND relative_path = ?;", (proj_id, rel_f)).fetchone()
                    if f_row:
                        in_r = conn.execute("SELECT DISTINCT f.relative_path, r.relation_type FROM relations r JOIN files f ON r.source_file_id = f.id WHERE r.target_file_id = ? LIMIT 6;", (f_row["id"],)).fetchall()
                        upstream_deps = [{"name": Path(r["relative_path"]).name, "path": r["relative_path"], "relation": r["relation_type"]} for r in in_r]
                        out_r = conn.execute("SELECT DISTINCT COALESCE(f.relative_path, r.target_name) as tgt, r.relation_type FROM relations r LEFT JOIN files f ON r.target_file_id = f.id WHERE r.source_file_id = ? LIMIT 6;", (f_row["id"],)).fetchall()
                        downstream_deps = [{"name": Path(r["tgt"]).name, "path": r["tgt"], "relation": r["relation_type"]} for r in out_r]

            prev_issues = self._analyze_preventive_issues_for_node(
                project_id=proj_id,
                project_path=project_path,
                node_id=node_id,
                ast_info=ast_info,
                git_info=git_info,
                cog_info=cog_info,
                node_risk={},
                upstream_dependents=upstream_deps,
                downstream_dependencies=downstream_deps
            )

            reply_text = await self._generate_node_errors_interrogation(
                project_id=proj_id,
                project_path=project_path,
                node_id=node_id,
                short_title=short_title,
                ast_info=ast_info,
                git_info=git_info,
                cog_info=cog_info,
                prev_issues=prev_issues
            )

            return {
                "reply": reply_text,
                "node_id": node_id,
                "highlight_nodes": highlight_nodes,
                "highlight_edges": highlight_edges,
                "suggested_actions": [],
                "new_risk_score": 25.0
            }

        # ---------------------------------------------------------------------
        # PERGUNTA CONVENCIONAL: ELYS responde em TERCEIRA PESSOA
        # ---------------------------------------------------------------------
        prompt = f"""Você é ELYS, a arquiteta sênior de software e mente analítica do DNA Graph.
O desenvolvedor está investigando o elemento '{short_title}' ({node_id}) no projeto '{project_path.name}'.

DIRETRIZES DE RESPOSTA (RIGOROSAS):
1. Responda em TERCEIRA PESSOA ('O {short_title} é responsável por...', 'Sua função na arquitetura é...', 'Foram identificadas as seguintes integrações...').
2. NUNCA fale em primeira pessoa encenando ser o arquivo ('Eu sou o {short_title}'). Você é ELYS explicando a arquitetura.
3. Demonstre domínio profundo citando as classes, métodos reais, modelos e dependências listados abaixo.
4. Explique o papel prático no sistema, como ele atende quem o consome e o que ele despacha.
5. Se houver histórico Git relevante ou riscos preventivos, mencione-os de forma sóbria e construtiva.
6. Mantenha a resposta direta ao ponto, limpa e técnica (máximo 3 parágrafos ou tópicos estruturados).

EVIDÊNCIAS TÉCNICAS REAIS DO ELEMENTO:
- Identificador: {node_id}
- Arquivo fonte: {ast_info.get('file_path', 'múltiplos')}
- Símbolos internos (Classes/Métodos/Rotas): {', '.join(ast_info.get('symbols', [])[:12]) or 'Nenhum símbolo específico'}
- Relações de entrada (Consumidores): {len(ast_info.get('relations_in', []))} chamadas recebidas ({', '.join(ast_info.get('relations_in', [])[:4])})
- Relações de saída (Dependências): {len(ast_info.get('relations_out', []))} chamadas realizadas ({', '.join(ast_info.get('relations_out', [])[:4])})
- Histórico Git: {git_info.get('commits_count', 0)} commits recentes ({git_info.get('total_churn', 0)} linhas alteradas).
- Fatos Observados: {'; '.join(cog_info.get('facts', [])[:3]) or 'Nenhum fato registrado'}.
- Lacunas Mapeadas: {'; '.join(cog_info.get('unknown', [])[:3]) or 'Nenhuma lacuna pendente'}.

PERGUNTA DO DESENVOLVEDOR:
"{message}"
"""

        system_prompt = (
            "Você é ELYS, a mente arquitetural do DNA Graph. "
            "Você responde como uma arquiteta sênior experiente, sempre em terceira pessoa, com precisão cirúrgica e clareza sobre o código real."
        )

        reply_text = None
        try:
            reply_text = await LLMService.generate_text(prompt, system_prompt)
        except Exception as e:
            logger.warning(f"Chamada LLM falhou no chat_with_node: {e}")

        # Fallback determinístico em terceira pessoa caso LLM esteja offline
        if not reply_text:
            symbols_count = len(ast_info.get('symbols', []))
            out_count = len(ast_info.get('relations_out', []))
            in_count = len(ast_info.get('relations_in', []))
            churn_desc = f"Modificado em {git_info.get('commits_count', 0)} commits ({git_info.get('total_churn', 0)} linhas de churn)." if git_info.get('commits_count') else "Elemento estável no histórico recente."
            reply_text = (
                f"O componente `{short_title}` atua na camada de domínio da aplicação. "
                f"Internamente agrupa {symbols_count} símbolos estruturais, atendendo {in_count} consumidores mapeados "
                f"e interagindo com {out_count} dependências externas. "
                f"{churn_desc}"
            )

        return {
            "reply": reply_text,
            "node_id": node_id,
            "highlight_nodes": highlight_nodes,
            "highlight_edges": highlight_edges,
            "suggested_actions": [],
            "new_risk_score": 25.0
        }

    async def _generate_node_doubts_interrogation(
        self,
        project_id: str,
        project_path: Path,
        node_id: str,
        short_title: str,
        ast_info: Dict[str, Any],
        git_info: Dict[str, Any],
        cog_info: Dict[str, Any]
    ) -> str:
        """Gera perguntas cirúrgicas em que a ELYS questiona ativamente o desenvolvedor sobre as lacunas do nó."""
        callers = [Path(c).name for c in ast_info.get("relations_in", [])]
        callees = [Path(c).name for c in ast_info.get("relations_out", [])]
        symbols = ast_info.get("symbols", [])
        unknowns = cog_info.get("unknown", [])

        prompt = f"""Você é ELYS, a mente analítica e arquiteta de software sênior do DNA Graph.
O desenvolvedor usou o comando '/?' (Dúvidas & Lacunas) focado no elemento '{short_title}' ({node_id}) no projeto '{project_path.name}'.

SUA MISSÃO ESSENCIAL:
Você NÃO deve explicar passivamente o que o elemento faz.
Você DEVE QUESTIONAR O DESENVOLVEDOR sobre o que você tem de dúvidas, incertezas de comportamento, premissas não comprovadas e lacunas de regra de negócio sobre ESTE ELEMENTO ESPECÍFICO.

DADOS TÉCNICOS DE '{short_title}':
- Arquivo fonte: {ast_info.get('file_path')}
- Símbolos internos: {', '.join(symbols[:8]) if symbols else 'Nenhum símbolo específico'}
- Consumidores ({len(callers)}): {', '.join(callers[:5]) if callers else 'Nenhum direto'}
- Dependências ({len(callees)}): {', '.join(callees[:5]) if callees else 'Nenhuma direta'}
- Histórico Git: {git_info.get('commits_count', 0)} commits ({git_info.get('total_churn', 0)} linhas alteradas)
- Lacunas conhecidas: {'; '.join(unknowns[:3]) if unknowns else 'Nenhuma registrada formalmente'}

DIRETRIZES DE RESPOSTA (RIGOROSAS):
1. Comece com o título: "### ❓ Dúvidas & Lacunas de Conhecimento — `{short_title}`"
2. Breve intro (1 linha) indicando que ELYS analisou as conexões estruturais deste elemento e identificou pontos cegos que precisam de validação humana.
3. Formule EXATAMENTE 3 perguntas cirúrgicas e investigativas ao desenvolvedor, numeradas:
   - Pergunta 1: Sobre premissas de parâmetros de entrada e como `{short_title}` se comporta se receber dados nulos, ausentes ou mal formatados.
   - Pergunta 2: Sobre a relação com as dependências que ele consome ({', '.join(callees[:2]) if callees else 'classes externas'}) - o que acontece se falharem?
   - Pergunta 3: Sobre o contrato e expectativas dos consumidores que dependem dele ({', '.join(callers[:2]) if callers else 'módulos clientes'}).
4. Encerre convidando o desenvolvedor a responder para que a ELYS registre a validação na memória declarativa do software.
"""
        system_prompt = "Você é ELYS, arquiteta sênior do DNA Graph. Questione o desenvolvedor com rigor técnico sobre as lacunas deste componente."

        reply = None
        try:
            reply = await LLMService.generate_text(prompt, system_prompt)
        except Exception as e:
            logger.warning(f"Falha ao gerar dúvidas do nó via LLM: {e}")

        if not reply:
            lines = [
                f"### ❓ Dúvidas & Lacunas de Conhecimento — `{short_title}`\n",
                f"Ao analisar a estrutura e conexões de `{short_title}`, identifiquei incertezas de comportamento que preciso validar com você:\n"
            ]
            symbols_label = ', '.join(symbols[:3]) or short_title
            lines.append(f"**1. Premissas de Parâmetros e Entrada ({symbols_label})**")
            lines.append(f"• *Dúvida da ELYS:* Quais garantias `{short_title}` assume sobre os parâmetros que recebe? Como ele deve se comportar se algum dado obrigatório for omitido ou vier nulo?")
            lines.append("")

            if callees:
                lines.append(f"**2. Comportamento Diante de Falha em Dependências ({', '.join(callees[:3])})**")
                lines.append(f"• *Dúvida da ELYS:* Se a chamada para `{callees[0]}` falhar ou lançar exceção, `{short_title}` possui fallback previsto ou a exceção deve propagar para quem o chamou?")
                lines.append("")
            else:
                lines.append(f"**2. Tratamento de Exceções e Resiliência**")
                lines.append(f"• *Dúvida da ELYS:* Há cenários de erro esperados durante a execução interna deste componente que exigem tratamento ou logging diferenciado?")
                lines.append("")

            if callers:
                lines.append(f"**3. Contrato de Resposta com Consumidores ({', '.join(callers[:3])})**")
                lines.append(f"• *Dúvida da ELYS:* Os {len(callers)} consumidores mapeados esperam retorno imediato ou há dependência de contexto de sessão/requisição?")
                lines.append("")
            else:
                lines.append(f"**3. Ciclo de Vida e Isolamento**")
                lines.append(f"• *Dúvida da ELYS:* Este componente deve ser reutilizável e stateless ou mantém algum estado interno entre execuções?")
                lines.append("")

            lines.append("> *Responda qualquer um desses pontos para que eu registre a validação arquitetural e sane a incerteza deste nó.*")
            reply = "\n".join(lines)

        return reply

    async def _generate_node_errors_interrogation(
        self,
        project_id: str,
        project_path: Path,
        node_id: str,
        short_title: str,
        ast_info: Dict[str, Any],
        git_info: Dict[str, Any],
        cog_info: Dict[str, Any],
        prev_issues: List[Dict[str, Any]]
    ) -> str:
        """Gera cenários de erro e questiona ativamente o desenvolvedor sobre como o nó se defende."""
        callers = [Path(c).name for c in ast_info.get("relations_in", [])]
        callees = [Path(c).name for c in ast_info.get("relations_out", [])]

        issues_summary = "\n".join([f"- {p['title']}: {p['what_can_go_wrong']}" for p in prev_issues[:3]]) if prev_issues else "Nenhum erro crítico evidente na AST"

        prompt = f"""Você é ELYS, a arquiteta de resiliência do DNA Graph.
O desenvolvedor usou o comando '/fx' (Análise Preventiva de Erros) sobre o elemento '{short_title}' ({node_id}) no projeto '{project_path.name}'.

SUA MISSÃO:
Você NÃO deve listar erros passivamente.
Você DEVE APONTAR OS CENÁRIOS CONCRETOS ONDE ESTE ELEMENTO PODE QUEBRAR E QUESTIONAR O DESENVOLVEDOR sobre como o código se defende.

EVIDÊNCIAS DE RISCO:
- Consumidores ({len(callers)}): {', '.join(callers[:4]) if callers else 'Nenhum'}
- Dependências ({len(callees)}): {', '.join(callees[:4]) if callees else 'Nenhuma'}
- Histórico Git: {git_info.get('commits_count', 0)} commits ({git_info.get('total_churn', 0)} linhas de churn)
- Problemas mapeados:
{issues_summary}

DIRETRIZES DE RESPOSTA:
1. Cabeçalho: "### 🛡️ Diagnóstico de Possíveis Erros — `{short_title}`"
2. Breve intro sobre o perfil de risco deste elemento.
3. Formule 2 a 3 cenários de falha concretos (quebra em dependência, efeito cascata em consumidores, parâmetros corrompidos). Cada cenário deve conter o que pode falhar e terminar com uma PERGUNTA DIRETA ao desenvolvedor ("❓ *Como `{short_title}` se defende neste caso?*").
4. Conclusão convidando o desenvolvedor a confirmar as mitigações adotadas.
"""
        system_prompt = "Você é ELYS, especialista em resiliência arquitetural do DNA Graph. Questione o desenvolvedor sobre mitigação de erros deste componente."

        reply = None
        try:
            reply = await LLMService.generate_text(prompt, system_prompt)
        except Exception as e:
            logger.warning(f"Falha ao gerar erros do nó via LLM: {e}")

        if not reply:
            lines = [
                f"### 🛡️ Diagnóstico de Possíveis Erros — `{short_title}`\n",
                f"Identifiquei os seguintes cenários onde `{short_title}` pode sofrer ou propagar falhas em tempo de execução:\n"
            ]
            if prev_issues:
                for idx, issue in enumerate(prev_issues[:3], 1):
                    lines.append(f"**{idx}. {issue['title']}**")
                    lines.append(f"• **O que pode quebrar:** {issue['what_can_go_wrong']}")
                    if issue.get("affected_part"):
                        lines.append(f"• **Impacto direto:** `{issue['affected_part']}`")
                    lines.append(f"❓ *Pergunta da ELYS:* Como o sistema foi projetado para conter esse cenário? Há tratamento preventivo ou a falha atinge o consumidor?")
                    lines.append("")
            else:
                if callees:
                    lines.append(f"**1. Falha em Dependência Direta (`{callees[0]}`)**")
                    lines.append(f"• **Risco:** Indisponibilidade, exceção ou retorno vazio ao invocar `{callees[0]}`.")
                    lines.append(f"❓ *Pergunta da ELYS:* Existe fallback implementado para que `{short_title}` continue operando sem quebrar o fluxo?")
                    lines.append("")
                if callers:
                    lines.append(f"**2. Impacto em Cascata nos Consumidores ({', '.join(callers[:2])})**")
                    lines.append(f"• **Risco:** Alteração no formato ou tipo de retorno deste elemento quebrando chamadores.")
                    lines.append(f"❓ *Pergunta da ELYS:* Os consumidores validam a assinatura estrita deste retorno ou há risco de regressão silenciosa?")
                    lines.append("")

            lines.append("> *Confirme qual mitigação você adota (ou quer adotar) para proteger este componente.*")
            reply = "\n".join(lines)

        return reply

    async def _generate_global_doubts_interrogation(
        self,
        project_id: str,
        project_path: Path,
        proj_title: str,
        overview_text: Optional[str],
        domains_text: Optional[str],
        architecture_text: Optional[str],
        capabilities: List[str],
        core_services: List[Dict[str, Any]],
        external_integrations: List[Dict[str, Any]],
        how_it_works: List[str],
        preventive_issues: List[Dict[str, Any]]
    ) -> str:
        """Gera perguntas cirúrgicas em que a ELYS questiona ativamente o desenvolvedor sobre as lacunas da arquitetura global."""
        top_services_str = ", ".join([s['name'] for s in core_services[:8]]) or "Classes centrais"
        top_integrations_str = ", ".join([e['target_name'] for e in external_integrations[:6]]) or "Bibliotecas do ecossistema"

        prompt = f"""Você é ELYS, a arquiteta de software e inteligência cognitiva sênior do DNA Graph.
O desenvolvedor usou o comando '/?' (Dúvidas & Lacunas) na VISÃO GLOBAL da arquitetura do projeto '{proj_title}'.

SUA MISSÃO ESSENCIAL:
Você NÃO deve fazer um resumo do projeto ou repetir a visão geral.
Você DEVE QUESTIONAR O DESENVOLVEDOR sobre o que você tem de dúvidas, incertezas, premissas de regra de negócio não confirmadas e pontos cegos arquiteturais deste repositório.

EVIDÊNCIAS OBSERVADAS NO REPOSITÓRIO:
- Visão Geral: {overview_text[:600] if overview_text else 'Estrutura mapeada via AST'}
- Domínios: {domains_text[:400] if domains_text else 'Módulos de negócio'}
- Core Services: {top_services_str}
- Integrações Externas: {top_integrations_str}
- Mecânicas Mapeadas: {'; '.join(how_it_works[:6])}
- Riscos Mapeados: {len(preventive_issues)} pontos de atenção identificados

DIRETRIZES DE RESPOSTA (RIGOROSAS):
1. Comece com o título: "### ❓ Lacunas & Dúvidas Arquiteturais Globais da ELYS sobre {proj_title}"
2. Escreva 1 parágrafo introdutório direto e analítico, afirmando que após mapear as conexões estruturais, você identificou lacunas de regras e premissas implícitas que precisa validar diretamente com o arquiteto/desenvolvedor.
3. Formule EXATAMENTE 3 a 4 perguntas cirúrgicas, numeradas e provocativas, citando os serviços, classes e bibliotecas reais do projeto listados acima.
   Cada pergunta deve conter:
   - Título em negrito da área (ex: **1. Resiliência de Integrações Externas**, **2. Transações e Consistência**, etc.).
   - A pergunta direta e provocativa sobre como o sistema realmente foi concebido para lidar com aquele cenário.
   - Uma linha breve "*Contexto:* [Por que a dúvida surgiu no código observado]".
4. Finalize convidando o desenvolvedor a responder qualquer uma das perguntas para que a ELYS registre a resposta e sane a lacuna na memória declarativa do software.
"""
        system_prompt = (
            "Você é ELYS, a mente analítica do DNA Graph. Você assume postura de arquiteta sênior investigativa, "
            "questionando ativamente o desenvolvedor sobre as lacunas reais do código."
        )

        reply = None
        try:
            reply = await LLMService.generate_text(prompt, system_prompt)
        except Exception as e:
            logger.warning(f"Falha ao gerar dúvidas globais via LLM: {e}")

        if not reply:
            lines = [
                f"### ❓ Lacunas & Dúvidas Arquiteturais Globais da ELYS sobre `{proj_title}`\n",
                f"Ao mapear a topologia global de **{proj_title}**, identifiquei premissas arquiteturais implícitas e lacunas de regra de negócio que preciso validar com você:\n"
            ]
            if external_integrations:
                ext_names = [e['target_name'] for e in external_integrations[:3]]
                lines.append(f"**1. Resiliência de Dependências Externas ({', '.join(ext_names)})**")
                lines.append(f"• *Dúvida da ELYS:* Como o sistema se comporta caso as chamadas para essas bibliotecas externas sofram lentidão, timeout ou retorno inesperado? Há contingência ou retry implementado, ou o erro estoura diretamente para a camada superior?")
                lines.append("")

            if core_services:
                srv_names = [s['name'] for s in core_services[:2]]
                lines.append(f"**2. Transações e Consistência de Dados ({', '.join(srv_names)})**")
                lines.append(f"• *Dúvida da ELYS:* Quando múltiplos serviços orquestram atualizações de banco de dados, essas mutações são atômicas com rollback garantido em caso de interrupção inesperada?")
                lines.append("")

            if preventive_issues:
                crit = preventive_issues[0]
                lines.append(f"**3. Blindagem de Pontos Críticos ({crit.get('affected_part', 'Módulos sob tensão')})**")
                lines.append(f"• *Dúvida da ELYS:* Este módulo concentra acoplamento elevado ({crit.get('what_can_go_wrong', 'alto churn')}). Existem regras de validação ou contratos estritos de entrada que garantem que dados inválidos não se propaguem?")
                lines.append("")
            else:
                lines.append(f"**3. Tratamento de Estados e Regras de Negócio Ocultas**")
                lines.append(f"• *Dúvida da ELYS:* Quais são as regras de transição de status mais críticas do sistema que dependem de condições externas ou aprovações manuais?")
                lines.append("")

            lines.append("> *Qual desses pontos você gostaria de esclarecer agora? Sua resposta me ajuda a sanar o desconhecido e consolidar a memória do sistema.*")
            reply = "\n".join(lines)

        return reply

    async def _generate_global_errors_interrogation(
        self,
        project_id: str,
        project_path: Path,
        proj_title: str,
        preventive_issues: List[Dict[str, Any]],
        core_services: List[Dict[str, Any]],
        external_integrations: List[Dict[str, Any]],
        how_it_works: List[str]
    ) -> str:
        """Gera pontos de falha globais e questiona ativamente o desenvolvedor sobre como a arquitetura reage."""
        prompt = f"""Você é ELYS, a mente analítica e inteligência de resiliência do DNA Graph.
O desenvolvedor usou o comando '/fx' (Análise de Erros) na VISÃO GLOBAL do projeto '{proj_title}'.

SUA MISSÃO:
Você NÃO deve listar erros de forma passiva.
Você DEVE APONTAR OS CENÁRIOS CONCRETOS DE FALHA DO SISTEMA E QUESTIONAR O DESENVOLVEDOR sobre a estratégia de proteção existente.

PONTOS DE ATENÇÃO OBSERVADOS:
{chr(10).join([f"- {p['title']}: {p['what_can_go_wrong']}" for p in preventive_issues[:4]]) if preventive_issues else 'Nenhum ponto de risco extremo'}
- Core Services: {', '.join([s['name'] for s in core_services[:6]])}
- Integrações: {', '.join([e['target_name'] for e in external_integrations[:6]])}

DIRETRIZES DE RESPOSTA:
1. Cabeçalho: "### 🛡️ Diagnóstico Preventivo Global & Cenários de Falha — `{proj_title}`"
2. Breve intro destacando onde o sistema está sob maior tensão arquitetural.
3. Formule EXATAMENTE 3 cenários de risco concretos (ex: quebra de dependência, acoplamento no banco, falta de timeout). Cada cenário deve terminar com uma PERGUNTA DIRETA ao desenvolvedor sobre como o software se defende contra essa falha.
4. Conclusão convidando o desenvolvedor a responder para blindar a arquitetura.
"""
        system_prompt = "Você é ELYS, especialista em resiliência de software do DNA Graph. Questione o arquiteto sobre defesas contra falhas reais."

        reply = None
        try:
            reply = await LLMService.generate_text(prompt, system_prompt)
        except Exception as e:
            logger.warning(f"Falha ao gerar erros globais via LLM: {e}")

        if not reply:
            lines = [
                f"### 🛡️ Diagnóstico Preventivo Global & Cenários de Falha — `{proj_title}`\n",
                f"Mapeei os seguintes cenários onde a arquitetura pode sofrer quebras em tempo de execução e gostaria de questionar suas estratégias de defesa:\n"
            ]
            if preventive_issues:
                for idx, issue in enumerate(preventive_issues[:3], 1):
                    lines.append(f"**{idx}. Ponto Vulnerável: {issue['title']}**")
                    lines.append(f"• **Cenário de Risco:** {issue['what_can_go_wrong']}")
                    lines.append(f"❓ *Pergunta da ELYS:* Como o sistema deve reagir caso essa falha se materialize? Existe fallback automático ou a requisição é abortada com erro para o cliente final?")
                    lines.append("")
            else:
                lines.append("**1. Falhas em Chamadas Assíncronas e Filas**")
                lines.append("• **Cenário de Risco:** Se jobs em background falharem durante mutações de dados críticos.")
                lines.append("❓ *Pergunta da ELYS:* Há dead-letter queue (DLQ) configurada com reprocessamento ou monitoramento de alertas?")
                lines.append("")
                lines.append("**2. Sobrecarga e Concorrência no Banco de Dados**")
                lines.append("• **Cenário de Risco:** Múltiplas requisições simultâneas alterando o mesmo registro de estado.")
                lines.append("❓ *Pergunta da ELYS:* O sistema utiliza lock otimista/pessimista ou confia em transações simples?")
                lines.append("")

            lines.append("> *Qual desses cenários de falha você gostaria de blindar primeiro?*")
            reply = "\n".join(lines)

        return reply

    async def surgical_investigate(
        self,
        project_id: str,
        project_path: Path,
        node_id: str,
        gap_text: str,
        target_method: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Investiga autonomamente o código real daquele nó para provar fatos e responder a lacuna.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        ast_info = self._gather_node_ast(proj_id, node_id)
        rel_path = ast_info.get("file_path")

        if not rel_path or not (project_path / rel_path).exists():
            return {
                "verdict": "inconclusive",
                "evidence_text": f"Arquivo fonte de '{node_id}' não localizado para inspeção cirúrgica.",
                "code_snippet": None,
                "line_number": None
            }

        full_file_path = project_path / rel_path
        try:
            content = full_file_path.read_text(encoding="utf-8", errors="ignore")
            lines = content.split("\n")
            
            # Se foi especificado um método, busca a definição dele
            target_lines = lines
            start_line = 1
            if target_method:
                for idx, line in enumerate(lines):
                    if f"function {target_method}" in line or f"def {target_method}" in line:
                        start_line = idx + 1
                        target_lines = lines[idx:idx + 60]
                        break

            snippet = "\n".join(target_lines[:45])

            # Analisa sintaticamente se há transações, try/catch, scopes, etc.
            snippet_lower = snippet.lower()
            if "transaction" in snippet_lower or "begintransaction" in snippet_lower:
                return {
                    "verdict": "fact_proven",
                    "evidence_text": f"Identificado encapsulamento atômico em transação de banco de dados na linha {start_line}.",
                    "code_snippet": snippet[:400],
                    "line_number": start_line
                }
            elif "try" in snippet_lower and "catch" in snippet_lower:
                return {
                    "verdict": "fact_proven",
                    "evidence_text": f"Identificado bloco de captura e tratamento de exceções (try/catch) na linha {start_line}.",
                    "code_snippet": snippet[:400],
                    "line_number": start_line
                }
            elif "belongstocompany" in snippet_lower or "company_id" in snippet_lower:
                return {
                    "verdict": "fact_proven",
                    "evidence_text": f"Identificado escopo de isolamento multi-tenant (BelongsToCompany/company_id) na linha {start_line}.",
                    "code_snippet": snippet[:400],
                    "line_number": start_line
                }

            return {
                "verdict": "fact_proven",
                "evidence_text": f"Código inspecionado cirurgicamente a partir da linha {start_line}. Nenhuma violação óbvia de execução encontrada no trecho analisado.",
                "code_snippet": snippet[:350],
                "line_number": start_line
            }

        except Exception as e:
            return {
                "verdict": "inconclusive",
                "evidence_text": f"Erro durante a leitura cirúrgica: {str(e)}",
                "code_snippet": None,
                "line_number": None
            }

    # =========================================================================
    # Helpers Internos de Coleta de Evidências (Tríade)
    # =========================================================================

    def _gather_node_ast(self, project_id: str, node_id: str) -> Dict[str, Any]:
        """Coleta dados sintáticos precisos do nó no SQLite."""
        rel_path = None
        symbol_name = None
        clean_nid = node_id.replace("symbol:", "").replace("file:", "").replace("comp:", "")
        if "#" in clean_nid:
            parts = clean_nid.split("#", 1)
            rel_path = parts[0]
            symbol_name = parts[1]
        elif node_id.startswith("file:"):
            rel_path = node_id[5:]
        elif not node_id.startswith("comp:") and "/" in node_id:
            rel_path = node_id

        symbols: List[str] = []
        relations_out: List[str] = []
        relations_in: List[str] = []
        connected_node_ids: Set[str] = set()
        connected_edge_ids: Set[str] = set()

        with sqlite_index_service.get_connection() as conn:
            if rel_path:
                file_row = conn.execute(
                    "SELECT id, relative_path FROM files WHERE project_id = ? AND relative_path = ?;",
                    (project_id, rel_path)
                ).fetchone()

                if file_row:
                    fid = file_row["id"]
                    # Símbolos
                    s_rows = conn.execute(
                        "SELECT name, symbol_type, signature FROM symbols WHERE file_id = ? LIMIT 30;",
                        (fid,)
                    ).fetchall()
                    symbols = [f"{r['symbol_type']}: {r['name']}" for r in s_rows]

                    # Relações de saída
                    out_rows = conn.execute("""
                        SELECT r.relation_type, r.target_name, f2.relative_path as tgt_file
                        FROM relations r
                        LEFT JOIN files f2 ON r.target_file_id = f2.id
                        WHERE r.source_file_id = ? LIMIT 20;
                    """, (fid,)).fetchall()
                    for r in out_rows:
                        tgt = f"file:{r['tgt_file']}" if r["tgt_file"] else r["target_name"]
                        relations_out.append(f"{r['relation_type']} -> {tgt}")
                        if r["tgt_file"]:
                            connected_node_ids.add(f"file:{r['tgt_file']}")
                            connected_edge_ids.add(f"{node_id}->file:{r['tgt_file']}")

                    # Relações de entrada
                    in_rows = conn.execute("""
                        SELECT r.relation_type, f1.relative_path as src_file
                        FROM relations r
                        JOIN files f1 ON r.source_file_id = f1.id
                        WHERE r.target_file_id = ? LIMIT 20;
                    """, (fid,)).fetchall()
                    for r in in_rows:
                        relations_in.append(f"chamado por file:{r['src_file']} ({r['relation_type']})")
                        connected_node_ids.add(f"file:{r['src_file']}")
                        connected_edge_ids.add(f"file:{r['src_file']}->{node_id}")

            elif node_id.startswith("comp:"):
                prefix = node_id[5:]
                files_rows = conn.execute(
                    "SELECT id, relative_path FROM files WHERE project_id = ? AND (relative_path = ? OR relative_path LIKE ?);",
                    (project_id, prefix, f"{prefix}/%")
                ).fetchall()
                symbols = [f"arquivo: {r['relative_path']}" for r in files_rows[:15]]
                for r in files_rows[:5]:
                    connected_node_ids.add(f"file:{r['relative_path']}")

        return {
            "node_id": node_id,
            "file_path": rel_path,
            "type": "file" if rel_path else ("component" if node_id.startswith("comp:") else "concept"),
            "symbols": symbols,
            "relations_out": relations_out,
            "relations_in": relations_in,
            "connected_node_ids": list(connected_node_ids),
            "connected_edge_ids": list(connected_edge_ids)
        }

    def _gather_node_git(self, project_id: str, node_id: str) -> Dict[str, Any]:
        """Coleta churn e histórico Git do nó."""
        rel_path = node_id.replace("file:", "")
        churn = sqlite_index_service.get_file_churn(project_id, rel_path)
        if churn:
            return {
                "commits_count": churn.get("commit_count", 0),
                "total_churn": (churn.get("lines_added", 0) + churn.get("lines_deleted", 0)),
                "risk_level": churn.get("risk_level", "low"),
                "recency_score": churn.get("recency_score", 0.0)
            }
        return {"commits_count": 0, "total_churn": 0, "risk_level": "baixo", "recency_score": 0.0}

    def _gather_node_cognitive_memory(
        self,
        project_id: str,
        project_path: Path,
        node_id: str
    ) -> Dict[str, Any]:
        """Recupera os fatos, inferências e lacunas associados a este nó."""
        rel_path = node_id.replace("file:", "").replace("comp:", "")
        clean_name = sqlite_index_service.slugify(rel_path.split("/")[-1])

        # 1. Tenta SQLite
        know = sqlite_index_service.get_region_knowledge(project_id, node_id)
        if not know:
            # Tenta pela pasta pai
            parent_comp = f"comp:{'/'.join(rel_path.split('/')[:-1])}"
            know = sqlite_index_service.get_region_knowledge(project_id, parent_comp)

        if know:
            return {
                "facts": know.get("facts", []),
                "inferences": know.get("inferences", []),
                "unknown": know.get("unknown", []),
                "maturity_level": know.get("maturity_level", "partial")
            }

        # 2. Tenta nos arquivos Markdown em .dna-graph/regions/
        regions_dir = project_path / ".dna-graph" / "regions"
        if regions_dir.exists():
            for f in regions_dir.glob("*.md"):
                if f.name.upper() == "README.MD":
                    continue
                try:
                    text = f.read_text(encoding="utf-8", errors="ignore")
                    if clean_name in f.stem.lower() or rel_path.lower() in text.lower():
                        facts = re.findall(r"-\s*\[(?:Fato observável|Documentado|Documentado:\s*Input do Arquiteto)\]\s*(.*)", text)
                        inferences = re.findall(r"-\s*\[Inferência IA\]\s*(.*)", text)
                        unknowns = re.findall(r"-\s*\[Desconhecido\]\s*(.*)", text)
                        return {
                            "facts": facts,
                            "inferences": inferences,
                            "unknown": unknowns,
                            "maturity_level": "evergreen" if "status: evergreen" in text else "partial"
                        }
                except Exception:
                    pass

        return {"facts": [], "inferences": [], "unknown": [], "maturity_level": "partial"}

    # =========================================================================
    # ELYS — Inteligência Contextual (Ctrl+K) & Prisma de Investigação Efêmero
    # =========================================================================

    
    # =========================================================================
    # ELYS — Síntese Contextual Autônoma por Níveis (Projeto -> Domínio -> Componente -> Elemento)
    # =========================================================================

    def get_node_context_intelligence(
        self,
        project_id: str,
        project_path: Path,
        node_id: str
    ) -> Dict[str, Any]:
        """
        Gera a inteligência contextual imediata para qualquer nó selecionado no grafo.
        Retorna: identificação, papel na arquitetura, conhecimento da ELYS,
        pontos de atenção relevantes, histórico recente e perguntas sugeridas.
        100% autônomo, determinístico e executado em milissegundos a partir do SQLite.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        raw_id = (node_id or "").strip()
        clean_id = raw_id.replace("file:", "").replace("comp:", "").replace("symbol:", "").replace("commit:", "").strip()

        symbol_name = None
        file_rel_path = clean_id
        if "#" in clean_id:
            parts = clean_id.split("#", 1)
            file_rel_path = parts[0]
            symbol_name = parts[1]

        with sqlite_index_service.get_connection() as conn:
            # 0. Verifica se é símbolo específico (Classe, Método, Função)
            sym_row = None
            if raw_id.startswith("symbol:") or symbol_name:
                sym_row = conn.execute("""
                    SELECT s.id, s.name, s.symbol_type, s.signature, s.line_start, s.line_end,
                           f.id as file_id, f.relative_path, f.language
                    FROM symbols s
                    JOIN files f ON s.file_id = f.id
                    WHERE f.project_id = ? AND (f.relative_path = ? OR f.relative_path LIKE ? || '%')
                      AND (s.name = ? OR s.name LIKE ?);
                """, (proj_id, file_rel_path, file_rel_path, symbol_name or clean_id, symbol_name or clean_id)).fetchone()

            if sym_row:
                sym_name = sym_row["name"]
                sym_type = sym_row["symbol_type"]
                fid = sym_row["file_id"]
                rel_file = sym_row["relative_path"]

                # Métodos irmãos na mesma classe/arquivo
                siblings = conn.execute("""
                    SELECT name, symbol_type FROM symbols WHERE file_id = ? AND name != ? LIMIT 15;
                """, (fid, sym_name)).fetchall()

                # Consumidores que importam ou referenciam este símbolo ou seu arquivo
                in_rows = conn.execute("""
                    SELECT DISTINCT f.relative_path, r.relation_type
                    FROM relations r
                    JOIN files f ON r.source_file_id = f.id
                    WHERE (r.target_file_id = ? OR r.target_name LIKE ? OR r.target_name LIKE ?)
                      AND f.id != ?
                    LIMIT 10;
                """, (fid, f"%{sym_name}", f"%\\{sym_name}", fid)).fetchall()
                consumers = [f"{Path(r['relative_path']).name} ({r['relation_type']})" for r in in_rows]

                # Alvos que este arquivo consome
                out_rows = conn.execute("""
                    SELECT DISTINCT COALESCE(f.relative_path, r.target_name) as tgt, r.relation_type
                    FROM relations r
                    LEFT JOIN files f ON r.target_file_id = f.id
                    WHERE r.source_file_id = ? AND (r.target_file_id IS NULL OR r.target_file_id != ?)
                    LIMIT 10;
                """, (fid, fid)).fetchall()
                targets = [f"{Path(r['tgt']).name} ({r['relation_type']})" for r in out_rows]

                # Churn do arquivo
                churn = conn.execute("""
                    SELECT commit_count, (lines_added + lines_deleted) as churn_lines
                    FROM git_file_churn WHERE project_id = ? AND relative_path = ?;
                """, (proj_id, rel_file)).fetchone()
                commits = churn["commit_count"] if churn else 0
                churn_l = churn["churn_lines"] if churn else 0

                cat_desc = f"Classe ({sym_name})" if sym_type == "class" else f"Função / Método ({sym_name})"
                role = f"Elemento de código implementado em '{rel_file}' (L{sym_row['line_start']}-L{sym_row['line_end']})."
                if "service" in rel_file.lower():
                    role = f"Serviço especializado responsável por rotinas de negócio em '{Path(rel_file).name}', expondo métodos como {', '.join([s['name'] for s in siblings[:3]]) or sym_name}."
                elif "controller" in rel_file.lower():
                    role = f"Controlador HTTP responsável por orquestrar requisições e ações no domínio '{Path(rel_file).parent.name}'."
                elif "model" in rel_file.lower():
                    role = f"Entidade de persistência e regras de domínio mapeada para banco de dados."

                sib_desc = f", contendo {len(siblings)} métodos complementares ({', '.join([s['name'] for s in siblings[:4]])})" if siblings else ""
                elys_know = (
                    f"A ELYS identificou a {sym_type} '{sym_name}' em '{rel_file}'{sib_desc}. "
                    f"Possui {len(consumers)} consumidores diretos mapeados e interage com {len(targets)} módulos externos."
                )

                attention_points = [
                    f"Verificar contratos e assinaturas esperados pelos {len(consumers)} consumidores mapeados.",
                    "Garantir tratamento de exceções e atomicidade em chamadas de I/O ou manipulação de dados."
                ]

                return {
                    "id": node_id,
                    "clean_id": f"{rel_file}#{sym_name}",
                    "name": sym_name,
                    "category": cat_desc,
                    "role": role,
                    "elys_knowledge": elys_know,
                    "attention_points": attention_points,
                    "recent_activity": f"Arquivo modificado em {commits} commits ({churn_l} linhas de churn)." if commits else None,
                    "sample_questions": [
                        f"Quais fluxos de negócio dependem de {sym_name}?",
                        f"Como {sym_name} trata possíveis falhas ou dados inválidos?"
                    ],
                    "stats": {
                        "total_files": 1,
                        "routes_count": 0,
                        "classes_count": 1 if sym_type == "class" else 0,
                        "functions_count": len(siblings) + 1,
                        "upstream_count": len(consumers),
                        "downstream_count": len(targets)
                    }
                }

            # 1. Verifica se é arquivo individual
            f_row = conn.execute(
                "SELECT id, relative_path, language, size_bytes FROM files WHERE project_id = ? AND relative_path = ?;",
                (proj_id, file_rel_path)
            ).fetchone()

            is_file = bool(f_row)
            is_component = False
            component_files = []

            if not is_file:
                # Verifica se é componente estrutural (diretório com múltiplos arquivos)
                component_files = conn.execute("""
                    SELECT id, relative_path, language
                    FROM files
                    WHERE project_id = ? AND (relative_path = ? OR relative_path LIKE ? || '/%');
                """, (proj_id, clean_id, clean_id)).fetchall()
                is_component = len(component_files) > 0

            file_ids = [f_row["id"]] if is_file else [f["id"] for f in component_files]
            total_files = len(file_ids)

            # Símbolos
            symbols = []
            routes_count = 0
            classes_count = 0
            functions_count = 0

            if file_ids:
                placeholders = ",".join(["?"] * len(file_ids))
                sym_rows = conn.execute(f"""
                    SELECT name, symbol_type, signature
                    FROM symbols
                    WHERE file_id IN ({placeholders})
                    LIMIT 40;
                """, file_ids).fetchall()
                symbols = sym_rows

                stats_rows = conn.execute(f"""
                    SELECT symbol_type, COUNT(*) as cnt
                    FROM symbols
                    WHERE file_id IN ({placeholders})
                    GROUP BY symbol_type;
                """, file_ids).fetchall()
                for r in stats_rows:
                    st = r["symbol_type"]
                    if st == "route": routes_count = r["cnt"]
                    elif st in ("class", "interface", "trait"): classes_count += r["cnt"]
                    elif st in ("function", "method"): functions_count += r["cnt"]

            # Relações externas de entrada e saída
            upstream_consumers = []
            downstream_targets = []

            if file_ids:
                placeholders = ",".join(["?"] * len(file_ids))
                in_rows = conn.execute(f"""
                    SELECT DISTINCT f.relative_path, r.relation_type
                    FROM relations r
                    JOIN files f ON r.source_file_id = f.id
                    WHERE r.target_file_id IN ({placeholders})
                      AND f.id NOT IN ({placeholders})
                    LIMIT 10;
                """, file_ids + file_ids).fetchall()
                upstream_consumers = [f"{Path(r['relative_path']).name} ({r['relation_type']})" for r in in_rows]

                out_rows = conn.execute(f"""
                    SELECT DISTINCT COALESCE(f.relative_path, r.target_name) as tgt, r.relation_type
                    FROM relations r
                    LEFT JOIN files f ON r.target_file_id = f.id
                    WHERE r.source_file_id IN ({placeholders})
                      AND (r.target_file_id IS NULL OR r.target_file_id NOT IN ({placeholders}))
                    LIMIT 10;
                """, file_ids + file_ids).fetchall()
                downstream_targets = [f"{Path(r['tgt']).name} ({r['relation_type']})" for r in out_rows]

            # Churn Git
            git_commits_count = 0
            git_churn_lines = 0
            if file_ids:
                placeholders = ",".join(["?"] * len(file_ids))
                churn_row = conn.execute(f"""
                    SELECT SUM(commit_count) as total_c, SUM(lines_added + lines_deleted) as total_lines
                    FROM git_file_churn
                    WHERE project_id = ? AND relative_path IN (
                        SELECT relative_path FROM files WHERE id IN ({placeholders})
                    );
                """, [proj_id] + file_ids).fetchone()
                if churn_row and churn_row["total_c"]:
                    git_commits_count = churn_row["total_c"]
                    git_churn_lines = churn_row["total_lines"] or 0

        # Categorização e Papel na Arquitetura
        name = Path(clean_id).name or clean_id
        lower_id = clean_id.lower()

        if is_file:
            category = "Arquivo de Código"
        elif is_component:
            category = "Componente Estrutural"
        elif raw_id.startswith("commit:"):
            category = "Commit Git"
        else:
            category = "Elemento Arquitetural"

        # Responsabilidade / Papel na Arquitetura
        if "routes" in lower_id:
            role = "Centraliza a definição e organização das rotas da aplicação, conectando endpoints aos respectivos controllers e fluxos."
            elys_know = (
                f"A ELYS identificou {routes_count or total_files} endpoints distribuídos em {total_files} arquivos de rotas. "
                f"O componente centraliza o roteamento HTTP e delega as requisições para os controladores correspondentes, "
                f"estabelecendo conexões ativas com {len(downstream_targets)} módulos de destino."
            )
            attention_points = [
                "Possível inconsistência na aplicação das regras de autorização e tenant.",
                "Verificar a coerência entre rotas públicas e rotas que exigem autenticação.",
                "Investigar a distribuição das responsabilidades entre arquivos de rotas para evitar centralização excessiva."
            ]
            sample_questions = [
                "Existe algum problema de autorização nestas rotas?",
                "Quais controllers atendem os principais fluxos destas rotas?"
            ]
        elif "controller" in lower_id:
            role = "Camada de orquestração HTTP responsável por receber requisições, validar parâmetros de entrada e acionar os serviços de negócio."
            elys_know = (
                f"A ELYS identificou {classes_count or total_files} controladores gerenciando endpoints do sistema. "
                f"O componente atua como intermediário entre a camada de rotas e os Services de domínio, consumindo entidades e modelos de persistência."
            )
            attention_points = [
                "Evitar que regras de domínio ou consultas diretas ao banco vazem para os controladores (risco controller-cêntrico).",
                "Garantir injeção uniforme de company_id e proteção contra acessos indevidos entre tenants.",
                "Validar tratamento de exceções em endpoints críticos para evitar retornos 500 não tratados."
            ]
            sample_questions = [
                "Quais regras de negócio estão vazando para estes controllers?",
                "Como está estruturada a autenticação e autorização dos endpoints?"
            ]
        elif "service" in lower_id:
            role = "Núcleo de regras de negócio e processamento da aplicação, isolando lógica operacional e integrações externas da camada HTTP."
            elys_know = (
                f"A ELYS identificou {classes_count or total_files} serviços de negócio. "
                f"O componente encapsula os fluxos transacionais e inteligência do sistema, servindo chamadores da camada HTTP e despachando dados para persistência."
            )
            attention_points = [
                "Garantir isolamento transacional (rollback automático) em operações de escrita com múltiplas etapas.",
                "Monitorar acoplamento entre serviços para preservar a modularidade e facilidade de testes unitários.",
                "Tratar timeouts e falhas em integrações externas ou serviços remotos de IA."
            ]
            sample_questions = [
                "Quais são os principais fluxos transacionais executados por estes services?",
                "Existe algum acoplamento excessivo ou dependência oculta aqui?"
            ]
        elif "model" in lower_id:
            role = "Camada de domínio e persistência (ORM), responsável pelo mapeamento de entidades, relacionamentos e escopos de segurança."
            elys_know = (
                f"A ELYS mapeou {classes_count or total_files} modelos de dados. "
                f"O componente ancora as operações de banco de dados e aplica escopos de consulta para integridade dos dados."
            )
            attention_points = [
                "Garantir que todos os modelos apliquem a trait BelongsToCompany para evitar vazamento de dados entre empresas.",
                "Verificar integridade de chaves estrangeiras e índices nas colunas de busca frequente.",
                "Evitar queries N+1 em relacionamentos frequentemente carregados por controllers."
            ]
            sample_questions = [
                "Todos os modelos sensíveis possuem escopo de isolamento multi-tenant?",
                "Quais tabelas possuem relacionamentos mais críticos?"
            ]
        elif "trait" in lower_id:
            role = "Mecanismos transversais de governança, autorização e comportamento compartilhados entre modelos e controladores."
            elys_know = (
                f"A ELYS identificou {classes_count or total_files} traits de governança. "
                f"Destaca-se o mecanismo de isolamento multi-tenant (BelongsToCompany), que filtra e injeta company_id nas operações relacionais."
            )
            attention_points = [
                "Qualquer falha ou bypass no escopo de traits de tenant pode expor dados de empresas distintas.",
                "Garantir que novos modelos incluam as traits de governança obrigatórias."
            ]
            sample_questions = [
                "Como funciona o isolamento multi-tenant através das traits?",
                "Existe algum modelo que não está utilizando a trait de tenant?"
            ]
        elif is_file:
            role = f"Arquivo de código ({Path(clean_id).suffix}) que implementa rotinas e componentes no domínio '{Path(clean_id).parent.name}'."
            sym_desc = f" ({len(symbols)} símbolos identificados)" if symbols else ""
            elys_know = (
                f"A ELYS analisou este arquivo{sym_desc}. "
                f"Possui {len(upstream_consumers)} módulos chamadores e interage com {len(downstream_targets)} dependências externas."
            )
            attention_points = [
                "Verificar contratos e formatos de dados com os componentes que dependem deste arquivo.",
                "Garantir tratamento de exceções e atomicidade em operações de mutação de estado."
            ]
            sample_questions = [
                f"Qual o impacto de alterar {name} no restante do sistema?",
                f"Como {name} se conecta com a arquitetura do projeto?"
            ]
        else:
            role = f"Componente estrutural do projeto agrupando {total_files} arquivos de código no caminho '{clean_id}'."
            elys_know = (
                f"A ELYS mapeou a estrutura e conexões deste componente. "
                f"Conecta-se com {len(downstream_targets)} dependências e é consumido por {len(upstream_consumers)} módulos externos."
            )
            attention_points = [
                "Verificar a coesão das responsabilidades agrupadas neste diretório.",
                "Avaliar o acoplamento com componentes vizinhos na topologia."
            ]
            sample_questions = [
                f"Quais são as principais responsabilidades de {name}?",
                f"Quais outros componentes dependem de {name}?"
            ]

        # Atividade Recente
        recent_activity = None
        if git_commits_count > 0:
            recent_activity = f"Conhecimento atualizado após a última alteração relevante ({git_commits_count} commits, {git_churn_lines} linhas de churn)."

        return {
            "id": node_id,
            "clean_id": clean_id,
            "name": name,
            "category": category,
            "role": role,
            "elys_knowledge": elys_know,
            "attention_points": attention_points,
            "recent_activity": recent_activity,
            "sample_questions": sample_questions,
            "stats": {
                "total_files": total_files,
                "routes_count": routes_count,
                "classes_count": classes_count,
                "functions_count": functions_count,
                "upstream_count": len(upstream_consumers),
                "downstream_count": len(downstream_targets)
            }
        }

    def get_global_context_intelligence(
        self,
        project_id: str,
        project_path: Path
    ) -> Dict[str, Any]:
        """
        Gera a inteligência contextual global do projeto quando nenhum nó específico está selecionado.
        Retorna visão holística do software, propósito, domínios, pontos de atenção e perguntas sugeridas.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        p_obj = Path(project_path) if project_path else Path(proj_id)
        stats = sqlite_index_service.get_summary_stats(proj_id)
        git_sum = sqlite_index_service.get_git_summary(proj_id)
        cog_ctx = sqlite_index_service.get_full_cognitive_context(proj_id, project_path=p_obj)

        overview_text = cog_ctx["layers"].get("overview", "")
        capabilities = cog_ctx.get("capabilities", [])
        core_services = cog_ctx.get("core_services", [])

        # Propósito do sistema
        purpose = ""
        if overview_text:
            in_frontmatter = False
            for line in overview_text.splitlines():
                s = line.strip()
                if s == "---":
                    in_frontmatter = not in_frontmatter
                    continue
                if in_frontmatter:
                    continue
                cleaned = s.lstrip("-*# ").strip()
                if cleaned.startswith("[Documentado]") or cleaned.startswith("[Inferência IA]") or (len(cleaned) > 40 and not s.startswith("#")):
                    purpose = cleaned.replace("[Documentado] ", "").replace("[Inferência IA] ", "")
                    break

        if not purpose:
            purpose = (
                f"Plataforma de software composta por {stats.get('total_files', 0)} arquivos indexados, "
                f"{stats.get('total_classes', 0)} classes, {stats.get('total_functions', 0)} funções, "
                f"{stats.get('total_routes', 0)} rotas e {stats.get('total_tables', 0)} tabelas de banco de dados."
            )

        # Conhecimento da ELYS sobre os domínios
        core_srv_names = ", ".join([s["name"] for s in core_services[:5]]) if core_services else "serviços de domínio"
        elys_know = (
            f"A ELYS estruturou a compreensão do software em domínios arquiteturais interconectados: "
            f"Camada de Entrada & Rotas ({stats.get('total_routes', 0)} rotas), "
            f"Controladores e Serviços ({stats.get('total_classes', 0)} classes, incluindo {core_srv_names}), "
            f"e Camada de Persistência ({stats.get('total_tables', 0)} tabelas e {stats.get('total_components', 0)} componentes de interface)."
        )

        # Extração dinâmica dos pontos de atenção a partir do overview da ELYS
        attention_points = []
        if overview_text and ("Riscos" in overview_text or "Pontos de Atenção" in overview_text):
            lines = overview_text.splitlines()
            capture = False
            for line in lines:
                s = line.strip()
                if "Riscos" in s or "Pontos de Atenção" in s:
                    capture = True
                    continue
                if capture:
                    if s.startswith("#") and not s.startswith("###"):
                        break
                    cleaned = s.lstrip("-*# ").strip()
                    cleaned = cleaned.replace("[Inferência IA] ", "").replace("[Fato observável] ", "").replace("[Documentado] ", "")
                    if len(cleaned) > 15:
                        attention_points.append(cleaned)
                    if len(attention_points) >= 3:
                        break

        if not attention_points:
            attention_points = [
                "Monitorar acoplamento entre controladores e serviços para preservar a modularidade.",
                "Garantir cobertura de testes em fluxos críticos de persistência e integração externa.",
                "Manter consistência e isolamento transacional nas operações de escrita no banco de dados."
            ]

        recent_activity = None
        if git_sum and git_sum.get("total_commits", 0) > 0:
            recent_activity = (
                f"Conhecimento atualizado com base no histórico Git ({git_sum['total_commits']} commits mapeados, "
                f"{git_sum.get('active_authors_count', 1)} colaboradores ativos)."
            )

        sample_questions = [
            "O que tem de mais diferencial na arquitetura deste projeto?",
            "Como a lógica de negócio e integrações externas estão estruturadas?",
            "Quais são os maiores riscos de regressão ou acoplamento identificados?"
        ]

        return {
            "id": None,
            "name": p_obj.name or proj_id,
            "category": "Projeto de Software",
            "role": purpose,
            "elys_knowledge": elys_know,
            "attention_points": attention_points,
            "recent_activity": recent_activity,
            "sample_questions": sample_questions,
            "stats": {
                "total_files": stats.get("total_files", 0),
                "total_classes": stats.get("total_classes", 0),
                "total_functions": stats.get("total_functions", 0),
                "total_routes": stats.get("total_routes", 0),
                "total_tables": stats.get("total_tables", 0)
            }
        }

    @classmethod
    def _extract_concise_topic(cls, question: str, target_name: Optional[str] = None) -> str:
        """Extrai um título conciso de 2 a 5 palavras para nomear a aba da conversa com a ELYS."""
        q = question.strip().lower()
        clean_target = (target_name or "").split("/")[-1].split("#")[-1]
        if cls.is_errors_query(q):
            return f"Riscos" + (f" • {clean_target}" if clean_target else "")
        if cls.is_doubts_query(q):
            return f"Dúvidas" + (f" • {clean_target}" if clean_target else "")
        if "como funciona" in q or "funcionamento" in q or "explica" in q or "explique" in q:
            return f"Funcionamento" + (f" • {clean_target}" if clean_target else "")
        if "método" in q or "metodo" in q or "função" in q or "funcao" in q:
            return f"Métodos" + (f" • {clean_target}" if clean_target else "")
        if "dependência" in q or "dependencia" in q or "import" in q:
            return f"Dependências" + (f" • {clean_target}" if clean_target else "")
        if "fluxo" in q or "pipeline" in q or "data flow" in q:
            return f"Fluxo de Dados" + (f" • {clean_target}" if clean_target else "")
        if "arquitetura" in q:
            return f"Arquitetura" + (f" • {clean_target}" if clean_target else "")
        if "rota" in q or "endpoint" in q or "api" in q:
            return f"Contrato de Rotas" + (f" • {clean_target}" if clean_target else "")

        # Pega as primeiras palavras significativas da pergunta
        clean_words = [
            w for w in question.replace("?", "").replace("!", "").replace(",", "").split()
            if w.lower() not in {"o", "a", "os", "as", "um", "uma", "de", "do", "da", "em", "no", "na", "para", "por", "com", "que", "qual", "quais", "como", "me", "diga", "explique", "sobre"}
        ]
        if clean_words:
            short = " ".join(clean_words[:4]).capitalize()
            return short[:32]
        return (clean_target or "Conversa ELYS")[:28]

    @staticmethod
    def _classify_artifact_layer(relative_path: str) -> str:
        """
        Classifica de forma agnóstica de linguagem/framework se um arquivo pertence
        a código de execução (runtime), artefato de migração/schema (deploy-only) ou testes.
        """
        norm = f"/{(relative_path or '').replace(chr(92), '/').lower().lstrip('/')}"
        migration_markers = (
            "/migrations/",
            "/migrate/",
            "/alembic/",
            "/prisma/migrations/",
            "/db/migrate/",
            "/seeders/",
            "/seeds/",
            "/factories/",
        )
        if any(m in norm for m in migration_markers):
            return "migration_schema"

        test_markers = (
            "/tests/",
            "/test/",
            "/__tests__/",
            "/spec/",
            ".test.",
            ".spec.",
        )
        if any(m in norm for m in test_markers):
            return "test_suite"

        return "runtime"

    @staticmethod
    def _is_migration_schema_symbol(target_name: str) -> bool:
        lower = (target_name or "").strip().lower()
        return lower in {
            "schema",
            "blueprint",
            "migration",
            "illuminate\\support\\facades\\schema",
            "illuminate\\database\\schema\\blueprint",
            "illuminate\\database\\migrations\\migration",
            "alembic",
            "alembic.op",
        } or lower.endswith("\\schema") or lower.endswith("\\blueprint") or lower.endswith("\\migration")

    def _build_global_git_telemetry_block(self, proj_id: str) -> str:
        """
        Monta um resumo compacto e factual do histórico Git real (Top Hotspots,
        Top Co-commits e commits recentes) para ancorar respostas globais da ELYS.
        """
        try:
            hotspots = sqlite_index_service.get_all_hotspots(proj_id, limit=10)
        except Exception:
            hotspots = []

        try:
            couplings = sqlite_index_service.get_temporal_coupling(proj_id, limit=8)
        except Exception:
            couplings = []

        try:
            commits = sqlite_index_service.get_project_commits(proj_id, limit=10)
        except Exception:
            commits = []

        if not hotspots and not couplings and not commits:
            return "Sem telemetria Git indexada para este repositório."

        sections: List[str] = []

        if hotspots:
            hs_lines = []
            for h in hotspots:
                rel = h.get("relative_path", "")
                layer = self._classify_artifact_layer(rel)
                layer_tag = " [MIGRATION/SCHEMA]" if layer == "migration_schema" else (" [TESTE]" if layer == "test_suite" else "")
                commits_cnt = h.get("commit_count", 0)
                added = h.get("lines_added", 0)
                deleted = h.get("lines_deleted", 0)
                fix_ratio = h.get("fix_ratio")
                trend = h.get("trend") or ""
                fix_str = f", {fix_ratio * 100:.0f}% fixes" if isinstance(fix_ratio, (int, float)) else ""
                trend_str = f", tendência: {trend}" if trend else ""
                hs_lines.append(
                    f"- `{rel}`{layer_tag}: {commits_cnt} commits (+{added}/-{deleted} linhas{fix_str}{trend_str})"
                )
            sections.append("TOP HOTSPOTS REAIS (MAIOR ESFORÇO DE MANUTENÇÃO NO GIT):\n" + "\n".join(hs_lines))

        if couplings:
            cp_lines = []
            for c in couplings:
                fa = c.get("file_a", "")
                fb = c.get("file_b", "")
                cnt = c.get("co_commit_count", 0)
                strength = c.get("strength")
                st_str = f" ({strength * 100:.0f}% acoplamento)" if isinstance(strength, (int, float)) else ""
                struct_str = "acoplamento estrutural + temporal" if c.get("has_structural_edge") else "acoplamento temporal oculto (sem import direto)"
                cp_lines.append(f"- `{fa}` ↔ `{fb}`: {cnt} co-commits{st_str} [{struct_str}]")
            sections.append("TOP CO-COMMITS (ARQUIVOS QUE MUDAM JUNTOS NO GIT):\n" + "\n".join(cp_lines))

        if commits:
            cm_lines = []
            for cm in commits[:10]:
                dt = (cm.get("committed_at") or "")[:10]
                author = cm.get("author_name") or "Autor"
                msg = (cm.get("message") or "").splitlines()[0][:95]
                files_cnt = cm.get("files_changed_count", 0)
                fix_tag = "[FIX] " if cm.get("is_fix") else ""
                cm_lines.append(f"- ({dt}) {fix_tag}\"{msg}\" — {author} ({files_cnt} arquivos)")
            sections.append("COMMITS MAIS RECENTES:\n" + "\n".join(cm_lines))

        return "\n\n".join(sections)

    async def get_elys_contextual_intelligence(
        self,
        project_id: str,
        project_path: Path,
        node_id: Optional[str] = None,
        question: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        Retorna a síntese contextual da ELYS para o card Ctrl+K:
        - Cenário A (node_id=None): Visão Global do Projeto (propósito, domínios, fluxos, acoplamentos e riscos).
        - Cenário B (node_id!=None): Conhecimento específico do elemento selecionado + Análise Preventiva de Problemas.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        history = history or []

        # ---------------------------------------------------------------------
        # CENÁRIO A: NENHUM GRAFO SELECIONADO -> CONTEXTO GLOBAL DO PROJETO
        # ---------------------------------------------------------------------
        if not node_id:
            stats = sqlite_index_service.get_summary_stats(proj_id)
            git_sum = sqlite_index_service.get_git_summary(proj_id)
            cog_ctx = sqlite_index_service.get_full_cognitive_context(proj_id, project_path=project_path)
            risk_field = risk_engine_service.compute_risk_field(proj_id, project_path, "all")
            rf_summary = risk_field.get("summary", {})

            overview_text = cog_ctx["layers"].get("overview", "")
            domains_text = cog_ctx["layers"].get("domains", "")
            architecture_text = cog_ctx["layers"].get("architecture", "")
            components_text = cog_ctx["layers"].get("components", "")
            regions_know = cog_ctx.get("regions_knowledge", [])
            capabilities = cog_ctx.get("capabilities", [])
            core_services = cog_ctx.get("core_services", [])
            external_integrations = cog_ctx.get("external_integrations", [])
            multi_tenant = cog_ctx.get("multi_tenant", {})

            # Síntese rica e informativa do propósito (filtrando HTML cru, badges e imagens)
            purpose_summary = ""
            if overview_text:
                in_frontmatter = False
                for line in overview_text.splitlines():
                    stripped = line.strip()
                    if stripped.startswith("---"):
                        in_frontmatter = not in_frontmatter
                        continue
                    if in_frontmatter:
                        continue
                    cleaned = stripped.lstrip("-*# ").strip()
                    if not cleaned or cleaned.startswith("generated_at") or cleaned.startswith("project:"):
                        continue
                    candidate = ""
                    if cleaned.startswith("[Documentado]") or cleaned.startswith("[Inferência IA]"):
                        candidate = cleaned.replace("[Documentado] ", "").replace("[Inferência IA] ", "").strip()
                    elif len(cleaned) > 30 and not stripped.startswith("#"):
                        candidate = cleaned
                    if candidate:
                        cl = candidate.lower()
                        if (
                            candidate.startswith(("<", "![", "[!"))
                            or any(tag in cl for tag in ("<img", "<a ", "</p>", "</div>", "shields.io", "laravel is a web application framework"))
                        ):
                            continue
                        purpose_summary = candidate
                        break

            proj_title = project_path.name.replace("_", " ").title() if hasattr(project_path, "name") else str(proj_id).replace("_", " ").title()
            if not purpose_summary or "generated_at" in purpose_summary:
                caps_phrase = f" com capacidades de {', '.join(capabilities[:3])}" if capabilities else ""
                purpose_summary = (
                    f"Projeto {proj_title}{caps_phrase}, reunindo {stats.get('total_files', 0)} arquivos mapeados, "
                    f"{stats.get('total_classes', 0)} classes e {stats.get('total_routes', 0)} rotas integradas."
                )

            # Extração dos fatos comprovados reais das regiões topológicas
            how_it_works: List[str] = []
            for rk in regions_know:
                r_name = rk.get("region_name") or rk.get("region_id", "")
                facts = rk.get("facts") or []
                inferences = rk.get("inferences") or []
                if facts:
                    for f in facts[:2]:
                        clean_f = f.replace("[Fato observável] ", "").strip()
                        if clean_f and clean_f not in how_it_works:
                            how_it_works.append(f"{r_name}: {clean_f}")
                elif inferences:
                    clean_inf = inferences[0].replace("[Inferência IA] ", "").strip()
                    if clean_inf:
                        how_it_works.append(f"{r_name}: {clean_inf}")
                elif rk.get("summary") and not rk["summary"].startswith("Região '"):
                    how_it_works.append(f"{r_name}: {rk['summary']}")

            if not how_it_works:
                core_srv_names = ", ".join([s["name"] for s in core_services[:6]]) if core_services else "serviços de domínio"
                how_it_works = [
                    f"Camada de Entrada & Rotas ({stats.get('total_routes', 0)} endpoints mapeados) direciona requisições para Controllers e Services.",
                    f"Núcleo de Domínio & Regras ({stats.get('total_classes', 0)} classes, incluindo {core_srv_names}) processa a lógica de negócio.",
                    f"Camada de Persistência & UI ({stats.get('total_tables', 0)} tabelas e {stats.get('total_components', 0)} componentes/views) sustenta estado e apresentação."
                ]

            # Fluxos arquiteturais relevantes
            key_flows: List[str] = []
            with sqlite_index_service.get_connection() as conn:
                top_rels = conn.execute("""
                    SELECT f1.relative_path as src, r.relation_type, f2.relative_path as tgt
                    FROM relations r
                    JOIN files f1 ON r.source_file_id = f1.id
                    JOIN files f2 ON r.target_file_id = f2.id
                    WHERE f1.project_id = ? AND r.relation_type IN ('handles', 'renders', 'relates_to', 'import')
                    LIMIT 8;
                """, (proj_id,)).fetchall()
                for tr in top_rels[:5]:
                    key_flows.append(f"{Path(tr['src']).name} ➔ ({tr['relation_type']}) ➔ {Path(tr['tgt']).name}")

            # Riscos arquiteturais globais priorizados
            preventive_issues: List[Dict[str, Any]] = []
            nodes_risk = risk_field.get("nodes", {})
            sorted_hot_nodes = sorted(
                nodes_risk.items(),
                key=lambda kv: kv[1].get("total_risk", 0),
                reverse=True
            )
            for h_id, h_data in sorted_hot_nodes[:3]:
                if h_data.get("total_risk", 0) < 35:
                    continue
                reasons = h_data.get("risk_reasons") or ["Alta concentração de dependências e alterações frequentes."]
                unk_count = h_data.get("unknown_count", 0)
                preventive_issues.append({
                    "title": f"Ponto Crítico de Arquitetura: {h_id.replace('comp:', '').replace('file:', '')}",
                    "what_can_go_wrong": reasons[0],
                    "why_it_is_a_risk": (
                        f"Concentra gravidade arquitetural {h_data.get('total_risk', 0):.0f}/100 "
                        f"(Acoplamento AST: {h_data.get('ast_risk', 0):.0f}, Git: {h_data.get('git_risk', 0):.0f})"
                        + (f" e possui {unk_count} lacunas não documentadas." if unk_count > 0 else ".")
                    ),
                    "affected_part": h_id,
                    "affected_node_id": h_id,
                    "evidence": "; ".join(reasons[:2]),
                    "epistemic_type": "proven" if h_data.get("ast_risk", 0) >= 50 or h_data.get("git_risk", 0) >= 50 else "hypothesis",
                    "confidence": "Alta" if h_data.get("total_risk", 0) >= 65 else "Média",
                    "suggestion": f"Selecionar '{h_id}' no grafo 3D e inspecionar seus consumidores diretos antes de refatorar."
                })

            recent_git_impact = None
            if git_sum and git_sum.get("last_commit"):
                lc = git_sum["last_commit"]
                recent_git_impact = (
                    f"Último commit por {lc.get('author_name', 'Autor')} em {(lc.get('committed_at') or '')[:10]}: "
                    f"\"{lc.get('message', '')}\" ({git_sum.get('total_commits', 0)} commits analisados)."
                )

            answer = None
            suggested_topic = None
            if question and question.strip():
                if self.is_doubts_query(question):
                    answer = await self._generate_global_doubts_interrogation(
                        project_id=proj_id,
                        project_path=project_path,
                        proj_title=proj_title,
                        overview_text=overview_text,
                        domains_text=domains_text,
                        architecture_text=architecture_text,
                        capabilities=capabilities,
                        core_services=core_services,
                        external_integrations=external_integrations,
                        how_it_works=how_it_works,
                        preventive_issues=preventive_issues
                    )
                    suggested_topic = f"Dúvidas • {proj_title}"
                elif self.is_errors_query(question):
                    answer = await self._generate_global_errors_interrogation(
                        project_id=proj_id,
                        project_path=project_path,
                        proj_title=proj_title,
                        preventive_issues=preventive_issues,
                        core_services=core_services,
                        external_integrations=external_integrations,
                        how_it_works=how_it_works
                    )
                    suggested_topic = f"Riscos • {proj_title}"
                else:
                    # Busca semântica e factual determinística no SQLite a partir dos termos da pergunta
                    matched_symbols = sqlite_index_service.search_relevant_symbols(proj_id, question, limit=25)
                    symbols_evidence_lines = []
                    for s in matched_symbols:
                        rel_p = s.get("relative_path", "")
                        layer = self._classify_artifact_layer(rel_p)
                        layer_tag = (
                            " [MIGRATION/SCHEMA - DEPLOY ONLY, NÃO É RUNTIME]"
                            if layer == "migration_schema"
                            else (" [TESTE]" if layer == "test_suite" else "")
                        )
                        line_suffix = f" (L{s['line_start']}-L{s['line_end']})" if s.get("line_start") else ""
                        symbols_evidence_lines.append(
                            f"- [{s['symbol_type'].upper()}] `{s['name']}` em `{rel_p}`{line_suffix}{layer_tag}"
                        )

                    # Core services mais representativos
                    core_services_lines = [
                        f"- `{s['name']}` (`{s['relative_path']}`)"
                        for s in core_services[:20]
                    ]

                    # Integrações externas mapeadas (com distinção clara de utilitários de migração/schema)
                    external_integrations_lines = []
                    for e in external_integrations[:12]:
                        t_name = e["target_name"]
                        mig_note = (
                            " [ferramenta de migração/schema de deploy, NÃO é overhead de runtime]"
                            if self._is_migration_schema_symbol(t_name)
                            else ""
                        )
                        external_integrations_lines.append(
                            f"- `{t_name}` ({e['refs_count']} referências no código){mig_note}"
                        )

                    # Telemetria Git real (Hotspots, Co-commits e Commits Recentes)
                    git_telemetry_block = self._build_global_git_telemetry_block(proj_id)

                    q_prompt = f"""Você é ELYS, a mente analítica e inteligência arquitetural do DNA Graph.
O desenvolvedor abriu o card de interação (Shift + K) na VISÃO GLOBAL do projeto '{project_path.name}'.

MEMÓRIA COGNITIVA CONSOLIDADA DO PROJETO (.dna-graph/):
--- VISÃO GERAL (overview.md) ---
{overview_text[:1400] if overview_text else purpose_summary}

--- DOMÍNIOS DE NEGÓCIO E ENTIDADES (domains.md) ---
{domains_text[:1200] if domains_text else 'Sem domínios consolidados'}

--- ARQUITETURA E INTEGRAÇÕES (architecture.md) ---
{architecture_text[:1000] if architecture_text else 'Sem arquitetura consolidada'}

CAPACIDADES FUNCIONAIS DETECTADAS NO PROJETO:
{', '.join(capabilities) if capabilities else 'Nenhuma capacidade especializada detectada'}

CORE SERVICES E CLASSES DE NEGÓCIO CENTRAIS:
{chr(10).join(core_services_lines) if core_services_lines else 'Nenhum service especializado catalogado.'}

INTEGRAÇÕES EXTERNAS E ECOSSISTEMA:
{chr(10).join(external_integrations_lines) if external_integrations_lines else 'Nenhuma biblioteca externa de catálogo detectada.'}

EVIDÊNCIAS DE CÓDIGO FONTE DIRETAMENTE RELEVANTES À PERGUNTA:
{chr(10).join(symbols_evidence_lines) if symbols_evidence_lines else 'Nenhum símbolo específico encontrado por correspondência direta de texto.'}

FATOS E MECÂNICAS OBSERVADAS NO CÓDIGO:
{chr(10).join(['- ' + h for h in how_it_works[:10]])}

ATIVIDADE GIT RECENTE:
{recent_git_impact or 'Sem histórico recente'}

--- TELEMETRIA GIT REAL (COMMITS, HOTSPOTS E CO-COMMITS) ---
{git_telemetry_block}

PERGUNTA DO DESENVOLVEDOR:
"{question}"

DIRETRIZES DE RESPOSTA (RIGOROSAS E TÉCNICAS):
1. Demonstre domínio profundo, citando as classes, serviços, provedores e arquivos reais listados acima.
2. NUNCA negue que o projeto possui uma tecnologia (ex: IA, visão computacional, LLMs, mensageria, pagamentos, etc.) se os Core Services, Símbolos Relevantes ou Capacidades indicam que ela existe no repositório. Explique exatamente como ela é implementada no código.
3. Se perguntado sobre "o que tem de mais uau / especial / diferencial", destaque as tecnologias e capacidades especializadas mapeadas (ex: LLMs, detecção por visão computacional, agentes de mensageria, voice input, multi-tenancy avançado), a orquestração de serviços e a complexidade técnica resolvida.
4. Se perguntado sobre o funcionamento de uma área (ex: IA, autenticação, billing, inspeção), explique o pipeline arquitetural correlacionando Controllers ➔ Services ➔ Provedores/Entidades.
5. SEPARAÇÃO RUNTIME vs. MIGRATIONS/SUPORTE (REGRA CRÍTICA): NUNCA trate arquivos de `migrations/`, `alembic/`, `seeds/`, `tests/` ou referências a `Schema`/`Blueprint`/`Migration` como execução em tempo real ou overhead de runtime em produção. Migrações executam apenas em deploy.
6. TELEMETRIA GIT FACTUAL: Quando perguntado sobre esforço da equipe, commits, hotspots, gargalos de manutenção ou evolução histórica, ANCORE a resposta nos dados reais da seção TELEMETRIA GIT REAL — citando arquivos exatos, número de commits, linhas alteradas, percentual de fixes e pares de co-commits.
7. Responda em tom técnico, transparente, sem prolixidade e direto ao ponto (máximo 3 a 4 parágrafos objetivos ou tópicos bem formatados em Markdown)."""

                    try:
                        answer = await LLMService.generate_text(
                            q_prompt,
                            "Você é ELYS, a inteligência arquitetural do DNA Graph. Seja cirúrgica, técnica, fundamentada em fatos reais do código e livre de preconceitos."
                        )
                    except Exception as e:
                        logger.warning(f"ELYS global LLM fallback: {e}")

                    if not answer:
                        # Fallback determinístico inteligente e embasado em símbolos reais
                        matched_summary = ""
                        if matched_symbols:
                            matched_summary = f"\n\n**Evidências diretas encontradas no código:**\n" + "\n".join(symbols_evidence_lines[:5])
                        core_summary = f"\n\n**Serviços centrais identificados:** " + ", ".join([s['name'] for s in core_services[:6]]) if core_services else ""
                        answer = (
                            f"**Síntese ELYS sobre '{project_path.name}':** {purpose_summary}\n\n"
                            f"**Capacidades e domínios:** {', '.join(capabilities) if capabilities else 'Operações de negócio e persistência'}. "
                            f"{how_it_works[0] if how_it_works else ''}"
                            f"{core_summary}{matched_summary}"
                        )
                    suggested_topic = self._extract_concise_topic(question, target_name=proj_title)

            return {
                "mode": "global",
                "target_id": None,
                "target_name": project_path.name,
                "project_name": proj_title,
                "target_type": "project",
                "purpose_summary": purpose_summary,
                "how_it_works": how_it_works[:6],
                "upstream_dependents": [],
                "downstream_dependencies": [],
                "key_flows": key_flows,
                "recent_git_impact": recent_git_impact,
                "preventive_issues": preventive_issues,
                "answer": answer,
                "suggested_topic": suggested_topic,
                "highlight_nodes": [p["affected_node_id"] for p in preventive_issues if p.get("affected_node_id")]
            }

        # ---------------------------------------------------------------------
        # CENÁRIO B: UM GRAFO SELECIONADO -> CONHECIMENTO DO PONTO + PREVISÃO DE FALHAS
        # ---------------------------------------------------------------------
        ast_info = self._gather_node_ast(proj_id, node_id)
        git_info = self._gather_node_git(proj_id, node_id)
        cog_info = self._gather_node_cognitive_memory(proj_id, project_path, node_id)
        # Otimização: risco pontual imediato a partir do Git & SQLite (sem recalcular matriz global)
        node_risk = {
            "total_risk": (git_info.get("recency_score", 0.0) or 0.0) * 100,
            "risk_level": git_info.get("risk_level", "low")
        }

        clean_name = node_id.replace("file:", "").replace("comp:", "").replace("symbol:", "").replace("commit:", "")
        short_title = clean_name.split("/")[-1] or clean_name

        # Monta dependentes (quem depende deste elemento - upstream) e dependências (de quem ele depende - downstream)
        upstream_dependents: List[Dict[str, Any]] = []
        downstream_dependencies: List[Dict[str, Any]] = []
        key_flows: List[str] = []

        with sqlite_index_service.get_connection() as conn:
            rel_path = ast_info.get("file_path")
            if rel_path:
                f_row = conn.execute(
                    "SELECT id, language, size_bytes FROM files WHERE project_id = ? AND relative_path = ?;",
                    (proj_id, rel_path)
                ).fetchone()
                if f_row:
                    fid = f_row["id"]
                    # Quem depende deste arquivo (Upstream callers/consumers)
                    in_rows = conn.execute("""
                        SELECT DISTINCT r.relation_type, f1.relative_path as src_file
                        FROM relations r
                        JOIN files f1 ON r.source_file_id = f1.id
                        WHERE r.target_file_id = ? LIMIT 12;
                    """, (fid,)).fetchall()
                    for r in in_rows:
                        upstream_dependents.append({
                            "id": f"file:{r['src_file']}",
                            "name": Path(r["src_file"]).name,
                            "path": r["src_file"],
                            "relation": r["relation_type"]
                        })
                        key_flows.append(f"{Path(r['src_file']).name} ➔ ({r['relation_type']}) ➔ {short_title}")

                    # De quem este arquivo depende (Downstream callees/imports/tables)
                    out_rows = conn.execute("""
                        SELECT DISTINCT r.relation_type, r.target_name, f2.relative_path as tgt_file
                        FROM relations r
                        LEFT JOIN files f2 ON r.target_file_id = f2.id
                        WHERE r.source_file_id = ? LIMIT 12;
                    """, (fid,)).fetchall()
                    for r in out_rows:
                        if r["tgt_file"]:
                            downstream_dependencies.append({
                                "id": f"file:{r['tgt_file']}",
                                "name": Path(r["tgt_file"]).name,
                                "path": r["tgt_file"],
                                "relation": r["relation_type"]
                            })
                            key_flows.append(f"{short_title} ➔ ({r['relation_type']}) ➔ {Path(r['tgt_file']).name}")
                        elif r["target_name"]:
                            downstream_dependencies.append({
                                "id": r["target_name"],
                                "name": r["target_name"],
                                "path": r["target_name"],
                                "relation": r["relation_type"]
                            })
            elif node_id.startswith("comp:"):
                prefix = node_id[5:]
                # Relações que entram e saem deste componente estrutural
                in_comp = conn.execute("""
                    SELECT DISTINCT r.relation_type, f1.relative_path as src_file, f2.relative_path as tgt_file
                    FROM relations r
                    JOIN files f1 ON r.source_file_id = f1.id
                    JOIN files f2 ON r.target_file_id = f2.id
                    WHERE f2.project_id = ?
                      AND (f2.relative_path = ? OR f2.relative_path LIKE ?)
                      AND NOT (f1.relative_path = ? OR f1.relative_path LIKE ?)
                    LIMIT 10;
                """, (proj_id, prefix, f"{prefix}/%", prefix, f"{prefix}/%")).fetchall()
                for r in in_comp:
                    upstream_dependents.append({
                        "id": f"file:{r['src_file']}",
                        "name": Path(r["src_file"]).name,
                        "path": r["src_file"],
                        "relation": f"{r['relation_type']} ➔ {Path(r['tgt_file']).name}"
                    })

                out_comp = conn.execute("""
                    SELECT DISTINCT r.relation_type, f1.relative_path as src_file, f2.relative_path as tgt_file
                    FROM relations r
                    JOIN files f1 ON r.source_file_id = f1.id
                    JOIN files f2 ON r.target_file_id = f2.id
                    WHERE f1.project_id = ?
                      AND (f1.relative_path = ? OR f1.relative_path LIKE ?)
                      AND NOT (f2.relative_path = ? OR f2.relative_path LIKE ?)
                    LIMIT 10;
                """, (proj_id, prefix, f"{prefix}/%", prefix, f"{prefix}/%")).fetchall()
                for r in out_comp:
                    downstream_dependencies.append({
                        "id": f"file:{r['tgt_file']}",
                        "name": Path(r["tgt_file"]).name,
                        "path": r["tgt_file"],
                        "relation": f"{Path(r['src_file']).name} ➔ {r['relation_type']}"
                    })

        # Resumo de responsabilidade e funcionamento interno
        facts = cog_info.get("facts", [])
        inferences = cog_info.get("inferences", [])
        symbols = ast_info.get("symbols", [])

        if facts:
            purpose_summary = facts[0]
        elif ast_info.get("type") == "component":
            purpose_summary = (
                f"Módulo/região arquitetural '{clean_name}' agrupando {len(symbols)} arquivos, "
                f"acionado por {len(upstream_dependents)} dependentes externos e consumindo {len(downstream_dependencies)} dependências."
            )
        else:
            purpose_summary = (
                f"Elemento '{short_title}' ({clean_name}) atua na arquitetura expondo "
                f"{len(symbols)} símbolos internos, servindo {len(upstream_dependents)} consumidores diretos "
                f"e dependendo de {len(downstream_dependencies)} módulos/tabelas."
            )

        how_it_works: List[str] = []
        if symbols:
            how_it_works.append(f"Estrutura interna: {', '.join(symbols[:6])}.")
        if facts[1:3]:
            for f_txt in facts[1:3]:
                how_it_works.append(f"[Fato comprovado] {f_txt}")
        if inferences[:2]:
            for inf_txt in inferences[:2]:
                how_it_works.append(f"[Inferência ELYS] {inf_txt}")
        if not how_it_works:
            how_it_works.append(
                f"Recebe {len(upstream_dependents)} chamadas/referências de entrada e propaga {len(downstream_dependencies)} chamadas de saída."
            )

        recent_git_impact = None
        if git_info.get("commits_count", 0) > 0:
            recent_git_impact = (
                f"Modificado em {git_info['commits_count']} commits ({git_info['total_churn']} linhas de churn, "
                f"nível de calor '{git_info['risk_level']}')."
            )

        # Análise Preventiva de Problemas (Erros Silenciosos, Contratos & Efeitos Colaterais)
        preventive_issues = self._analyze_preventive_issues_for_node(
            project_id=proj_id,
            project_path=project_path,
            node_id=node_id,
            ast_info=ast_info,
            git_info=git_info,
            cog_info=cog_info,
            node_risk=node_risk,
            upstream_dependents=upstream_dependents,
            downstream_dependencies=downstream_dependencies
        )

        # Se o usuário enviou uma pergunta no card Ctrl+K sobre este elemento
        answer = None
        if question and question.strip():
            chat_res = await self.chat_with_node(
                project_id=proj_id,
                project_path=project_path,
                node_id=node_id,
                message=question,
                lens="all",
                history=history
            )
            answer = chat_res.get("reply")

        highlight_nodes = [u["id"] for u in upstream_dependents[:4]] + [d["id"] for d in downstream_dependencies[:4] if d["id"].startswith("file:")]
        if question and question.strip():
            if self.is_doubts_query(question):
                suggested_topic = f"Dúvidas • {short_title}"
            elif self.is_errors_query(question):
                suggested_topic = f"Riscos • {short_title}"
            else:
                suggested_topic = self._extract_concise_topic(question, target_name=short_title)
        else:
            suggested_topic = None

        return {
            "mode": "node",
            "target_id": node_id,
            "target_name": short_title,
            "target_type": ast_info.get("type", "element"),
            "purpose_summary": purpose_summary,
            "how_it_works": how_it_works[:4],
            "upstream_dependents": upstream_dependents[:8],
            "downstream_dependencies": downstream_dependencies[:8],
            "key_flows": key_flows[:5],
            "recent_git_impact": recent_git_impact,
            "preventive_issues": preventive_issues,
            "answer": answer,
            "suggested_topic": suggested_topic,
            "highlight_nodes": highlight_nodes
        }

    def _analyze_preventive_issues_for_node(
        self,
        project_id: str,
        project_path: Path,
        node_id: str,
        ast_info: Dict[str, Any],
        git_info: Dict[str, Any],
        cog_info: Dict[str, Any],
        node_risk: Dict[str, Any],
        upstream_dependents: List[Dict[str, Any]],
        downstream_dependencies: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """
        Investiga possíveis problemas comportamentais, quebras silenciosas de contrato e inconsistências
        lógicas que a análise sintática tradicional não aponta, mas que podem quebrar outras partes do sistema.
        """
        issues: List[Dict[str, Any]] = []
        rel_path = ast_info.get("file_path")

        # 1. Inspeção cirúrgica do código-fonte real do elemento (quando for arquivo ou símbolo)
        code_text = ""
        if rel_path and (project_path / rel_path).exists():
            try:
                code_text = (project_path / rel_path).read_text(encoding="utf-8", errors="ignore")
            except Exception:
                code_text = ""

        # Risco 1: Quebra silenciosa de contrato com consumidores diretos (Upstream Blast Radius)
        if len(upstream_dependents) > 0:
            consumer_names = ", ".join([u["name"] for u in upstream_dependents[:4]])
            first_consumer = upstream_dependents[0]
            issues.append({
                "title": f"Risco de Quebra Silenciosa em {len(upstream_dependents)} Consumidor(es)",
                "what_can_go_wrong": (
                    f"Alterações na estrutura de retorno, assinatura de métodos ou chaves de dados em '{Path(rel_path or node_id).name}' "
                    f"podem quebrar silenciosamente {consumer_names} em tempo de execução."
                ),
                "why_it_is_a_risk": (
                    "O interpretador/compilador não valida contratos dinâmicos de arrays/DTOs/views entre camadas; "
                    "uma chave renomeada ou nula gera falha apenas quando o fluxo do consumidor é executado."
                ),
                "affected_part": consumer_names,
                "affected_node_id": first_consumer.get("id"),
                "evidence": f"{len(upstream_dependents)} dependência(s) de entrada mapeadas no AST ({first_consumer.get('relation')} a partir de {first_consumer.get('path')}).",
                "epistemic_type": "proven",
                "confidence": "Alta",
                "suggestion": f"Validar os contratos esperados em {consumer_names} antes de alterar assinaturas ou payloads deste elemento."
            })

        # Risco 2: Mutações de banco ou integrações externas sem atomicidade transacional (try/catch ou DB::transaction)
        if code_text:
            code_lower = code_text.lower()
            has_db_writes = any(w in code_lower for w in ["::create(", "->save(", "->update(", "->delete(", "insert into", "db::table("])
            has_transaction = any(t in code_lower for t in ["transaction", "begintransaction", "commit("])
            has_try_catch = "try" in code_lower and "catch" in code_lower
            has_external_io = any(io in code_lower for io in ["http::", "curl", "guzzle", "mail::", "queue::", "storage::", "openai", "openrouter"])

            if has_db_writes and not has_transaction:
                issues.append({
                    "title": "Escrita de Dados sem Encapsulamento Transacional Atômico",
                    "what_can_go_wrong": (
                        "Se uma exceção ocorrer no meio do fluxo de escrita, o banco de dados pode reter registros parciais/órfãos "
                        "enquanto as etapas seguintes falham."
                    ),
                    "why_it_is_a_risk": (
                        "Corrompe a consistência lógica entre tabelas relacionadas sem disparar erro de sintaxe, "
                        "afetando listagens e relatórios em outros módulos."
                    ),
                    "affected_part": ", ".join([d["name"] for d in downstream_dependencies[:3]]) or "Camada de Persistência",
                    "affected_node_id": downstream_dependencies[0]["id"] if downstream_dependencies else node_id,
                    "evidence": f"Detectadas operações de mutação (create/save/update/delete) em '{rel_path}' sem bloco explícito de transação.",
                    "epistemic_type": "proven",
                    "confidence": "Alta",
                    "suggestion": "Envolver múltiplas operações de escrita em uma transação atômica com rollback automático em caso de falha."
                })

            if has_external_io and not has_try_catch:
                issues.append({
                    "title": "Chamada de I/O ou Serviço Externo sem Tratamento de Exceção Local",
                    "what_can_go_wrong": (
                        "Timeouts, falhas de rede ou respostas inesperadas do serviço externo interromperão abruptamente "
                        "o fluxo chamador com erro 500 não tratado."
                    ),
                    "why_it_is_a_risk": "Afeta diretamente a resiliência dos fluxos que dependem deste componente quando serviços externos oscilam.",
                    "affected_part": ", ".join([u["name"] for u in upstream_dependents[:3]]) or (Path(rel_path).name if rel_path else node_id),
                    "affected_node_id": upstream_dependents[0]["id"] if upstream_dependents else node_id,
                    "evidence": f"Identificadas chamadas de I/O externo em '{rel_path}' sem bloco try/catch local correspondente.",
                    "epistemic_type": "proven",
                    "confidence": "Alta",
                    "suggestion": "Adicionar bloco try/catch, timeout explícito e fallback seguro para proteger os fluxos consumidores."
                })

        # Risco 3: Acoplamento Temporal Oculto no Git (arquivos que mudam juntos sem vínculo direto no código)
        if rel_path:
            with sqlite_index_service.get_connection() as conn:
                co_rows = conn.execute("""
                    SELECT file_a, file_b, co_commit_count, COALESCE(strength, 0.0) as coupling_score
                    FROM git_co_commits
                    WHERE project_id = ? AND (file_a = ? OR file_b = ?)
                    ORDER BY co_commit_count DESC LIMIT 3;
                """, (project_id, rel_path, rel_path)).fetchall()

                known_neighbors = {u.get("path") for u in upstream_dependents} | {d.get("path") for d in downstream_dependencies}
                for cr in co_rows:
                    partner = cr["file_b"] if cr["file_a"] == rel_path else cr["file_a"]
                    if partner not in known_neighbors and cr["co_commit_count"] >= 2:
                        issues.append({
                            "title": f"Acoplamento Oculto de Regra com '{Path(partner).name}'",
                            "what_can_go_wrong": (
                                f"Modificar '{Path(rel_path).name}' sem atualizar '{Path(partner).name}' pode gerar "
                                "inconsistência comportamental ou de formato de dados."
                            ),
                            "why_it_is_a_risk": (
                                f"Não há importação direta entre eles no AST, mas o histórico Git mostra que foram "
                                f"modificados juntos em {cr['co_commit_count']} commits."
                            ),
                            "affected_part": partner,
                            "affected_node_id": f"file:{partner}",
                            "evidence": f"Co-alterados em {cr['co_commit_count']} commits (score de acoplamento: {cr['coupling_score']:.2f}).",
                            "epistemic_type": "hypothesis",
                            "confidence": "Alta" if cr["co_commit_count"] >= 4 else "Média",
                            "suggestion": f"Inspecionar '{partner}' (ou adicioná-lo ao Prisma de Investigação junto com este nó) para verificar o contrato compartilhado."
                        })
                        break

        # Risco 4: Lacunas de Regras de Negócio [Desconhecido] mapeadas na região
        unknowns = cog_info.get("unknown", [])
        if unknowns:
            first_unk = unknowns[0]
            issues.append({
                "title": "Premissa Arquitetural / Regra de Negócio Não Consolidada",
                "what_can_go_wrong": first_unk,
                "why_it_is_a_risk": "Alterar o comportamento deste ponto sem esclarecer essa premissa pode violar expectativas de outros domínios.",
                "affected_part": node_id,
                "affected_node_id": node_id,
                "evidence": "Lacuna identificada durante a varredura cognitiva da região.",
                "epistemic_type": "hypothesis",
                "confidence": "Média",
                "suggestion": "Verificar a implementação do método correspondente ou documentar a regra com a ELYS."
            })

        return issues[:4]

    async def investigate_prism_relations(
        self,
        project_id: str,
        project_path: Path,
        node_ids: List[str],
        question: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Analisa um conjunto arbitrário de elementos reunidos no Prisma de Investigação Temporário.
        Busca relações diretas, caminhos indiretos (intermediários), compartilhamento de dados/tabelas,
        acoplamento temporal no Git e inferências comportamentais no código-fonte.
        IMPORTANTE: 100% EFÊMERO — NUNCA grava nem altera dados no SQLite ou .dna-graph/.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        clean_ids = list(dict.fromkeys([nid.strip() for nid in (node_ids or []) if nid and nid.strip()]))

        if len(clean_ids) == 0:
            return {
                "node_count": 0,
                "synthesis": "Adicione dois ou mais grafos ao Prisma de Investigação para descobrir relações diretas, indiretas e acoplamentos ocultos entre eles.",
                "discovered_relations": [],
                "shared_entities": [],
                "potential_risks": [],
                "answer": None
            }

        # 1. Resolve cada nó do prisma para seus arquivos, símbolos e metadados (em memória)
        node_profiles: Dict[str, Dict[str, Any]] = {}
        file_to_prism_node: Dict[str, str] = {}

        with sqlite_index_service.get_connection() as conn:
            for nid in clean_ids:
                rel_path = None
                if nid.startswith("file:"):
                    rel_path = nid[5:]
                elif nid.startswith("symbol:"):
                    rel_path = nid[7:].split("#")[0]
                elif not nid.startswith("comp:") and not nid.startswith("commit:") and "/" in nid:
                    rel_path = nid

                files_list: List[str] = []
                symbols_list: List[str] = []
                targets_list: Set[str] = set()

                if rel_path:
                    files_list = [rel_path]
                    file_to_prism_node[rel_path] = nid
                    f_row = conn.execute(
                        "SELECT id FROM files WHERE project_id = ? AND relative_path = ?;",
                        (proj_id, rel_path)
                    ).fetchone()
                    if f_row:
                        s_rows = conn.execute(
                            "SELECT name, symbol_type FROM symbols WHERE file_id = ? LIMIT 25;",
                            (f_row["id"],)
                        ).fetchall()
                        symbols_list = [f"{r['symbol_type']}:{r['name']}" for r in s_rows]

                        t_rows = conn.execute(
                            "SELECT target_name, relation_type FROM relations WHERE source_file_id = ?;",
                            (f_row["id"],)
                        ).fetchall()
                        for tr in t_rows:
                            if tr["target_name"]:
                                targets_list.add(tr["target_name"])
                elif nid.startswith("comp:"):
                    prefix = nid[5:]
                    c_rows = conn.execute(
                        "SELECT id, relative_path FROM files WHERE project_id = ? AND (relative_path = ? OR relative_path LIKE ?);",
                        (proj_id, prefix, f"{prefix}/%")
                    ).fetchall()
                    for cr in c_rows:
                        files_list.append(cr["relative_path"])
                        file_to_prism_node[cr["relative_path"]] = nid
                        t_rows = conn.execute(
                            "SELECT target_name FROM relations WHERE source_file_id = ?;",
                            (cr["id"],)
                        ).fetchall()
                        for tr in t_rows:
                            if tr["target_name"]:
                                targets_list.add(tr["target_name"])

                short_label = nid.replace("file:", "").replace("comp:", "").replace("symbol:", "").split("/")[-1] or nid
                node_profiles[nid] = {
                    "id": nid,
                    "name": short_label,
                    "files": files_list,
                    "symbols": symbols_list,
                    "targets": targets_list
                }

            # 2. Constrói grafo de adjacência de arquivos do projeto em memória para achar caminhos diretos e intermediários
            all_rel_rows = conn.execute("""
                SELECT f1.relative_path as src, r.relation_type, f2.relative_path as tgt
                FROM relations r
                JOIN files f1 ON r.source_file_id = f1.id
                JOIN files f2 ON r.target_file_id = f2.id
                WHERE f1.project_id = ?;
            """, (proj_id,)).fetchall()

            adj_directed: Dict[str, List[Tuple[str, str]]] = {}
            adj_undirected: Dict[str, List[Tuple[str, str]]] = {}
            for r in all_rel_rows:
                s, t, rtype = r["src"], r["tgt"], r["relation_type"]
                if s == t:
                    continue
                adj_directed.setdefault(s, []).append((t, rtype))
                adj_undirected.setdefault(s, []).append((t, rtype))
                adj_undirected.setdefault(t, []).append((s, f"inverso:{rtype}"))

            discovered_relations: List[Dict[str, Any]] = []
            seen_pairs: Set[Tuple[str, str, str]] = set()
            shared_entities_global: Set[str] = set()

            # 3. Compara todos os pares (A, B) de nós colocados no Prisma de Investigação
            for i in range(len(clean_ids)):
                for j in range(i + 1, len(clean_ids)):
                    id_a = clean_ids[i]
                    id_b = clean_ids[j]
                    prof_a = node_profiles[id_a]
                    prof_b = node_profiles[id_b]
                    files_a = set(prof_a["files"])
                    files_b = set(prof_b["files"])

                    # 3.1. Relação Direta no AST
                    direct_found = False
                    for fa in files_a:
                        for tgt, rtype in adj_directed.get(fa, []):
                            if tgt in files_b:
                                key = (id_a, id_b, "direct_ast")
                                if key not in seen_pairs:
                                    seen_pairs.add(key)
                                    direct_found = True
                                    discovered_relations.append({
                                        "source_id": id_a,
                                        "source_name": prof_a["name"],
                                        "target_id": id_b,
                                        "target_name": prof_b["name"],
                                        "relation_kind": "direct_ast",
                                        "epistemic_type": "observed",
                                        "confidence": "Alta",
                                        "title": f"Dependência Direta ({rtype})",
                                        "explanation": f"'{Path(fa).name}' conecta-se diretamente a '{Path(tgt).name}' via relação '{rtype}'.",
                                        "evidence": f"{fa} ➔ [{rtype}] ➔ {tgt}",
                                        "intermediaries": []
                                    })
                                break
                    for fb in files_b:
                        for tgt, rtype in adj_directed.get(fb, []):
                            if tgt in files_a:
                                key = (id_b, id_a, "direct_ast")
                                if key not in seen_pairs:
                                    seen_pairs.add(key)
                                    direct_found = True
                                    discovered_relations.append({
                                        "source_id": id_b,
                                        "source_name": prof_b["name"],
                                        "target_id": id_a,
                                        "target_name": prof_a["name"],
                                        "relation_kind": "direct_ast",
                                        "epistemic_type": "observed",
                                        "confidence": "Alta",
                                        "title": f"Dependência Direta ({rtype})",
                                        "explanation": f"'{Path(fb).name}' conecta-se diretamente a '{Path(tgt).name}' via relação '{rtype}'.",
                                        "evidence": f"{fb} ➔ [{rtype}] ➔ {tgt}",
                                        "intermediaries": []
                                    })
                                break

                    # 3.2. Caminho Indireto via Componentes Intermediários (BFS até 3 saltos)
                    if not direct_found and files_a and files_b:
                        queue: List[Tuple[str, List[str]]] = [(fa, [fa]) for fa in list(files_a)[:8]]
                        visited: Set[str] = set(files_a)
                        found_path: Optional[List[str]] = None

                        while queue and not found_path:
                            curr, path = queue.pop(0)
                            if len(path) > 4:
                                continue
                            for nxt, _ in adj_undirected.get(curr, []):
                                if nxt in files_b and len(path) >= 2:
                                    found_path = path + [nxt]
                                    break
                                if nxt not in visited and len(path) < 4:
                                    visited.add(nxt)
                                    queue.append((nxt, path + [nxt]))

                        if found_path:
                            intermediaries = [Path(p).name for p in found_path[1:-1]]
                            chain_str = " ➔ ".join([Path(p).name for p in found_path])
                            discovered_relations.append({
                                "source_id": id_a,
                                "source_name": prof_a["name"],
                                "target_id": id_b,
                                "target_name": prof_b["name"],
                                "relation_kind": "indirect_path",
                                "epistemic_type": "observed",
                                "confidence": "Alta",
                                "title": f"Conexão Indireta via {', '.join(intermediaries)}",
                                "explanation": (
                                    f"Embora não haja chamada direta, '{prof_a['name']}' e '{prof_b['name']}' comunicam-se "
                                    f"através de {len(intermediaries)} elemento(s) intermediário(s): {', '.join(intermediaries)}."
                                ),
                                "evidence": f"Caminho descoberto: {chain_str}",
                                "intermediaries": intermediaries
                            })

                    # 3.3. Compartilhamento de Dados / Tabelas / Modelos / Símbolos
                    common_targets = prof_a["targets"].intersection(prof_b["targets"])
                    meaningful_shared = [
                        t for t in common_targets
                        if len(t) > 2 and t.lower() not in {"request", "response", "controller", "model", "view", "closure"}
                    ]
                    if meaningful_shared:
                        for sh in meaningful_shared[:5]:
                            shared_entities_global.add(sh)
                        sh_list_str = ", ".join(meaningful_shared[:4])
                        discovered_relations.append({
                            "source_id": id_a,
                            "source_name": prof_a["name"],
                            "target_id": id_b,
                            "target_name": prof_b["name"],
                            "relation_kind": "shared_data",
                            "epistemic_type": "observed",
                            "confidence": "Alta",
                            "title": f"Compartilhamento de Dados/Estruturas ({sh_list_str})",
                            "explanation": (
                                f"'{prof_a['name']}' e '{prof_b['name']}' operam sobre as mesmas entidades/símbolos "
                                f"({sh_list_str}), criando acoplamento de estado ou contrato de dados."
                            ),
                            "evidence": f"Referências compartilhadas no AST: {sh_list_str}",
                            "intermediaries": meaningful_shared[:4]
                        })

                    # 3.4. Acoplamento Temporal Oculto no Histórico Git
                    if files_a and files_b:
                        placeholders_a = ",".join(["?"] * len(files_a))
                        placeholders_b = ",".join(["?"] * len(files_b))
                        co_query = f"""
                            SELECT file_a, file_b, co_commit_count, COALESCE(strength, 0.0) as coupling_score
                            FROM git_co_commits
                            WHERE project_id = ?
                              AND ((file_a IN ({placeholders_a}) AND file_b IN ({placeholders_b}))
                                OR (file_a IN ({placeholders_b}) AND file_b IN ({placeholders_a})))
                            ORDER BY co_commit_count DESC LIMIT 1;
                        """
                        params = [proj_id] + list(files_a) + list(files_b) + list(files_b) + list(files_a)
                        co_row = conn.execute(co_query, params).fetchone()
                        if co_row and co_row["co_commit_count"] >= 1:
                            discovered_relations.append({
                                "source_id": id_a,
                                "source_name": prof_a["name"],
                                "target_id": id_b,
                                "target_name": prof_b["name"],
                                "relation_kind": "temporal_git",
                                "epistemic_type": "inferred",
                                "confidence": "Alta" if co_row["co_commit_count"] >= 3 else "Média",
                                "title": f"Acoplamento Evolutivo no Git ({co_row['co_commit_count']} commits conjuntos)",
                                "explanation": (
                                    f"'{Path(co_row['file_a']).name}' e '{Path(co_row['file_b']).name}' foram alterados juntos "
                                    f"em {co_row['co_commit_count']} commit(s), indicando dependência comportamental ou regra sincronizada."
                                ),
                                "evidence": f"Co-alteração registrada em {co_row['co_commit_count']} commits (score {co_row['coupling_score']:.2f}).",
                                "intermediaries": []
                            })

        # 4. Leitura cirúrgica de código + Inferência ELYS (LLM) para descobrir relações implícitas não capturadas pelo parser
        code_excerpts: List[str] = []
        for nid in clean_ids[:5]:
            prof = node_profiles[nid]
            for fp in prof["files"][:1]:
                full_p = project_path / fp
                if full_p.exists():
                    try:
                        txt = full_p.read_text(encoding="utf-8", errors="ignore")
                        code_excerpts.append(f"--- ELEMENTO {nid} ({fp}) ---\n{txt[:900]}")
                    except Exception:
                        pass

        ai_answer = None
        synthesis = (
            f"ELYS analisou {len(clean_ids)} elementos reunidos no Prisma de Investigação e identificou "
            f"{len(discovered_relations)} conexões (diretas, caminhos intermediários, estruturas compartilhadas e histórico Git)."
        )

        if len(clean_ids) >= 2:
            prism_prompt = f"""Você é ELYS, a inteligência arquitetural do DNA Graph.
O desenvolvedor criou um PRISMA DE INVESTIGAÇÃO temporário e colocou dentro dele os seguintes {len(clean_ids)} elementos para descobrir se possuem alguma relação (mesmo que oculta ou indireta):
{', '.join(clean_ids)}

RELAÇÕES JÁ DESCOBERTAS PELO MOTOR DETERMINÍSTICO NO PRISMA:
{chr(10).join(['- ' + r['title'] + ': ' + r['explanation'] + ' (' + r['evidence'] + ')' for r in discovered_relations]) or 'Nenhuma conexão explícita direta no AST.'}

TRECHOS REAIS DO CÓDIGO DOS ELEMENTOS NO PRISMA:
{chr(10).join(code_excerpts[:4])}

{f'PERGUNTA ESPECÍFICA DO DESENVOLVEDOR: "{question}"' if question else 'TAREFA: Explique de forma direta como esses elementos se relacionam (direta ou indiretamente), quais dados ou regras de negócio compartilham e qual o risco de alterar um sem considerar o outro.'}

Responda em português, de forma enxuta e altamente técnica (2 a 3 parágrafos curtos), diferenciando fatos observados de inferências arquiteturais."""

            try:
                ai_text = await LLMService.generate_text(
                    prism_prompt,
                    "Você é ELYS, inteligência arquitetural do DNA Graph especializada em descobrir acoplamentos ocultos e relações indiretas entre componentes."
                )
                if ai_text:
                    if question:
                        ai_answer = ai_text
                    else:
                        synthesis = ai_text
            except Exception as e:
                logger.warning(f"ELYS prism investigation LLM fallback: {e}")

        if question and not ai_answer:
            ai_answer = synthesis

        # Riscos potenciais entre os elementos do prisma
        potential_risks: List[Dict[str, Any]] = []
        for rel in discovered_relations[:3]:
            if rel["relation_kind"] in ("indirect_path", "shared_data", "temporal_git"):
                potential_risks.append({
                    "title": f"Impacto Cruzado: {rel['source_name']} ↔ {rel['target_name']}",
                    "what_can_go_wrong": rel["explanation"],
                    "why_it_is_a_risk": "Como essa relação não é um import direto óbvio, alterações em um lado podem quebrar premissas do outro silenciosamente.",
                    "affected_part": f"{rel['source_name']} / {rel['target_name']}",
                    "affected_node_id": rel["target_id"],
                    "evidence": rel["evidence"],
                    "epistemic_type": "proven" if rel["epistemic_type"] == "observed" else "hypothesis",
                    "confidence": rel["confidence"],
                    "suggestion": "Verificar a consistência dos dados/contratos entre ambos os elementos antes de modificar."
                })

        return {
            "node_count": len(clean_ids),
            "synthesis": synthesis,
            "discovered_relations": discovered_relations,
            "shared_entities": list(shared_entities_global),
            "potential_risks": potential_risks,
            "answer": ai_answer
        }

cognitive_dialogue_service = CognitiveDialogueService()
