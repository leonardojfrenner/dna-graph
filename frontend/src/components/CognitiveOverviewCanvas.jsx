import React, { useEffect, useState, useMemo } from 'react';
import { 
  Sparkles, 
  Layers, 
  Cpu, 
  ArrowRight, 
  Compass, 
  CheckCircle2,
  Brain,
  FileText,
  Info,
  Terminal,
  PlayCircle,
  Copy,
  Check,
  Network,
  Download
} from 'lucide-react';
import { fetchCognitiveContext } from '../services/api';
import { GraphCanvas } from './GraphCanvas';

export const CognitiveOverviewCanvas = ({
  currentDb,
  onSelectVisualLayer,
  onSelectNode,
  graphData,
  selectedNode,
  onResetAllFilters,
  searchQuery,
  filterStatus,
  filterLevel,
  zoomResetTrigger
}) => {
  const [contextData, setContextData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState('graph'); // 'graph' | 'text' | 'synthesis'
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedTxt, setCopiedTxt] = useState(false);
  const [showRawMd, setShowRawMd] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (currentDb && currentDb.id) {
      setIsLoading(true);
      fetchCognitiveContext(currentDb.id)
        .then((data) => {
          if (isMounted) {
            setContextData(data);
            setIsLoading(false);
          }
        })
        .catch(() => {
          if (isMounted) {
            setIsLoading(false);
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [currentDb]);

  const handleCopyMarkdown = () => {
    if (contextData?.raw_markdown) {
      navigator.clipboard.writeText(contextData.raw_markdown);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    }
  };

  const formattedGraphText = useMemo(() => {
    if (!graphData || !graphData.nodes) {
      return 'Nenhum grafo disponível para a Camada 1.';
    }

    const l1Nodes = graphData.nodes.filter((n) => n.level <= 1);
    const l1NodeIds = new Set(l1Nodes.map((n) => n.id));
    const l1Edges = graphData.edges.filter((e) => l1NodeIds.has(e.source) && l1NodeIds.has(e.target));

    const nodeMap = {};
    graphData.nodes.forEach((n) => {
      nodeMap[n.id] = n;
    });

    const lines = [];
    lines.push('================================================================================');
    lines.push(`DNA GRAPH - VISÃO TEXTUAL DO GRAFO DA CAMADA 1 (PROJECT UNDERSTANDING)`);
    lines.push(`Projeto: ${currentDb?.title || graphData.database_id || 'Projeto'} (ID: ${currentDb?.id || graphData.database_id})`);
    lines.push(`Total de Nós Renderizados na Camada 1: ${l1Nodes.length} | Arestas Renderizadas: ${l1Edges.length}`);
    lines.push('================================================================================\n');

    lines.push(`--- NÓS RENDERIZADOS NO GRAFO (${l1Nodes.length}) ---`);
    l1Nodes.forEach((n, idx) => {
      const meta = n.metadata || {};
      const kindInfo = meta.kind ? ` [Kind: ${meta.kind}]` : '';
      lines.push(`${idx + 1}. [:${n.type}] ${n.name} (ID: ${n.id}, Status: ${n.status}${kindInfo})`);
    });

    lines.push(`\n--- RELACIONAMENTOS E ARESTAS (CYPHER RELATIONS) (${l1Edges.length}) ---`);
    l1Edges.forEach((e, idx) => {
      const srcNode = nodeMap[e.source];
      const tgtNode = nodeMap[e.target];
      const srcName = srcNode ? srcNode.name : e.source;
      const tgtName = tgtNode ? tgtNode.name : e.target;
      const srcType = srcNode ? srcNode.type : 'Nó';
      const tgtType = tgtNode ? tgtNode.type : 'Nó';
      const relLabel = e.label || e.type || 'relates_to';

      lines.push(`${idx + 1}. [:${srcType}] ${srcName}  --(${relLabel})-->  [:${tgtType}] ${tgtName}`);
    });

    lines.push('\n================================================================================');
    lines.push('FIM DO RELATÓRIO DO GRAFO DA CAMADA 1');
    lines.push('================================================================================');

    return lines.join('\n');
  }, [graphData, currentDb]);

  const handleCopyTxt = () => {
    navigator.clipboard.writeText(formattedGraphText);
    setCopiedTxt(true);
    setTimeout(() => setCopiedTxt(false), 2000);
  };

  const handleDownloadTxt = () => {
    const filename = `dna-graph-layer1-${currentDb ? currentDb.id : 'export'}.txt`;
    const blob = new Blob([formattedGraphText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex-1 h-full flex flex-col items-center justify-center bg-dark-950 text-slate-300 font-mono gap-3">
        <Sparkles className="w-8 h-8 text-purple-400 animate-spin" />
        <p className="text-xs uppercase tracking-wider text-slate-400">Construindo Project Understanding Cognitivo (GraphRAG)...</p>
      </div>
    );
  }

  const projectName = currentDb?.title || 'DNA Graph';
  const sysIdea = contextData?.system_idea || `Sistema de Software '${projectName}'.`;
  const purpose = contextData?.purpose || 'Mapeamento cognitivo de produto, regras e componentes.';
  const domain = contextData?.domain || 'Software Corporativo';
  const archOverview = contextData?.architecture_overview || 'Arquitetura modular por camadas mapeada via AST e Agentes Cognitivos.';
  const mainModules = contextData?.main_modules || [];
  const technologies = contextData?.technologies || [];
  const integrations = contextData?.integrations || [];
  const bootCommands = contextData?.boot_commands || [];
  const entryPoints = contextData?.entry_points || [];
  const astEntities = contextData?.ast_entities || [];
  const cognitiveRules = contextData?.cognitive_rules || [];
  const rawMarkdown = contextData?.raw_markdown || '';

  return (
    <div className="flex-1 h-full flex flex-col bg-dark-950 overflow-hidden font-sans text-slate-200">
      {/* HEADER CONTROL BAR: TOGGLE BETWEEN GRAPH, TEXT, AND SYNTHESIS */}
      <div className="bg-dark-900/90 border-b border-white/10 px-6 py-2.5 flex items-center justify-between z-20 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-purple-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-purple-400" /> Camada 1: Product Understanding & Visão Geral
          </span>
        </div>

        <div className="flex items-center gap-1 bg-dark-950 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setViewMode('graph')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer ${
              viewMode === 'graph'
                ? 'bg-blue-600 text-white font-bold shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Network className="w-3.5 h-3.5 text-blue-300" />
            <span>Grafo Interativo (Neo4j)</span>
          </button>

          <button
            onClick={() => setViewMode('text')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer ${
              viewMode === 'text'
                ? 'bg-emerald-600 text-white font-bold shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-300" />
            <span>Texto do Grafo (.txt)</span>
          </button>

          <button
            onClick={() => setViewMode('synthesis')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer ${
              viewMode === 'synthesis'
                ? 'bg-purple-600 text-white font-bold shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Brain className="w-3.5 h-3.5 text-purple-300" />
            <span>Síntese GraphRAG (.md)</span>
          </button>
        </div>
      </div>

      {/* VIEW CONTENT */}
      {viewMode === 'graph' ? (
        <div className="flex-1 h-full relative">
          <GraphCanvas
            graphData={graphData}
            selectedNode={selectedNode}
            onSelectNode={onSelectNode}
            onResetAllFilters={onResetAllFilters}
            searchQuery={searchQuery}
            filterStatus={filterStatus}
            filterLevel={filterLevel}
            activeVisualLayer={1}
            zoomResetTrigger={zoomResetTrigger}
          />
        </div>
      ) : viewMode === 'text' ? (
        <div className="flex-1 h-full flex flex-col p-6 bg-dark-950 overflow-hidden font-mono">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <div>
              <h3 className="text-sm font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" /> Visão Textual dos Nós e Arestas da Camada 1
              </h3>
              <p className="text-xs text-slate-400">
                Copie o texto gerado do grafo para colar diretamente no chat.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyTxt}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-lg cursor-pointer"
              >
                {copiedTxt ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
                <span>{copiedTxt ? 'Copiado para Área de Transferência!' : 'Copiar Texto do Grafo'}</span>
              </button>
              <button
                onClick={handleDownloadTxt}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Baixar .TXT</span>
              </button>
            </div>
          </div>

          <div className="flex-1 my-4 p-4 rounded-2xl bg-dark-900 border border-white/10 overflow-y-auto text-xs text-slate-200 whitespace-pre leading-relaxed custom-scrollbar selection:bg-emerald-500/30 selection:text-emerald-200">
            {formattedGraphText}
          </div>
        </div>
      ) : (
        <div className="flex-1 h-full overflow-y-auto p-6 lg:p-8 custom-scrollbar space-y-6">
          <div className="max-w-6xl mx-auto space-y-6">

            {/* HERO BLOCK: IDENTITY & PROJECT UNDERSTANDING */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-dark-900 via-dark-950 to-purple-950/40 border border-purple-500/30 p-6 lg:p-8 shadow-2xl">
              <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-400/30 text-purple-300">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-purple-300 font-bold block">
                        CAMADA 1 • PRODUCT UNDERSTANDING BRIEF
                      </span>
                      <h1 className="text-xl lg:text-2xl font-extrabold text-white tracking-tight uppercase font-mono">
                        {projectName}
                      </h1>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap font-mono text-[11px]">
                    <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-200 font-bold uppercase">
                      DOMÍNIO: {domain}
                    </span>
                    {rawMarkdown && (
                      <button
                        onClick={() => setShowRawMd((prev) => !prev)}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition-all cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-purple-300" />
                        <span>{showRawMd ? 'Ocultar Markdown' : 'Ver Markdown (.md)'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* O Que É */}
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold block flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-blue-400" /> O QUE É ESTE PROJETO (IDEIA CENTRAL)
                  </span>
                  <p className="text-sm text-slate-100 font-sans leading-relaxed font-semibold">
                    {sysIdea}
                  </p>
                </div>

                {/* Propósito */}
                <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 space-y-1">
                  <span className="text-[10px] font-mono text-purple-300 uppercase tracking-widest font-bold block flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-purple-400" /> PROPÓSITO DE NEGÓCIO
                  </span>
                  <p className="text-xs text-purple-100 font-sans leading-relaxed">
                    {purpose}
                  </p>
                </div>
              </div>
            </div>

            {/* EXPANDABLE RAW MARKDOWN INSPECTOR */}
            {showRawMd && rawMarkdown && (
              <div className="p-6 rounded-2xl bg-dark-900 border border-purple-500/40 space-y-3 shadow-2xl font-mono">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs font-bold text-purple-300 uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-400" />
                    .dna-graph/cognition/layer-1-overview.md
                  </span>
                  <button
                    onClick={handleCopyMarkdown}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/30 text-purple-200 text-xs font-semibold transition-all cursor-pointer"
                  >
                    {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMd ? 'Copiado!' : 'Copiar Markdown'}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-dark-950 border border-white/10 text-xs text-slate-300 overflow-x-auto max-h-96 custom-scrollbar whitespace-pre-wrap leading-relaxed">
                  {rawMarkdown}
                </pre>
              </div>
            )}

            {/* ROW 1: MÓDULOS CONCEITUAIS & ENTIDADES DE DOMÍNIO (AST EVIDENCE) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Módulos Conceituais do Produto */}
              <div className="p-6 rounded-2xl bg-dark-900 border border-white/10 space-y-4 shadow-xl">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-100 flex items-center gap-2 border-b border-white/10 pb-3">
                  <Layers className="w-4 h-4 text-blue-400" />
                  MÓDULOS CONCEITUAIS & OFERTAS PRINCIPAIS
                </h3>

                <div className="space-y-2 font-mono text-xs">
                  {mainModules.length > 0 ? (
                    mainModules.map((mod, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                        <div className="flex items-center gap-2 text-slate-200">
                          <span className="w-2 h-2 rounded-full bg-blue-400" />
                          <span className="font-semibold">{mod}</span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold uppercase">
                          Módulo
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 text-slate-500 text-xs italic font-mono">
                      Mapeamento dinâmico no grafo do projeto
                    </div>
                  )}
                </div>
              </div>

              {/* Entidades de Domínio (AST Code Evidence - Onda 2) */}
              <div className="p-6 rounded-2xl bg-dark-900 border border-white/10 space-y-4 shadow-xl">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-100 flex items-center gap-2 border-b border-white/10 pb-3">
                  <Brain className="w-4 h-4 text-purple-400" />
                  ENTIDADES DE DOMÍNIO (AST CODE EVIDENCE - ONDA 2)
                </h3>

                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar font-mono text-xs">
                  {astEntities.length > 0 ? (
                    astEntities.map((ent, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-dark-950 border border-white/10 text-purple-200">
                        <span className="text-purple-400 font-bold">✦</span>
                        <span>{ent}</span>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 text-slate-500 text-xs italic font-mono">
                      Estruturas de classes e interfaces mapeadas pelo parser sintático AST.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ROW 2: REGRAS COGNITIVAS (ONDA 3) */}
            <div className="p-6 rounded-2xl bg-dark-900 border border-white/10 space-y-4 shadow-xl">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-100 flex items-center gap-2 border-b border-white/10 pb-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                REGRAS ARQUITETURAIS & DE NEGÓCIO (COGNITIVE RULES - ONDA 3)
              </h3>

              <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar font-mono text-xs">
                {cognitiveRules.length > 0 ? (
                  cognitiveRules.map((rule, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase inline-block">
                        {rule.category} ({rule.source_file || 'doc'})
                      </span>
                      <p className="text-slate-200 font-sans text-xs">{rule.rule_text}</p>
                    </div>
                  ))
                ) : (
                  <div className="p-3 text-slate-500 text-xs italic font-mono">
                    Nenhuma regra cognitiva restritiva extraída dos arquivos Markdown.
                  </div>
                )}
              </div>
            </div>

            {/* ROW 3: TECNOLOGIAS, BOOT & PONTOS DE ENTRADA */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Comandos de Boot & Entry Points */}
              <div className="p-6 rounded-2xl bg-dark-900 border border-white/10 space-y-4 shadow-xl">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-100 flex items-center gap-2 border-b border-white/10 pb-3">
                  <Terminal className="w-4 h-4 text-amber-400" />
                  INFRAESTRUTURA & COMANDOS DE BOOT
                </h3>

                <div className="space-y-3 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mb-1">
                      Comandos de Inicialização (Boot):
                    </span>
                    <div className="space-y-1.5">
                      {bootCommands.length > 0 ? (
                        bootCommands.map((cmd, idx) => (
                          <div key={idx} className="flex items-center gap-2 p-2 rounded-lg bg-dark-950 border border-amber-500/30 text-amber-300 font-mono text-[11px]">
                            <PlayCircle className="w-3.5 h-3.5 text-amber-400" />
                            <code>{cmd}</code>
                          </div>
                        ))
                      ) : (
                        <div className="text-slate-500 italic text-[11px]">Execução padrão do projeto</div>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mb-1">
                      Pontos de Entrada do Sistema:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {entryPoints.length > 0 ? (
                        entryPoints.map((ep, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[11px]">
                            🚪 {ep}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 italic text-[11px]">Diretórios de rotas e bootstrap</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Stack de Tecnologias & Integrações */}
              <div className="p-6 rounded-2xl bg-dark-900 border border-white/10 space-y-4 shadow-xl">
                <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-100 flex items-center gap-2 border-b border-white/10 pb-3">
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  STACK DE TECNOLOGIAS & INTEGRAÇÕES
                </h3>

                <div className="space-y-3 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mb-1">
                      Linguagens & Frameworks:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {technologies.length > 0 ? (
                        technologies.map((t, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px]">
                            ✓ {t}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 italic text-[11px]">Detectadas via AST</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block mb-1">
                      Integrações & Serviços Conectados:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {integrations.length > 0 ? (
                        integrations.map((i, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[11px]">
                            ⚡ {i}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 italic text-[11px]">Conectores locais</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* LAYER NAVIGATION FOOTER CTA */}
            <div className="pt-4 flex items-center justify-between font-mono text-xs border-t border-white/10">
              <span className="text-slate-400">
                Você está visualizando a <strong className="text-white uppercase">Camada 1: Visão Geral (Project Understanding)</strong>
              </span>
              <button
                onClick={() => onSelectVisualLayer(2)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition-all shadow-lg hover:shadow-purple-500/25 cursor-pointer"
              >
                <span>Explorar Organização de Módulos (Camada 2)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
