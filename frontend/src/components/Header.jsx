import React from 'react';
import { Search, RefreshCw, Maximize2, Filter, Layers, PanelLeftOpen, PanelRight } from 'lucide-react';

export const Header = ({
  currentDb,
  searchQuery,
  onSearchChange,
  filterStatus,
  onFilterStatusChange,
  filterLevel,
  onFilterLevelChange,
  onResetZoom,
  onReprocess,
  isProcessing,
  isSidebarCollapsed,
  onToggleSidebar,
  isDetailsPanelCollapsed = false,
  onToggleDetailsPanel,
  viewMode = '2d',
  onViewModeChange
}) => {
  return (
    <header className="h-16 bg-dark-950 border-b border-white/10 px-6 flex items-center justify-between gap-4 glass-panel z-10">
      {/* Left side: Sidebar Toggle & Active Base Title */}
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
          <span>{currentDb ? currentDb.title : 'Selecione uma base'}</span>
        </h2>
        {currentDb && (
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-400">
            {currentDb.filename}
          </span>
        )}
      </div>

      {/* Right side: Search, Filters, Actions */}
      <div className="flex items-center gap-3">
        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="BUSCAR NO PROJETO..."
            className="pl-9 pr-4 py-1.5 w-60 bg-dark-900 border border-white/10 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-400 transition-colors font-mono tracking-wider"
          />
        </div>

        {/* Level filter */}
        <div className="flex items-center gap-1 bg-dark-900 p-1 border border-white/10 rounded-lg text-xs font-mono text-slate-400">
          <Layers className="w-3.5 h-3.5 ml-1 text-slate-400" />
          <select
            value={filterLevel}
            onChange={(e) => onFilterLevelChange(e.target.value)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer pr-1 uppercase"
          >
            <option value="all" className="bg-dark-950 text-slate-200">Todos os Níveis</option>
            <option value="macro" className="bg-dark-950 text-slate-200">Macro (Níveis 0-1)</option>
            <option value="micro" className="bg-dark-950 text-slate-200">Micro (Níveis 2-3)</option>
          </select>
        </div>

        {/* Status filter dropdown */}
        <div className="flex items-center gap-1 bg-dark-900 p-1 border border-white/10 rounded-lg text-xs font-mono text-slate-400">
          <Filter className="w-3.5 h-3.5 ml-1 text-slate-400" />
          <select
            value={filterStatus}
            onChange={(e) => onFilterStatusChange(e.target.value)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer pr-1 uppercase"
          >
            <option value="all" className="bg-dark-950 text-slate-200">Todos os Status</option>
            <option value="completed" className="bg-dark-950 text-slate-200">Concluídos</option>
            <option value="in_progress" className="bg-dark-950 text-slate-200">Em Andamento</option>
            <option value="pending" className="bg-dark-950 text-slate-200">Pendentes</option>
            <option value="blocked" className="bg-dark-950 text-slate-200">Bloqueados</option>
          </select>
        </div>

        {/* View Mode Toggle: 2D Tático vs 3D Tensor */}
        <div className="flex items-center p-0.5 rounded-lg bg-dark-900 border border-white/10">
          <button
            onClick={() => onViewModeChange && onViewModeChange('2d')}
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-all cursor-pointer ${
              viewMode === '2d'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Alternar para visualização 2D plana tática (Cytoscape)"
          >
            🗺️ 2D
          </button>
          <button
            onClick={() => onViewModeChange && onViewModeChange('3d')}
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-all cursor-pointer ${
              viewMode === '3d'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Alternar para visualização 3D espacial de tensores e territórios (Three.js WebGL)"
          >
            🌐 3D Tensor
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
          <button
            onClick={onResetZoom}
            title="Centralizar Grafo"
            className="p-2 rounded-lg bg-white/5 border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {onToggleDetailsPanel && (
            <button
              onClick={onToggleDetailsPanel}
              title={isDetailsPanelCollapsed ? "Expandir Painel de Detalhes & Visão Geral" : "Minimizar Painel de Detalhes"}
              className={`p-2 rounded-lg border transition-all cursor-pointer ${
                isDetailsPanelCollapsed
                  ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/30 shadow-sm'
                  : 'bg-white/5 border-white/15 text-slate-300 hover:text-white hover:border-white/30'
              }`}
            >
              <PanelRight className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onReprocess}
            disabled={isProcessing}
            title="Reprocessar com GraphRAG LLM"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors text-xs font-medium font-mono uppercase tracking-wider disabled:opacity-50 silver-border-glow"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
            <span>Reprocessar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
