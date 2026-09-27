import React from 'react';
import { Search, RefreshCw, Maximize2, Filter, Layers, PanelLeftOpen, FolderGit2, FileText, Sparkles, Compass, Trash2 } from 'lucide-react';

export const Header = ({
  currentDb,
  searchQuery,
  onSearchChange,
  filterStatus,
  onFilterStatusChange,
  filterLevel,
  onFilterLevelChange,
  activeVisualLayer,
  onSelectVisualLayer,
  onResetZoom,
  onReprocess,
  onClearDb,
  onOpenScanModal,
  onOpenTextModal,
  onOpenCognitiveModal,
  isProcessing,
  isSidebarCollapsed,
  onToggleSidebar
}) => {
  return (
    <header className="bg-dark-950 border-b border-white/10 px-6 py-2.5 flex flex-col gap-2 glass-panel z-10">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        {/* Left side: Sidebar Toggle & Active Project Title */}
        <div className="flex items-center gap-3">
          {isSidebarCollapsed && (
            <button
              onClick={onToggleSidebar}
              title="Expandir Sidebar"
              className="p-2 rounded-lg bg-white/5 border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <h2 className="font-semibold text-sm text-slate-100 font-mono tracking-wide flex items-center gap-2 uppercase">
            <span>{currentDb ? currentDb.title : 'Selecione um projeto'}</span>
          </h2>
          {currentDb && (
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300">
              {currentDb.filename}
            </span>
          )}
        </div>

        {/* Right side: Search, Layer Control, Actions */}
        <div className="flex items-center gap-2.5">
          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="BUSCAR SÍMBOLO OU ARQUIVO..."
              className="pl-9 pr-4 py-1.5 w-56 bg-dark-900 border border-white/10 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-400 transition-colors font-mono tracking-wider"
            />
          </div>

          {/* Status filter dropdown */}
          <div className="flex items-center gap-1 bg-dark-900 p-1 border border-white/10 rounded-lg text-xs font-mono text-slate-400">
            <Filter className="w-3.5 h-3.5 ml-1 text-slate-400" />
            <select
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value)}
              className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer pr-1 uppercase"
            >
              <option value="all" className="bg-dark-950 text-slate-200">Todos Status</option>
              <option value="completed" className="bg-dark-950 text-slate-200">Concluídos</option>
              <option value="in_progress" className="bg-dark-950 text-slate-200">Em Andamento</option>
              <option value="pending" className="bg-dark-950 text-slate-200">Pendentes</option>
              <option value="blocked" className="bg-dark-950 text-slate-200">Bloqueados</option>
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <button
              onClick={onOpenCognitiveModal}
              title="Ver Representação Cognitiva & RAG"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500/40 text-purple-300 hover:text-white hover:bg-purple-600/40 transition-colors text-xs font-medium font-mono uppercase tracking-wider"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>Cognição RAG</span>
            </button>

            <button
              onClick={onOpenTextModal}
              title="Ver Grafo em Texto (.TXT)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 hover:text-white hover:bg-indigo-600/40 transition-colors text-xs font-medium font-mono uppercase tracking-wider"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              <span>Ver TXT</span>
            </button>

            <button
              onClick={onOpenScanModal}
              title="Indexar Novo Repositório Real"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-300 hover:text-white hover:bg-blue-600/40 transition-colors text-xs font-medium font-mono uppercase tracking-wider"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Indexar Repo</span>
            </button>

            <button
              onClick={onResetZoom}
              title="Centralizar Grafo"
              className="p-2 rounded-lg bg-white/5 border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              onClick={onReprocess}
              disabled={isProcessing}
              title="Re-indexar Árvore Sintática (Tree-sitter)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors text-xs font-medium font-mono uppercase tracking-wider disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>Re-indexar</span>
            </button>

            <button
              onClick={onClearDb}
              disabled={isProcessing}
              title="Limpar / Esquecer Dados e Conhecimento deste Projeto"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 hover:text-white hover:bg-rose-600/40 transition-colors text-xs font-medium font-mono uppercase tracking-wider disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Esquecer Dados</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Bar: Progressive Visual Layer Controller & Flow Breadcrumb */}
      <div className="flex items-center justify-between border-t border-white/5 pt-1.5 font-mono text-[10px]">
        {/* Layer Selector */}
        <div className="flex items-center gap-1">
          <span className="text-slate-400 uppercase tracking-wider font-semibold mr-1 flex items-center gap-1">
            <Layers className="w-3 h-3 text-blue-400" /> Camada de Visualização:
          </span>

          {[
            { id: 1, label: '1. Visão Geral (Macro)' },
            { id: 2, label: '2. Arquitetura & Entidades' },
            { id: 3, label: '3. Componentes' },
            { id: 4, label: '4. Grafo Detalhado (AST)' }
          ].map((layer) => (
            <button
              key={layer.id}
              onClick={() => onSelectVisualLayer(layer.id)}
              className={`px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                activeVisualLayer === layer.id
                  ? 'bg-blue-500/20 border-blue-400 text-blue-300 font-bold shadow-sm'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200'
              }`}
            >
              {layer.label}
            </button>
          ))}
        </div>

        {/* Natural Progression Flow Indicator */}
        <div className="hidden lg:flex items-center gap-1 text-[10px] text-slate-400 font-mono tracking-tight">
          <Compass className="w-3 h-3 text-emerald-400 mr-0.5" />
          <span className="text-slate-300">visão geral</span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">arquitetura</span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">componente</span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">relações</span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">complexidade</span>
          <span className="text-slate-600">→</span>
          <span className="text-slate-300">histórico</span>
          <span className="text-slate-600">→</span>
          <span className="text-purple-300 font-semibold">análise (IA)</span>
        </div>
      </div>
    </header>
  );
};

