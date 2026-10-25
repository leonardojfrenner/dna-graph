import React, { useState } from 'react';
import {
  Search,
  RefreshCw,
  Maximize2,
  Filter,
  Layers,
  PanelLeftOpen,
  PanelRight,
  Sparkles,
  GitCommit,
  ShieldAlert,
  Activity,
  X
} from 'lucide-react';

export const QUESTION_LENSES = [
  { id: 'structure', label: 'Estrutura', icon: '🏢', title: 'Topologia física de componentes e código' },
  { id: 'data_flow', label: 'Fluxo Dados', icon: '🌊', title: 'Trajetória profunda de variáveis, parâmetros e DTOs' },
  { id: 'git', label: 'Evolução Git', icon: '🌿', title: 'Hotspots, churn de commits e acoplamento temporal' },
  { id: 'risk', label: 'Risco & Blast', icon: '💥', title: 'Raio de impacto potencial de alterações' }
];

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
  viewMode = '3d',
  onViewModeChange,
  activeLens = 'structure',
  onActiveLensChange,
  availableEntities = [],
  onSelectEntity,
  activeEntity = null,
  onClearActiveEntity
}) => {
  const [showEntityDropdown, setShowEntityDropdown] = useState(false);

  // Dynamic placeholder based on active question lens
  const getSearchPlaceholder = () => {
    switch (activeLens) {
      case 'data_flow':
        return activeEntity ? `FOCANDO: ${activeEntity}...` : 'BUSCAR VARIÁVEL / DTO (ex: fluxo:InspectionDTO)...';
      case 'git':
        return 'BUSCAR COMMIT / AUTOR (ex: commit:9210747d)...';
      case 'risk':
        return 'BUSCAR IMPACTO (ex: impacto:DamageService)...';
      default:
        return 'BUSCAR NO PROJETO...';
    }
  };

  return (
    <header className="h-16 bg-dark-950 border-b border-white/10 px-5 flex items-center justify-between gap-3 glass-panel z-10 box-border">
      {/* Left side: Sidebar Toggle & Active Base Title */}
      <div className="flex items-center gap-2.5 flex-shrink-0">
        {isSidebarCollapsed && (
          <button
            onClick={onToggleSidebar}
            title="Expandir Sidebar"
            className="p-1.5 rounded-lg bg-white/5 border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        <h2 className="font-semibold text-xs text-slate-100 font-mono tracking-wide flex items-center gap-2 uppercase">
          <span>{currentDb ? currentDb.title : 'Selecione uma base'}</span>
        </h2>
        {currentDb && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-400">
            {currentDb.filename}
          </span>
        )}
      </div>

      {/* Center: Question-Driven Lenses Selector & 2D/3D Perspective Toggle */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-dark-900 border border-white/10 shadow-inner">
          {QUESTION_LENSES.map((lens) => {
            const isActive = activeLens === lens.id;
            return (
              <button
                key={lens.id}
                onClick={() => onActiveLensChange && onActiveLensChange(lens.id)}
                title={lens.title}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                  isActive
                    ? lens.id === 'data_flow'
                      ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-500/20'
                      : lens.id === 'git'
                      ? 'bg-purple-500/25 text-purple-300 border border-purple-500/50 shadow-sm shadow-purple-500/20'
                      : lens.id === 'risk'
                      ? 'bg-rose-500/25 text-rose-300 border border-rose-500/50 shadow-sm shadow-rose-500/20'
                      : 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 shadow-sm shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{lens.icon}</span>
                <span className="text-[11px] uppercase tracking-wider">{lens.label}</span>
              </button>
            );
          })}
        </div>

        {/* View Mode Toggle: 2D Tático vs 3D Tensor */}
        <div className="flex items-center p-0.5 rounded-xl bg-dark-900 border border-white/15 shadow-inner">
          <button
            onClick={() => onViewModeChange && onViewModeChange('2d')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              viewMode === '2d'
                ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-500/20'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
            title="Alternar para visualização 2D plana tática (Cytoscape)"
          >
            <span>🗺️</span>
            <span>2D</span>
          </button>
          <button
            onClick={() => onViewModeChange && onViewModeChange('3d')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
              viewMode === '3d'
                ? 'bg-purple-500/30 text-purple-200 border border-purple-500/60 shadow-sm shadow-purple-500/30'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
            title="Alternar para visualização 3D espacial de tensores e territórios (Three.js WebGL)"
          >
            <span>🌐</span>
            <span>3D Tensor</span>
          </button>
        </div>
      </div>

      {/* Right side: Search / Omnibox, Filters & Actions */}
      <div className="flex items-center gap-2.5 flex-shrink-0">
        {/* Omnibox search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => activeLens === 'data_flow' && setShowEntityDropdown(true)}
            placeholder={getSearchPlaceholder()}
            className={`pl-8 pr-7 py-1.5 w-64 bg-dark-900 border rounded-lg text-xs font-mono tracking-wider text-slate-200 placeholder-slate-500 focus:outline-none transition-all ${
              activeLens === 'data_flow'
                ? 'border-cyan-500/40 focus:border-cyan-400'
                : 'border-white/10 focus:border-slate-400'
            }`}
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          )}

          {/* Quick Dropdown for Data Flow Entities when in data_flow lens */}
          {activeLens === 'data_flow' && showEntityDropdown && availableEntities.length > 0 && (
            <div
              className="absolute top-full left-0 mt-1.5 w-72 max-h-56 overflow-y-auto bg-dark-950/95 border border-cyan-500/30 rounded-xl shadow-2xl z-50 p-1.5 backdrop-blur-xl"
              onMouseLeave={() => setShowEntityDropdown(false)}
            >
              <div className="flex items-center justify-between px-2 py-1 border-b border-white/10 text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                <span>Variáveis & DTOs ({availableEntities.length})</span>
                <span className="text-slate-500">Selecione para fatiar</span>
              </div>
              {availableEntities
                .filter((e) => !searchQuery || e.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .slice(0, 15)
                .map((ent, idx) => (
                  <button
                    key={`${ent.name}_${idx}`}
                    onClick={() => {
                      onSelectEntity && onSelectEntity(ent.name);
                      setShowEntityDropdown(false);
                      onSearchChange(`fluxo:${ent.name}`);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-cyan-500/20 text-slate-200 hover:text-cyan-300 font-mono text-xs flex items-center justify-between transition-colors group cursor-pointer"
                  >
                    <span className="truncate font-semibold">{ent.name}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/5 text-slate-400 group-hover:text-cyan-300">
                      {ent.origin_symbol_name ? `${ent.origin_symbol_name}` : ent.entity_kind || 'dado'}
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Active Entity Reset Chip */}
        {activeEntity && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-mono text-[11px] animate-fade-in">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></span>
            <span className="font-bold truncate max-w-[100px]">{activeEntity}</span>
            {onClearActiveEntity && (
              <button
                onClick={onClearActiveEntity}
                title="Desativar Spotlight Tensorial"
                className="hover:text-white ml-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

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



        {/* Actions */}
        <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
          <button
            onClick={onResetZoom}
            title="Centralizar Grafo e Resetar Filtros"
            className="p-1.5 rounded-lg bg-white/5 border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {onToggleDetailsPanel && (
            <button
              onClick={onToggleDetailsPanel}
              title={isDetailsPanelCollapsed ? "Expandir Painel de Detalhes & Visão Geral" : "Minimizar Painel de Detalhes"}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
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
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors text-xs font-medium font-mono uppercase tracking-wider disabled:opacity-50 silver-border-glow cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Reprocessar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
