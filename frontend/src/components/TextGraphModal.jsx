import React, { useState, useMemo } from 'react';
import { X, FileText, Copy, Download, Check, Search, Filter, Layers } from 'lucide-react';

export const TextGraphModal = ({ isOpen, onClose, graphData, currentDb }) => {
  const [isCopied, setIsCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('architecture'); // 'architecture' | 'all'

  const formattedText = useMemo(() => {
    if (!graphData || !graphData.nodes) {
      return 'Nenhum grafo carregado no momento.';
    }

    const title = currentDb ? currentDb.title : graphData.database_id || 'Projeto';
    const dbId = graphData.database_id || 'unnamed';
    const stats = graphData.stats || {};

    const nodeMap = {};
    (graphData.nodes || []).forEach((n) => {
      nodeMap[n.id] = n;
    });

    const queryLower = searchQuery.trim().toLowerCase();

    // Filtering nodes
    let filteredNodes = (graphData.nodes || []).filter((n) => {
      if (viewMode === 'architecture' && n.type === 'Entity') {
        // Skip pure file nodes in architecture mode to focus on classes & functions
        return false;
      }
      if (!queryLower) return true;
      const meta = n.metadata || {};
      const relPath = (meta.relative_path || '').toLowerCase();
      return n.name.toLowerCase().includes(queryLower) || relPath.includes(queryLower) || n.type.toLowerCase().includes(queryLower);
    });

    const filteredNodeIds = new Set(filteredNodes.map((n) => n.id));

    // Filtering edges
    let filteredEdges = (graphData.edges || []).filter((e) => {
      if (viewMode === 'architecture' && (e.type === 'contains' || e.type === 'possui' || e.label === 'declara' || e.label === 'contém arquivo')) {
        // Skip structural container edges in architecture mode to focus on functional call dependencies
        return false;
      }

      if (queryLower) {
        const srcNode = nodeMap[e.source];
        const tgtNode = nodeMap[e.target];
        const srcName = (srcNode ? srcNode.name : e.source).toLowerCase();
        const tgtName = (tgtNode ? tgtNode.name : e.target).toLowerCase();
        const labelStr = (e.label || e.type || '').toLowerCase();
        return srcName.includes(queryLower) || tgtName.includes(queryLower) || labelStr.includes(queryLower);
      }

      return filteredNodeIds.has(e.source) || filteredNodeIds.has(e.target);
    });

    const lines = [];
    lines.push('================================================================================');
    lines.push(`DNA GRAPH - VISÃO TEXTUAL DO GRAFO (.TXT)`);
    lines.push(`Projeto: ${title} (ID: ${dbId})`);
    lines.push(`Modo de Visão: ${viewMode === 'architecture' ? 'Arquitetural (Relevante)' : 'Completo (Todos os Nós)'}`);
    lines.push(`Nós Exibidos: ${filteredNodes.length}/${stats.nodes_count || 0} | Arestas Exibidas: ${filteredEdges.length}/${stats.relationships_count || 0}`);
    lines.push('================================================================================\n');

    lines.push('--- ESTATÍSTICAS GERAIS ---');
    lines.push(`• Concluídos: ${stats.completed || 0}`);
    lines.push(`• Em Andamento: ${stats.in_progress || 0}`);
    lines.push(`• Pendentes: ${stats.pending || 0}`);
    lines.push(`• Bloqueados: ${stats.blocked || 0}\n`);

    lines.push(`--- LISTA DE NÓS RELEVANTES (${filteredNodes.length}) ---`);
    filteredNodes.forEach((n, idx) => {
      const meta = n.metadata || {};
      const risk = meta.risk_level || 'Low';
      const comp = meta.complexity ? ` (Complexidade: ${meta.complexity}/100)` : '';
      const pathInfo = meta.relative_path ? ` [Path: ${meta.relative_path}]` : '';
      lines.push(`${idx + 1}. [nó:${n.type}] ${n.name} (ID: ${n.id}, Status: ${n.status}, Risco: ${risk}${comp})${pathInfo}`);
    });

    lines.push(`\n--- RELACIONAMENTOS E DEPENDÊNCIAS DO GRAFO (${filteredEdges.length}) ---`);
    filteredEdges.forEach((e, idx) => {
      const srcNode = nodeMap[e.source];
      const tgtNode = nodeMap[e.target];

      const srcName = srcNode ? srcNode.name : e.source;
      const tgtName = tgtNode ? tgtNode.name : e.target;
      const srcType = srcNode ? srcNode.type : 'Nó';
      const tgtType = tgtNode ? tgtNode.type : 'Nó';

      const relType = e.label || e.type || 'relaciona';
      const layer = e.source_layer ? ` [camada: ${e.source_layer}]` : '';

      lines.push(`${idx + 1}. [nó:${srcType}] ${srcName} --${relType}--> [nó:${tgtType}] ${tgtName}${layer}`);
    });

    lines.push('\n================================================================================');
    lines.push('FIM DO RELATÓRIO TEXTUAL - DNA GRAPH');
    lines.push('================================================================================');

    return lines.join('\n');
  }, [graphData, currentDb, searchQuery, viewMode]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(formattedText);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = () => {
    const filename = `dna-graph-${currentDb ? currentDb.id : 'export'}-${viewMode}.txt`;
    const blob = new Blob([formattedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-5xl h-[88vh] bg-dark-950 border border-white/20 rounded-2xl p-6 shadow-2xl glass-panel relative flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between pb-4 border-b border-white/10 gap-3 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-mono uppercase tracking-wide">
                Visão Textual do Grafo (.TXT)
              </h3>
              <p className="text-xs text-slate-400 font-sans">
                Filtre componentes irrelevantes e visualize os relacionamentos essenciais em texto plano.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Switcher */}
            <div className="flex items-center p-1 rounded-xl bg-dark-900 border border-white/10 text-xs font-mono">
              <button
                onClick={() => setViewMode('architecture')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === 'architecture'
                    ? 'bg-indigo-600 text-white font-bold shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Arquitetura (Relevante)</span>
              </button>
              <button
                onClick={() => setViewMode('all')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === 'all'
                    ? 'bg-indigo-600 text-white font-bold shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Todos os Nós</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="my-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs font-mono flex-shrink-0">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por símbolo, classe, caminho ou dependência..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-white focus:outline-none placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-slate-500 hover:text-white text-xs px-1"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Text View Body */}
        <div className="flex-1 my-1 p-4 rounded-xl bg-dark-900 border border-white/10 overflow-y-auto font-mono text-xs text-slate-200 leading-relaxed whitespace-pre selection:bg-indigo-500/30 selection:text-indigo-200">
          {formattedText}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-3 border-t border-white/10 flex-shrink-0 font-mono text-xs">
          <div className="text-slate-400 text-[11px]">
            💡 Copie para o clipboard ou baixe o arquivo `.txt` filtrado.
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold transition-all"
            >
              {isCopied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-300" />
                  <span>Copiar TXT</span>
                </>
              )}
            </button>

            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all shadow-lg shadow-indigo-500/20"
            >
              <Download className="w-4 h-4" />
              <span>Baixar .TXT</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

