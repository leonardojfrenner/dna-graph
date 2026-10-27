import React, { useState, useMemo } from 'react';
import {
  Activity,
  Layers,
  Search,
  ArrowRight,
  Database,
  Code,
  FileCode,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Clock
} from 'lucide-react';

/**
 * Action badge styling mapping.
 */
const ACTION_BADGES = {
  declare: { label: 'DECLARAÇÃO', bg: 'bg-blue-500/20', text: 'text-blue-300', border: 'border-blue-500/40' },
  instantiate: { label: 'INSTANCIAÇÃO (NEW)', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40' },
  pass_arg: { label: 'PASSAGEM ARGUMENTO', bg: 'bg-cyan-500/20', text: 'text-cyan-300', border: 'border-cyan-500/40' },
  persist: { label: 'PERSISTÊNCIA ORM/DB', bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-500/40' },
  return: { label: 'RETORNO', bg: 'bg-purple-500/20', text: 'text-purple-300', border: 'border-purple-500/40' },
  mutate: { label: 'TRANSFORMAÇÃO', bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/40' }
};

export const TensorFlowPanel = ({
  availableEntities = [],
  activeEntity = null,
  flowEvents = [],
  isLoadingFlow = false,
  onSelectEntity,
  onClearActiveEntity,
  onSelectNode,
  onInspectNode
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedKind, setSelectedKind] = useState('all');

  // Filter entities by kind and search query
  const filteredEntities = useMemo(() => {
    return availableEntities.filter((ent) => {
      if (selectedKind !== 'all' && ent.entity_kind !== selectedKind) return false;
      if (searchTerm && !ent.name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [availableEntities, searchTerm, selectedKind]);

  // If an entity is active, render its sequential Life Cycle Timeline
  if (activeEntity) {
    return (
      <div className="flex flex-col gap-3 font-mono text-xs">
        {/* Active Entity Header */}
        <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300 animate-pulse" />
              Fatiamento Tensorial Ativo
            </span>
            <button
              onClick={onClearActiveEntity}
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              title="Voltar ao Catálogo de Entidades"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          </div>

          <h3 className="text-sm font-bold text-white break-all flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>{activeEntity}</span>
          </h3>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-cyan-500/20">
            <span>{flowEvents.length} eventos observados</span>
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] uppercase font-semibold">
              Spotlight Ativo
            </span>
          </div>
        </div>

        {/* Life Cycle Timeline Events */}
        {isLoadingFlow ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            <Activity className="w-5 h-5 mx-auto mb-2 animate-spin text-cyan-400" />
            <span>Fatiando tensor de dados no SQLite...</span>
          </div>
        ) : flowEvents.length === 0 ? (
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-center text-slate-400 text-xs">
            <span>Nenhum evento registrado no tensor para esta entidade.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-1">
              Trajetória Quântica do Dado:
            </div>

            <div className="relative pl-4 flex flex-col gap-3 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-cyan-500/30">
              {flowEvents.map((evt, idx) => {
                const badge = ACTION_BADGES[evt.action] || {
                  label: evt.action.toUpperCase(),
                  bg: 'bg-slate-500/20',
                  text: 'text-slate-300',
                  border: 'border-slate-500/40'
                };

                const isDirectEvidence = Boolean(evt.source_line);

                return (
                  <div
                    key={`flow_evt_${evt.id || idx}`}
                    className="relative p-2.5 rounded-xl bg-dark-900/90 border border-white/10 hover:border-cyan-500/40 transition-all group"
                  >
                    {/* Timeline bullet */}
                    <div className="absolute -left-[19px] top-3.5 w-2.5 h-2.5 rounded-full bg-cyan-400 border-2 border-dark-950 shadow-sm shadow-cyan-400/50" />

                    {/* Step number & Action Badge */}
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400">Passo {idx + 1}</span>
                      <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${badge.bg} ${badge.text} ${badge.border}`}>
                        {badge.label}
                      </span>
                    </div>

                    {/* Source Symbol & File */}
                    <div className="text-xs font-semibold text-slate-200 truncate" title={evt.source_symbol}>
                      {evt.source_symbol ? (
                        <span className="text-cyan-300">{evt.source_symbol}</span>
                      ) : (
                        <span className="text-slate-400">Escopo Geral</span>
                      )}
                    </div>

                    {evt.source_file && (
                      <div className="text-[10px] text-slate-400 truncate mt-0.5" title={evt.source_file}>
                        📁 {evt.source_file.split('/').slice(-2).join('/')}
                        {evt.source_line && <span className="text-slate-300">:{evt.source_line}</span>}
                      </div>
                    )}

                    {/* Target Symbol (if call or pass_arg) */}
                    {evt.target_symbol && (
                      <div className="mt-1.5 text-[10px] text-slate-300 flex items-center gap-1 bg-white/5 p-1 rounded">
                        <ArrowRight className="w-3 h-3 text-cyan-400 flex-shrink-0" />
                        <span className="truncate">Destino: <strong className="text-white">{evt.target_symbol}</strong></span>
                      </div>
                    )}

                    {/* Code Snippet (Observable Evidence) */}
                    {evt.code_snippet && (
                      <div className="mt-2 p-1.5 rounded bg-dark-950 border border-white/5 text-[10px] text-slate-300 font-mono break-all line-clamp-2">
                        <code>{evt.code_snippet}</code>
                      </div>
                    )}

                    {/* Actions: Locate in Graph */}
                    <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center justify-between">
                      <span className="text-[9px] text-emerald-400 flex items-center gap-1 font-sans">
                        <CheckCircle2 className="w-3 h-3" />
                        {isDirectEvidence ? 'Evidência Sintática AST' : 'Inferido'}
                      </span>

                      {evt.source_file && onSelectNode && (
                        <button
                          onClick={() => {
                            const targetNodeId = `file:${evt.source_file}`;
                            onSelectNode(targetNodeId);
                          }}
                          className="text-[10px] text-cyan-400 hover:text-white flex items-center gap-0.5 cursor-pointer font-bold"
                          title="Localizar arquivo no grafo 3D / 2D"
                        >
                          <span>Localizar</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Catalog View: List of all Available Data Entities
  return (
    <div className="flex flex-col gap-3 font-mono text-xs">
      <div className="p-3 rounded-xl bg-white/5 border border-white/10">
        <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase tracking-wider mb-1">
          <Activity className="w-4 h-4 text-cyan-400" />
          <span>Catálogo Quântico de Dados</span>
        </div>
        <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
          Selecione uma variável, DTO ou parâmetro para acionar o <strong>Modo Spotlight</strong> e iluminar sua rota pelo sistema.
        </p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filtrar entidades..."
          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Kind Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[10px]">
        {['all', 'dto', 'parameter', 'model', 'variable'].map((kind) => (
          <button
            key={kind}
            onClick={() => setSelectedKind(kind)}
            className={`px-2 py-0.5 rounded-md uppercase font-bold transition-colors cursor-pointer ${
              selectedKind === kind
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            {kind === 'all' ? 'Todos' : kind}
          </button>
        ))}
      </div>

      {/* Entity Cards List */}
      <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-1">
        {filteredEntities.length === 0 ? (
          <div className="py-6 text-center text-slate-400 text-xs">
            Nenhuma entidade encontrada para o filtro.
          </div>
        ) : (
          filteredEntities.slice(0, 40).map((ent, idx) => (
            <button
              key={`${ent.name}_${idx}`}
              onClick={() => onSelectEntity && onSelectEntity(ent.name)}
              className="w-full text-left p-2 rounded-xl bg-white/5 hover:bg-cyan-500/10 border border-white/5 hover:border-cyan-500/30 transition-all flex items-center justify-between group cursor-pointer"
            >
              <div className="min-w-0 pr-2">
                <div className="font-semibold text-slate-200 group-hover:text-cyan-300 truncate">
                  {ent.name}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {ent.origin_symbol_name ? (
                    <span>em <strong>{ent.origin_symbol_name}</strong></span>
                  ) : ent.origin_file_path ? (
                    <span>em {ent.origin_file_path.split('/').pop()}</span>
                  ) : (
                    <span>{ent.entity_kind || 'variável'}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 uppercase font-bold">
                  {ent.entity_kind || 'dado'}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-300 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
