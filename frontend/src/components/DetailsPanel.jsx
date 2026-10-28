import React, { useState } from 'react';
import { StatusBadge } from './StatusBadge';
import { TensorFlowPanel } from './TensorFlowPanel';
import { CognitiveMemoryPanel } from './CognitiveMemoryPanel';
import { CognitiveRegionLearningCard } from './CognitiveRegionLearningCard';
import {
  X,
  Layers,
  CheckCircle2,
  Clock,
  Circle,
  AlertTriangle,
  GitCommit,
  ShieldAlert,
  ListChecks,
  ChevronRight,
  Search,
  Folder,
  FileText,
  Flame,
  GitBranch,
  Code,
  FileCode,
  PanelRightClose,
  Activity,
  Sparkles,
  Brain
} from 'lucide-react';

export const DetailsPanel = ({
  selectedNode,
  nodeDetails,
  graphStats,
  gitSummary,
  isExpanded = false,
  isImpactView = false,
  currentScope = null,
  activeDatabaseId = null,
  onEnterScope,
  onGoBackScope,
  onExpandNode,
  onCollapseNode,
  onInvestigateImpact,
  onRestoreMacroView,
  onClose,
  onStatusChange,
  onSelectNode,
  onInspectNode,
  onToggleCollapse,
  activeLens = 'structure',
  availableEntities = [],
  activeEntity = null,
  flowEvents = [],
  isLoadingFlow = false,
  onSelectEntity,
  onClearActiveEntity
}) => {
  const [overviewTab, setOverviewTab] = useState('metrics');
  if (!selectedNode) {
    // Project Level Overview Panel or Tensor Flow Panel
    if (!graphStats) return null;

    return (
      <aside className="w-80 h-full bg-dark-950 border-l border-white/10 p-4 flex flex-col flex-shrink-0 z-20 glass-panel overflow-y-auto box-border">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">
            {activeLens === 'data_flow' ? (
              <>
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Fluxo de Dados</span>
              </>
            ) : (
              <>
                <Layers className="w-4 h-4 text-slate-400" />
                <span>Visão Geral do Projeto</span>
              </>
            )}
          </div>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              title="Minimizar Painel de Detalhes"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Segmented Control: Topologia & Git vs Mente Cognitiva */}
        {activeLens !== 'data_flow' && (
          <div className="flex bg-white/5 p-0.5 rounded-lg border border-white/10 mt-3 mb-1 flex-shrink-0">
            <button
              onClick={() => setOverviewTab('metrics')}
              className={`flex-1 py-1 text-[11px] font-mono font-medium rounded-md transition-all cursor-pointer ${
                overviewTab === 'metrics'
                  ? 'bg-cyan-500/20 text-cyan-300 shadow-sm border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Topologia & Git
            </button>
            <button
              onClick={() => setOverviewTab('cognitive')}
              className={`flex-1 py-1 text-[11px] font-mono font-medium rounded-md transition-all flex items-center justify-center gap-1 cursor-pointer ${
                overviewTab === 'cognitive'
                  ? 'bg-purple-500/20 text-purple-300 shadow-sm border border-purple-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Brain className="w-3 h-3 text-purple-400" />
              Mente .dna-graph
            </button>
          </div>
        )}

        {/* If Data Flow Lens is active, show the Tensor Flow Panel */}
        {activeLens === 'data_flow' ? (
          <div className="mt-3">
            <TensorFlowPanel
              availableEntities={availableEntities}
              activeEntity={activeEntity}
              flowEvents={flowEvents}
              isLoadingFlow={isLoadingFlow}
              onSelectEntity={onSelectEntity}
              onClearActiveEntity={onClearActiveEntity}
              onSelectNode={onSelectNode}
              onInspectNode={onInspectNode}
            />
          </div>
        ) : overviewTab === 'cognitive' ? (
          <div className="mt-2 flex-1">
            <CognitiveMemoryPanel
              activeDatabaseId={activeDatabaseId}
              onSelectNode={onSelectNode}
              onInspectNode={onInspectNode}
            />
          </div>
        ) : (
          <>

        {currentScope && (
          <div className="mt-3 p-3 rounded-xl bg-cyan-500/20 border border-cyan-500/30 font-mono text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-cyan-300 font-bold uppercase tracking-wider">📁 Escopo: {currentScope.replace('comp:', '')}</span>
            </div>
            <button
              onClick={onRestoreMacroView}
              className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[11px] transition-colors cursor-pointer"
            >
              ← Restaurar Topologia Macro
            </button>
          </div>
        )}

        {isImpactView && (
          <div className="mt-3 p-3 rounded-xl bg-purple-500/20 border border-purple-500/30 font-mono text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-purple-300 font-bold uppercase tracking-wider">🎯 Raio de Impacto Ativo</span>
            </div>
            <button
              onClick={onRestoreMacroView}
              className="w-full py-1.5 px-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-[11px] transition-colors"
            >
              ← Restaurar Topologia Macro
            </button>
          </div>
        )}

        {/* Completion Progress Bar */}
        <div className="mt-4 p-3.5 rounded-xl bg-white/5 border border-white/10">
          <div className="flex justify-between items-center mb-2 font-mono text-xs">
            <span className="text-slate-400 tracking-wider text-[11px]">PROGRESSO GERAL</span>
            <span className="text-white font-bold text-xs">{graphStats.completion_percentage}%</span>
          </div>
          <div className="w-full bg-dark-900 h-2 rounded-full overflow-hidden border border-white/10">
            <div
              className="bg-gradient-to-r from-slate-300 to-white h-full rounded-full transition-all duration-500 shadow-sm shadow-white/20"
              style={{ width: `${graphStats.completion_percentage}%` }}
            />
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 font-mono">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="text-[10px] text-slate-400 block mb-1 tracking-wider uppercase">Total de Nós</span>
            <span className="text-lg font-bold text-white">{graphStats.nodes_count}</span>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <span className="text-[10px] text-slate-400 block mb-1 tracking-wider uppercase">Relacionamentos</span>
            <span className="text-lg font-bold text-white">{graphStats.relationships_count}</span>
          </div>
        </div>

        {/* Breakdown Status list */}
        <div className="mt-5 space-y-2 font-mono">
          <h4 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2.5">Status dos Elementos</h4>
          
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
            <span className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Concluídos
            </span>
            <span className="font-bold text-slate-200">{graphStats.completed}</span>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs">
            <span className="flex items-center gap-2 text-amber-400">
              <Clock className="w-3.5 h-3.5" /> Em andamento
            </span>
            <span className="font-bold text-slate-200">{graphStats.in_progress}</span>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-xs">
            <span className="flex items-center gap-2 text-indigo-400">
              <Circle className="w-3.5 h-3.5" /> Pendentes
            </span>
            <span className="font-bold text-slate-200">{graphStats.pending}</span>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs">
            <span className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" /> Bloqueados
            </span>
            <span className="font-bold text-slate-200">{graphStats.blocked}</span>
          </div>
        </div>

        {/* Git Evolution & Hotspots Card */}
        {gitSummary && gitSummary.total_commits > 0 && (
          <div className="mt-5 p-3.5 rounded-xl bg-orange-500/5 border border-orange-500/20 font-mono">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-orange-400 text-xs font-semibold uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                Evolução Git & Hotspots
              </span>
              <span className="text-[10px] text-slate-400">{gitSummary.total_commits} commits</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
              <div className="p-2 rounded bg-white/5 border border-white/5">
                <span className="text-[9px] text-slate-400 block uppercase">Autores</span>
                <span className="text-white font-bold">{gitSummary.total_authors}</span>
              </div>
              <div className="p-2 rounded bg-white/5 border border-white/5">
                <span className="text-[9px] text-slate-400 block uppercase">Hotspots</span>
                <span className="text-orange-300 font-bold">{gitSummary.top_hotspots?.length || 0}</span>
              </div>
            </div>

            {gitSummary.last_commit && (
              <div className="p-2 rounded bg-white/5 border border-white/5 mb-3 text-[10px]">
                <div className="flex justify-between items-center text-slate-400 mb-1">
                  <span className="text-slate-300 font-semibold truncate max-w-[120px]">{gitSummary.last_commit.author_name}</span>
                  <span className="text-[9px] font-mono">{gitSummary.last_commit.committed_at?.slice(0, 10)}</span>
                </div>
                <p className="text-slate-300 truncate" title={gitSummary.last_commit.message}>
                  "{gitSummary.last_commit.message}"
                </p>
              </div>
            )}

            {gitSummary.top_hotspots?.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[9px] text-slate-400 uppercase tracking-widest block mb-1">Top Hotspots de Manutenção</span>
                {gitSummary.top_hotspots.slice(0, 4).map((h) => (
                  <div
                    key={h.relative_path}
                    onClick={() => onInspectNode && onInspectNode({ id: `hotspot_${h.relative_path}`, name: h.relative_path, type: 'Feature' })}
                    className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-between cursor-pointer group transition-colors"
                  >
                    <span className="text-[10px] text-slate-300 truncate max-w-[160px] group-hover:text-white" title={h.relative_path}>
                      🔥 {h.relative_path.split('/').pop()}
                    </span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                      h.risk_level === 'critical' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                      h.risk_level === 'high' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' :
                      'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {h.risk_level}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4">
          <button
            onClick={() => onInspectNode && onInspectNode({ id: 'project_root', name: 'Arquivos do Projeto', type: 'Project' })}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-mono text-xs flex items-center justify-center gap-2 border border-white/10 transition-colors shadow-sm"
          >
            <Folder className="w-3.5 h-3.5 text-blue-400" />
            <span>Explorar Todos os Arquivos</span>
          </button>
        </div>

        <div className="mt-auto pt-4 text-[10px] text-slate-500 text-center font-mono tracking-wider uppercase">
          💡 Clique em qualquer nó para visualizar detalhes e alterar o status.
        </div>
        </>
        )}
      </aside>
    );
  }

  // Selected Node Details Panel (Strict w-80 width to avoid off-screen overflow)
  const statusOptions = [
    { value: 'pending', label: '○ Pendente' },
    { value: 'in_progress', label: '◐ Em andamento' },
    { value: 'completed', label: '✓ Concluído' },
    { value: 'blocked', label: '! Bloqueado' }
  ];

  const isCommit = selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:');

  if (isCommit) {
    const meta = selectedNode.metadata || {};
    const fullHash = meta.commit_hash || selectedNode.id.replace('commit:', '');
    const shortHash = meta.short_hash || fullHash.slice(0, 8);
    const filesModified = nodeDetails?.node?.metadata?.files_modified || meta.files_modified || [];

    return (
      <aside className="w-80 h-full bg-dark-950 border-l border-white/10 p-4 flex flex-col flex-shrink-0 z-20 glass-panel overflow-y-auto box-border">
        {/* Top Controls */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <button
            onClick={onClose}
            className="text-[11px] font-mono text-purple-300 hover:text-white flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
          >
            ← Voltar à visão geral
          </button>
          <div className="flex items-center gap-1">
            {onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                title="Minimizar Painel de Detalhes"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Commit Header Badge */}
        <div className="mt-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 font-bold tracking-wider flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-purple-400" />
              Commit Git Histórico
            </span>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-purple-950/40 border border-purple-500/30 font-mono text-xs">
            <span className="text-purple-200 font-bold tracking-wider">{shortHash}</span>
            <span className="text-[10px] text-slate-400 truncate max-w-[140px]" title={fullHash}>{fullHash.slice(0, 16)}...</span>
          </div>
        </div>

        {/* Commit Message Box */}
        <div className="mt-3.5">
          <label className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest block mb-1.5">Mensagem do Commit</label>
          <div className="p-3 rounded-xl bg-dark-900 border border-purple-500/20 text-xs text-slate-200 leading-relaxed font-mono break-words shadow-inner">
            {meta.message || selectedNode.description || 'Sem mensagem informada.'}
          </div>
        </div>

        {/* Author & Date Metadata */}
        <div className="mt-3.5 p-3 rounded-xl bg-white/5 border border-white/10 space-y-2 font-mono text-xs">
          <div className="flex justify-between items-center text-[11px]">
            <span className="text-slate-400">Autor:</span>
            <span className="text-white font-semibold truncate max-w-[160px]" title={meta.author_email || ''}>
              {meta.author_name || 'Desconhecido'}
            </span>
          </div>
          {meta.committed_at && (
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-400">Data:</span>
              <span className="text-slate-200">{meta.committed_at}</span>
            </div>
          )}
          <div className="flex justify-between items-center text-[11px]">
            <span className="text-slate-400">Arquivos tocados:</span>
            <span className="text-purple-300 font-bold">{meta.files_changed_count || filesModified.length || 1}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 space-y-2">
          {currentScope !== selectedNode.id && (
            <button
              onClick={() => onEnterScope && onEnterScope(selectedNode.id)}
              className="w-full py-2 px-3 rounded-xl bg-purple-900/50 hover:bg-purple-800/70 text-purple-200 border border-purple-500/40 font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-[0.98]"
            >
              <GitBranch className="w-3.5 h-3.5 text-purple-400" />
              <span>Focar Subgrafo do Commit (Drill-Down)</span>
            </button>
          )}
          <button
            onClick={() => onInspectNode && onInspectNode(selectedNode)}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-mono text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-purple-500/25 transition-all border border-purple-400/30 active:scale-[0.98] cursor-pointer"
          >
            <GitCommit className="w-3.5 h-3.5" />
            <span>Visualizar Diff do Commit</span>
          </button>
        </div>

        {/* Modified Files in Commit */}
        <div className="mt-4 flex-1">
          <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-purple-400" />
            Arquivos Modificados ({filesModified.length})
          </h4>
          {filesModified.length > 0 ? (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {filesModified.map((fm, idx) => (
                <div
                  key={fm.relative_path || idx}
                  onClick={() => onSelectNode && onSelectNode({ id: `file:${fm.relative_path}`, name: fm.relative_path.split('/').pop(), type: 'file' })}
                  className="p-2 rounded-lg bg-white/5 border border-white/10 hover:border-purple-400/40 hover:bg-purple-950/20 flex items-center justify-between cursor-pointer transition-all group"
                >
                  <span className="text-[11px] font-mono text-slate-300 truncate max-w-[170px]" title={fm.relative_path}>
                    {fm.relative_path}
                  </span>
                  {(fm.lines_added > 0 || fm.lines_deleted > 0) && (
                    <span className="text-[9px] font-mono font-bold text-slate-400 flex-shrink-0">
                      <span className="text-emerald-400">+{fm.lines_added}</span> / <span className="text-rose-400">-{fm.lines_deleted}</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[10px] font-mono text-slate-500 italic p-2 bg-white/5 rounded border border-white/5">
              Clique em "Visualizar Diff do Commit" para ver os arquivos e código alterado.
            </p>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-80 h-full bg-dark-950 border-l border-white/10 p-4 flex flex-col flex-shrink-0 z-20 glass-panel overflow-y-auto box-border">
      {/* Top Controls */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <button
          onClick={onClose}
          className="text-[11px] font-mono text-slate-300 hover:text-white flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
        >
          ← Voltar à visão geral
        </button>
        <div className="flex items-center gap-1">
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              title="Minimizar Painel de Detalhes"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Node Header */}
      <div className="mt-3">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-slate-200 font-semibold tracking-wider">
            {selectedNode.symbol_type ? `Símbolo: ${selectedNode.symbol_type}` : selectedNode.type}
          </span>
          <span className="text-[9px] font-mono text-slate-400 uppercase">
            {selectedNode.scope_level ? `Escopo ${selectedNode.scope_level}` : `Nível ${selectedNode.level}`}
          </span>
        </div>
        <h3 className="text-sm font-bold text-white font-mono leading-tight uppercase tracking-wide break-words">{selectedNode.name}</h3>
      </div>

      {/* Atomic Code Details Card */}
      {(selectedNode.is_atomic || selectedNode.symbol_type) && (
        <div className="mt-3.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 font-mono text-xs shadow-inner">
          <div className="flex items-center justify-between mb-2">
            <span className="text-emerald-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Code className="w-3.5 h-3.5 text-emerald-400" />
              Símbolo Atômico ({selectedNode.symbol_type || 'código'})
            </span>
            {selectedNode.line_start && (
              <span className="text-[10px] text-slate-400 font-semibold bg-black/40 px-2 py-0.5 rounded border border-white/5">
                L{selectedNode.line_start}{selectedNode.line_end ? ` - L${selectedNode.line_end}` : ''}
              </span>
            )}
          </div>
          {selectedNode.signature && (
            <div className="p-2 rounded bg-dark-900 border border-emerald-500/20 text-[11px] text-emerald-200 font-mono break-all mb-2 shadow-inner">
              <code>{selectedNode.signature}</code>
            </div>
          )}
          {selectedNode.file_path && (
            <div className="text-[10px] text-slate-400 truncate" title={selectedNode.file_path}>
              Arquivo: <span className="text-slate-200">{selectedNode.file_path}</span>
            </div>
          )}
          {selectedNode.parent_id && (
            <div className="text-[10px] text-slate-400 truncate mt-1" title={selectedNode.parent_id}>
              Escopo Pai: <span className="text-cyan-300">{selectedNode.parent_id}</span>
            </div>
          )}
        </div>
      )}

      {/* Ciclo Cognitivo Iterativo: Aprendizado Progressivo por Região (Fase 5) */}
      <CognitiveRegionLearningCard selectedNode={selectedNode} activeDatabaseId={activeDatabaseId} />

      {/* Git Churn & Heatmap Card */}
      {selectedNode.metadata && (selectedNode.metadata.commit_count || selectedNode.metadata.risk_level) && (
        <div className="mt-3.5 p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 font-mono">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-orange-400 text-xs font-semibold uppercase tracking-wider">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Calor de Manutenção
            </span>
            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              selectedNode.metadata.risk_level === 'critical' ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40' :
              selectedNode.metadata.risk_level === 'high' ? 'bg-orange-500/30 text-orange-300 border border-orange-500/40' :
              selectedNode.metadata.risk_level === 'medium' ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40' :
              'bg-blue-500/30 text-blue-300 border border-blue-500/40'
            }`}>
              Risco {selectedNode.metadata.risk_level || 'low'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded bg-black/40 border border-white/5">
              <span className="text-[9px] text-slate-400 block uppercase">Commits</span>
              <span className="text-white font-bold">{selectedNode.metadata.commit_count || 0}</span>
            </div>
            <div className="p-2 rounded bg-black/40 border border-white/5">
              <span className="text-[9px] text-slate-400 block uppercase">Churn Linhas</span>
              <span className="text-slate-200 font-bold text-[11px]">
                +{selectedNode.metadata.lines_added || 0} / -{selectedNode.metadata.lines_deleted || 0}
              </span>
            </div>
          </div>
          {selectedNode.metadata.last_author && (
            <div className="mt-2 text-[10px] text-slate-400 flex items-center justify-between border-t border-white/5 pt-1.5">
              <span>Último autor:</span>
              <span className="text-slate-200 font-medium truncate max-w-[120px]">{selectedNode.metadata.last_author}</span>
            </div>
          )}
        </div>
      )}

      {/* Interactive Status Selector */}
      <div className="mt-4 p-3 rounded-xl bg-white/5 border border-white/10">
        <label className="text-[10px] font-mono text-slate-400 block mb-2 font-semibold tracking-wider uppercase">Status de Desenvolvimento</label>
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onStatusChange(selectedNode.id, opt.value)}
              className={`px-2 py-1.5 rounded-lg border text-left transition-all truncate ${
                selectedNode.status === opt.value
                  ? 'bg-white/20 border-slate-300 text-white font-bold shadow-md silver-border-glow'
                  : 'bg-dark-900 border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Description */}
      <div className="mt-4">
        <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-1.5">Descrição</h4>
        <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-slate-300 leading-relaxed font-sans break-words max-h-36 overflow-y-auto">
          {selectedNode.description || 'Nenhuma descrição detalhada disponível.'}
        </div>
      </div>

      {/* Topological Navigation Actions (Expand / Collapse / Blast Radius) */}
      <div className="mt-3.5 space-y-2">
        {isImpactView && (
          <button
            onClick={onRestoreMacroView}
            className="w-full py-2 px-3 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 font-mono text-xs font-semibold flex items-center justify-center gap-2 border border-purple-500/40 transition-all shadow-md active:scale-[0.98]"
          >
            <span>← Restaurar Topologia Macro</span>
          </button>
        )}

        {(selectedNode.type === 'structural_component' || selectedNode.id.startsWith('comp:')) && (
          <button
            onClick={() => onEnterScope && onEnterScope(selectedNode.id)}
            className="w-full py-2 px-3 rounded-xl bg-cyan-900/50 hover:bg-cyan-800/70 text-cyan-200 border border-cyan-500/40 font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-[0.98]"
          >
            <Folder className="w-3.5 h-3.5 text-cyan-400" />
            <span>Descer na Topologia (Meso)</span>
          </button>
        )}

        {(selectedNode.type === 'file' || selectedNode.id.startsWith('file:')) && (
          <button
            onClick={() => onEnterScope && onEnterScope(selectedNode.id)}
            className="w-full py-2 px-3 rounded-xl bg-emerald-900/50 hover:bg-emerald-800/70 text-emerald-200 border border-emerald-500/40 font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-[0.98]"
          >
            <FileCode className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mergulhar no Código Atômico (Micro)</span>
          </button>
        )}

        {currentScope && (
          <div className="flex gap-2">
            <button
              onClick={onGoBackScope}
              className="flex-1 py-2 px-3 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/40 text-cyan-200 font-mono text-xs font-semibold flex items-center justify-center gap-1.5 border border-cyan-500/30 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
            >
              <span>← Voltar</span>
            </button>
            <button
              onClick={onRestoreMacroView}
              className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-mono text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
            >
              <span>🏠 Macro</span>
            </button>
          </div>
        )}

        <button
          onClick={() => onInvestigateImpact && onInvestigateImpact(selectedNode)}
          className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-mono text-xs flex items-center justify-center gap-2 border border-white/10 transition-colors shadow-sm cursor-pointer"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          <span>🎯 Investigar Impacto (Blast Radius)</span>
        </button>
      </div>

      {/* Evidence & Files Inspection Button */}
      <div className="mt-2">
        <button
          onClick={() => onInspectNode && onInspectNode(selectedNode)}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-mono text-xs font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all border border-blue-400/30 active:scale-[0.98]"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Ver Arquivos & Documentação</span>
        </button>
      </div>

      {/* Dependencies Section ("Depende de") */}
      <div className="mt-4">
        <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
          <GitCommit className="w-3.5 h-3.5 text-slate-300" />
          Depende de ({nodeDetails?.depends_on?.length || 0})
        </h4>
        {nodeDetails?.depends_on?.length > 0 ? (
          <div className="space-y-1.5">
            {nodeDetails.depends_on.map((dep, idx) => (
              <div
                key={`${dep.id || 'dep'}_${idx}`}
                onClick={() => onSelectNode(dep)}
                className="p-2 rounded-lg bg-white/5 border border-white/10 hover:border-white/25 flex items-center justify-between cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-1.5 min-w-0 pr-1">
                  <ChevronRight className="w-3 h-3 text-slate-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                  <span className="text-[11px] font-mono text-slate-200 truncate">{dep.name}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {dep.confidence_level && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                      dep.confidence_level === 1 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                      dep.confidence_level === 2 ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40' :
                      dep.confidence_level === 3 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                      'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                    }`}>
                      N{dep.confidence_level}
                    </span>
                  )}
                  <StatusBadge status={dep.status} showSymbolOnly={true} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[10px] font-mono text-slate-500 italic p-2 bg-white/5 rounded border border-white/5">
            Nenhuma dependência direta identificada.
          </p>
        )}
      </div>

      {/* Impacted Nodes ("Bloqueia") */}
      <div className="mt-4">
        <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          Bloqueia ({nodeDetails?.blocks?.length || 0})
        </h4>
        {nodeDetails?.blocks?.length > 0 ? (
          <div className="space-y-1.5">
            {nodeDetails.blocks.map((blk, idx) => (
              <div
                key={`${blk.id || 'blk'}_${idx}`}
                onClick={() => onSelectNode(blk)}
                className="p-2 rounded-lg bg-white/5 border border-white/10 hover:border-white/25 flex items-center justify-between cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-1.5 min-w-0 pr-1">
                  <ChevronRight className="w-3 h-3 text-rose-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                  <span className="text-[11px] font-mono text-slate-200 truncate">{blk.name}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {blk.confidence_level && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                      blk.confidence_level === 1 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                      blk.confidence_level === 2 ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40' :
                      blk.confidence_level === 3 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                      'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                    }`}>
                      N{blk.confidence_level}
                    </span>
                  )}
                  <StatusBadge status={blk.status} showSymbolOnly={true} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[10px] font-mono text-slate-500 italic p-2 bg-white/5 rounded border border-white/5">
            Não bloqueia outros elementos.
          </p>
        )}
      </div>

      {/* Sub-steps / Children */}
      {nodeDetails?.sub_nodes?.length > 0 && (
        <div className="mt-4">
          <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-amber-400" />
            Etapas Filhas ({nodeDetails.sub_nodes.length})
          </h4>
          <div className="space-y-1.5">
            {nodeDetails.sub_nodes.map((sub, idx) => (
              <div
                key={`${sub.id || 'sub'}_${idx}`}
                onClick={() => onSelectNode(sub)}
                className="p-2 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between cursor-pointer hover:bg-white/10"
              >
                <span className="text-[11px] font-mono text-slate-300 truncate pr-1">{sub.name}</span>
                <StatusBadge status={sub.status} showSymbolOnly={true} />
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
