import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  RefreshCw,
  Layers,
  Brain,
  GitCommit,
  Activity,
  FolderGit2,
  ChevronDown,
  Link2,
  Trash2,
  ArrowRight,
  CheckCircle2,
  Clock,
  PanelRight,
  Sparkles,
  X,
  Crosshair,
  Settings,
  KeyRound,
  Terminal,
  SlidersHorizontal
} from 'lucide-react';
import {
  requestConfigureApiKey,
  requestClearApiKey,
  requestOpenVsCodeSettings,
  requestShowMotorLogs,
  requestReindexFromVsCode
} from '../services/vscodeBridge';

export const INVESTIGATION_MODES = [
  {
    id: 'structure',
    label: 'Arquitetura',
    Icon: Layers,
    accent: 'slate',
    title: 'Explorar a topologia e estrutura de componentes e arquivos do software'
  },
  {
    id: 'git',
    label: 'Git',
    Icon: GitCommit,
    accent: 'slate',
    title: 'Visualizar evolução, histórico e métricas de manutenção do Git'
  }
];

// Keep alias for backward compatibility
export const QUESTION_LENSES = INVESTIGATION_MODES;

export const Header = ({
  currentDb,
  databases = [],
  onSelectDb,
  onDeleteDb,
  currentProjectPath = '',
  onLinkProject,
  onScanAndIndex,
  searchQuery,
  onSearchChange,
  onReprocess,
  isProcessing,
  isDetailsPanelCollapsed = true,
  onToggleDetailsPanel,
  activeLens = 'structure',
  onActiveLensChange,
  availableEntities = [],
  onSelectEntity,
  activeEntity = null,
  onClearActiveEntity,
  graphNodes = [],
  onSelectNode,
  selectedNode = null,
  isElysCardOpen = false,
  onToggleElysCard,
  isVsCodeMode = false,
  followModeEnabled = true,
  followBehavior = 'focus',
  onToggleFollowMode,
  onToggleFollowBehavior,
  hasApiKey = false
}) => {
  const [showProjectPopover, setShowProjectPopover] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showSettingsPopover, setShowSettingsPopover] = useState(false);
  const [inputPath, setInputPath] = useState(currentProjectPath || '');
  const popoverRef = useRef(null);
  const searchRef = useRef(null);
  const settingsRef = useRef(null);

  useEffect(() => {
    if (currentProjectPath) {
      setInputPath(currentProjectPath);
    }
  }, [currentProjectPath]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setShowProjectPopover(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setShowSettingsPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLinkSubmit = (e) => {
    e.preventDefault();
    if (inputPath.trim() && onLinkProject) {
      onLinkProject(inputPath.trim());
      setShowProjectPopover(false);
    }
  };

  const getSearchPlaceholder = () => {
    switch (activeLens) {
      case 'data_flow':
        return activeEntity ? `Focando: ${activeEntity}` : 'Buscar variável, DTO ou componente...';
      case 'git':
        return 'Buscar arquivo ou componente na evolução Git...';
      case 'mind':
        return 'Buscar região, conceito ou componente...';
      default:
        return 'Buscar arquivo, classe ou componente...';
    }
  };

  // Matching nodes for quick jump in search
  const matchingNodes = React.useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 1) return [];
    const q = searchQuery.toLowerCase().trim();
    return (graphNodes || [])
      .filter((n) => (n.name || '').toLowerCase().includes(q) || (n.id || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [graphNodes, searchQuery]);

  // Matching entities for data flow
  const matchingEntities = React.useMemo(() => {
    if (activeLens !== 'data_flow' && (!searchQuery || searchQuery.trim().length < 2)) return [];
    const q = (searchQuery || '').toLowerCase().replace(/^fluxo:/, '').trim();
    return (availableEntities || [])
      .filter((e) => !q || (e.name || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [availableEntities, searchQuery, activeLens]);

  return (
    <header className="h-13 bg-dark-950/90 border-b border-white/10 px-4 flex items-center justify-between gap-3 backdrop-blur-xl z-30 box-border select-none">
      {/* Left: Brand Identity + Contextual Project Selector Popover */}
      <div className="flex items-center gap-2.5 flex-shrink-0 relative" ref={popoverRef}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shadow-sm">
            <Brain className="w-4 h-4" />
          </div>
          <span className="font-bold text-xs tracking-wider font-mono uppercase text-white hidden sm:inline">
            DNA Graph
          </span>
        </div>

        <div className="h-4 w-px bg-white/10" />

        {/* Project Switcher Trigger (Replaces permanent 320px left sidebar) */}
        <button
          onClick={() => setShowProjectPopover((prev) => !prev)}
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
            showProjectPopover
              ? 'bg-white/10 border-cyan-400/50 text-white shadow-lg'
              : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-200'
          }`}
          title="Gerenciar repositório vinculado ou sincronizar projeto"
        >
          <FolderGit2 className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-semibold truncate max-w-[160px]">
            {currentDb ? currentDb.title : 'Vincular Projeto'}
          </span>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showProjectPopover ? 'rotate-180' : ''}`} />
        </button>

        {/* Project Management Popover */}
        {showProjectPopover && (
          <div className="absolute top-full left-0 mt-2 w-96 rounded-2xl bg-dark-950/95 border border-white/15 shadow-2xl backdrop-blur-2xl p-4 z-50 animate-fade-in">
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-white">
                <FolderGit2 className="w-4 h-4 text-cyan-400" />
                <span>Repositório do Projeto</span>
              </div>
              <button
                onClick={() => setShowProjectPopover(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Link New Project Path */}
            <form onSubmit={handleLinkSubmit} className="space-y-2 mb-3">
              <label className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
                Caminho local do código-fonte
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={inputPath}
                  onChange={(e) => setInputPath(e.target.value)}
                  placeholder="Ex: C:\projetos\meu-sistema"
                  className="w-full pl-8 pr-9 py-2 bg-dark-900 border border-white/10 rounded-xl text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
                />
                <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
                <button
                  type="submit"
                  disabled={isProcessing || !inputPath.trim()}
                  title="Vincular caminho"
                  className="absolute right-1.5 p-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {/* Sync AST + Git + Mente DNA Button */}
            {currentProjectPath && (
              <div className="mb-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowProjectPopover(false);
                    if (onScanAndIndex) onScanAndIndex();
                  }}
                  disabled={isProcessing}
                  className="w-full py-2 px-3 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white rounded-xl text-xs font-mono font-semibold flex items-center justify-center gap-2 shadow-lg shadow-cyan-950/50 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                  <span>Sincronizar Código, Git & ELYS</span>
                </button>
              </div>
            )}

            {/* Linked Projects List */}
            {databases.length > 0 && (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pt-2 border-t border-white/10">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
                  Projetos Registrados ({databases.length})
                </span>
                {databases.map((db) => {
                  const isSelected = currentDb?.id === db.id;
                  const isProcessed = db.status === 'processed';
                  return (
                    <div
                      key={db.id}
                      onClick={() => {
                        if (onSelectDb) onSelectDb(db.id);
                        setShowProjectPopover(false);
                      }}
                      className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-cyan-500/10 border-cyan-500/40 text-white'
                          : 'bg-white/[0.02] border-white/5 hover:bg-white/5 text-slate-300'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${isProcessed ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                          <span className="text-xs font-mono font-semibold truncate">{db.title}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5 pl-4">
                          {isProcessed ? `${db.node_count} componentes mapeados` : 'Aguardando sincronização'}
                        </div>
                      </div>

                      {onDeleteDb && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Deseja limpar o cache do projeto '${db.title}'?`)) {
                              onDeleteDb(db.id);
                            }
                          }}
                          title="Limpar cache deste projeto"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Center: Unified 4 Investigation Modes (Single source of visual mode truth) */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/[0.03] border border-white/10">
        {INVESTIGATION_MODES.map((mode) => {
          const isActive = activeLens === mode.id;
          const Icon = mode.Icon;

          return (
            <button
              key={mode.id}
              onClick={() => onActiveLensChange && onActiveLensChange(mode.id)}
              title={mode.title}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-medium border transition-all cursor-pointer ${
                isActive
                  ? 'bg-slate-800 text-slate-100 border-slate-700 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-slate-200' : 'text-slate-500'}`} />
              <span className="text-[11px] tracking-wide">{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Unified Search + Sync + Contextual Inspector Toggle */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Search Input with Instant Jump Dropdown */}
        <div className="relative" ref={searchRef}>
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setShowSearchDropdown(true);
            }}
            onFocus={() => setShowSearchDropdown(true)}
            placeholder={getSearchPlaceholder()}
            className="pl-8 pr-7 py-1.5 w-60 lg:w-72 bg-dark-900/90 border border-white/10 focus:border-cyan-400/50 rounded-xl text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => {
                onSearchChange('');
                setShowSearchDropdown(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}

          {/* Contextual Search Results Dropdown */}
          {showSearchDropdown && (matchingNodes.length > 0 || matchingEntities.length > 0) && (
            <div className="absolute top-full right-0 mt-1.5 w-80 max-h-72 overflow-y-auto bg-dark-950/95 border border-white/15 rounded-2xl shadow-2xl z-50 p-2 backdrop-blur-2xl space-y-2">
              {matchingNodes.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                    Elementos da Arquitetura ({matchingNodes.length})
                  </div>
                  {matchingNodes.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        if (onSelectNode) onSelectNode(n);
                        setShowSearchDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-slate-200 font-mono text-xs flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="truncate font-medium">{n.name || n.id}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 ml-2 flex-shrink-0">
                        {n.region || n.type || 'nó'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchingEntities.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-mono text-emerald-400 uppercase tracking-wider border-t border-white/10 pt-1.5">
                    Fluxo de Dados / DTOs ({matchingEntities.length})
                  </div>
                  {matchingEntities.map((ent, idx) => (
                    <button
                      key={`${ent.name}_${idx}`}
                      onClick={() => {
                        if (onSelectEntity) onSelectEntity(ent.name);
                        setShowSearchDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-emerald-500/15 text-slate-200 hover:text-emerald-200 font-mono text-xs flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="truncate font-semibold">{ent.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 ml-2 flex-shrink-0">
                        Rastrear Fluxo
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Active Data Flow Chip */}
        {activeEntity && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-mono text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-semibold truncate max-w-[110px]">{activeEntity}</span>
            {onClearActiveEntity && (
              <button
                onClick={onClearActiveEntity}
                title="Limpar rastreamento de fluxo"
                className="hover:text-white ml-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* VS Code Follow Mode Toggle (Editor -> 3D Teleport) */}
        {isVsCodeMode && (
          <div className="flex items-center rounded-xl bg-white/[0.04] border border-white/10 p-0.5">
            <button
              onClick={onToggleFollowMode}
              title={
                followModeEnabled
                  ? 'Seguir Editor (ATIVADO): clicar em um arquivo no VS Code teletransporta a câmera 3D até ele'
                  : 'Seguir Editor (DESATIVADO): clique para reativar o teletransporte automático'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium transition-all cursor-pointer ${
                followModeEnabled
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Crosshair className={`w-3.5 h-3.5 ${followModeEnabled ? 'text-cyan-300' : 'text-slate-500'}`} />
              <span>Seguir</span>
            </button>
            {followModeEnabled && (
              <button
                onClick={onToggleFollowBehavior}
                title={
                  followBehavior === 'micro'
                    ? 'Modo Micro: ao clicar em um arquivo no VS Code, mergulha automaticamente nos símbolos internos'
                    : 'Modo Foco: ao clicar em um arquivo no VS Code, voa a câmera até o arquivo no território'
                }
                className="px-2 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {followBehavior === 'micro' ? 'Micro' : 'Foco'}
              </button>
            )}
          </div>
        )}

        {/* Sync Button */}
        <button
          onClick={onScanAndIndex || onReprocess}
          disabled={isProcessing}
          title="Sincronizar código-fonte, histórico Git e ELYS"
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin text-cyan-400' : ''}`} />
        </button>

        {/* Discreet VS Code Extension Settings Gear */}
        {isVsCodeMode && (
          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => setShowSettingsPopover((prev) => !prev)}
              title="Configurações da Extensão DNA Graph"
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                showSettingsPopover
                  ? 'bg-white/10 border-white/25 text-white'
                  : 'bg-white/[0.03] hover:bg-white/10 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            {showSettingsPopover && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-slate-950/95 border border-white/15 shadow-2xl backdrop-blur-2xl p-2 z-50 font-mono text-xs text-slate-200">
                <div className="px-2.5 py-1.5 text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10 mb-1.5 flex items-center justify-between">
                  <span>Configurações • VS Code</span>
                  <span className={`w-1.5 h-1.5 rounded-full ${hasApiKey ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                </div>

                {/* Chave API da ELYS */}
                <button
                  onClick={() => {
                    requestConfigureApiKey();
                    setShowSettingsPopover(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Chave API (ELYS)</span>
                  </span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${hasApiKey ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                    {hasApiKey ? 'Ativa' : 'Configurar'}
                  </span>
                </button>

                {hasApiKey && (
                  <button
                    onClick={() => {
                      requestClearApiKey();
                      setShowSettingsPopover(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-rose-500/15 text-rose-300 transition-colors flex items-center gap-2 cursor-pointer text-[11px]"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remover chave salva</span>
                  </button>
                )}

                <div className="my-1.5 border-t border-white/10" />

                {/* Reindexar Workspace */}
                <button
                  onClick={() => {
                    requestReindexFromVsCode();
                    setShowSettingsPopover(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition-colors flex items-center gap-2 text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Reindexar Workspace</span>
                </button>

                {/* Ver Logs do Motor */}
                <button
                  onClick={() => {
                    requestShowMotorLogs();
                    setShowSettingsPopover(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition-colors flex items-center gap-2 text-slate-200 cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ver Logs do Motor</span>
                </button>

                {/* Abrir aba nativa de Settings do VS Code */}
                <button
                  onClick={() => {
                    requestOpenVsCodeSettings();
                    setShowSettingsPopover(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition-colors flex items-center gap-2 text-slate-300 hover:text-white cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <span>Preferências do VS Code...</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
