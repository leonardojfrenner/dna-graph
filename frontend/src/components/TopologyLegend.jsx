import React, { useState } from 'react';
import { Palette, X, ChevronDown, ChevronUp, Layers, Flame, GitBranch, ArrowUp, ArrowDown, Minus } from 'lucide-react';

/**
 * Universal Color & Level Legend for 2D (Cytoscape) and 3D (WebGL Three.js) topologies.
 * Helps developers understand the multi-scale color-coding across scopes:
 * - Macro: Regional Prisms & Vertical Levels (Y Floors)
 * - Meso: Directory / Component groups & Bridges
 * - Micro: Atomic Symbols (Routes, Functions, Classes, Tables, Components)
 * - Evolution: Git Churn, Hotspots & Commits
 */
export const TopologyLegend = ({
  currentScope = null,
  graphData = null,
  showHeatmap = true,
  defaultOpen = false,
  position = 'top-right'
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const isMicroScope = currentScope?.startsWith('file:') || currentScope?.startsWith('symbol:');
  const isCommitScope = currentScope?.startsWith('commit:');

  // Position classes - default to bottom-right above camera dock so it never collides with DetailsPanel
  const posClasses =
    position === 'bottom-left'
      ? 'absolute bottom-16 left-4 z-20'
      : position === 'top-left'
      ? 'absolute top-16 left-4 z-20'
      : 'absolute bottom-16 right-4 z-20';

  if (!isOpen) {
    return (
      <div className={posClasses}>
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-dark-950/90 hover:bg-dark-900 border border-white/10 text-slate-300 hover:text-white font-mono text-xs shadow-xl backdrop-blur-md transition-all hover:border-cyan-500/40 cursor-pointer active:scale-95 group"
          title="Abrir Legenda de Cores, Símbolos e Níveis Arquiteturais"
        >
          <Palette className="w-3.5 h-3.5 text-cyan-400 group-hover:rotate-12 transition-transform" />
          <span className="font-medium text-[11px] text-slate-300 group-hover:text-white">Legenda</span>
          <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-white" />
        </button>
      </div>
    );
  }

  return (
    <div className={`${posClasses} w-72 max-h-[70vh] flex flex-col rounded-2xl bg-dark-950/95 border border-white/10 backdrop-blur-xl shadow-2xl font-mono text-xs overflow-hidden z-30 animate-fadeIn`}>
      {/* Header */}
      <div className="p-2.5 border-b border-white/10 flex items-center justify-between bg-white/[0.02] flex-shrink-0">
        <div className="flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-semibold text-[11px] text-white tracking-wider uppercase">Cores & Níveis</span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          title="Minimizar legenda"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="p-3 space-y-3 overflow-y-auto max-h-[calc(70vh-45px)] pr-2">
        {/* 1. Símbolos Atômicos (Micro Scope) */}
        <div className={`p-2 rounded-xl border transition-all ${
          isMicroScope
            ? 'bg-blue-950/30 border-blue-500/40 shadow-sm shadow-blue-500/20'
            : 'bg-white/[0.02] border-white/5'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <span>Símbolos no Prisma</span>
            </span>
            {isMicroScope && (
              <span className="text-[9px] bg-blue-500/20 text-blue-300 px-1.5 py-0.2 rounded border border-blue-500/30">
                Ativo
              </span>
            )}
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#c084fc] shadow-[0_0_8px_#c084fc]" />
                Rota / Endpoint
              </span>
              <span className="text-[10px] text-purple-400 font-semibold">routes</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
                Função / Método
              </span>
              <span className="text-[10px] text-sky-400 font-semibold">methods</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] shadow-[0_0_8px_#10b981]" />
                Classe / Interface
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold">classes</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b] shadow-[0_0_8px_#f59e0b]" />
                Tabela / Model
              </span>
              <span className="text-[10px] text-amber-400 font-semibold">tables</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ec4899] shadow-[0_0_8px_#ec4899]" />
                Componente UI
              </span>
              <span className="text-[10px] text-pink-400 font-semibold">views</span>
            </div>
          </div>
        </div>

        {/* 2. Andares Verticais do Prisma (Níveis Y) */}
        <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
          <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block mb-2">
            Andares Verticais do Prisma (Y)
          </span>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/30 flex-shrink-0 font-mono">
                L1 (Topo)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-white block">Entrada & Telas (+110)</span>
                <span className="text-slate-400 text-[9px]">Rotas, Controllers, Views e Entry Points</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 flex-shrink-0 font-mono">
                L2 (Meio)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-white block">Services & Regras (0)</span>
                <span className="text-slate-400 text-[9px]">Lógica de Negócio, Handlers e Domínio</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 flex-shrink-0 font-mono">
                L3 (Base)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-white block">Dados & Persistência (-110)</span>
                <span className="text-slate-400 text-[9px]">Models, Tabelas de Banco, Migrations</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-300 pt-1 border-t border-white/5">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-bold border border-slate-700 flex-shrink-0 font-mono">
                Neutro
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-slate-300 block">Não Classificado (0)</span>
                <span className="text-slate-500 text-[9px]">Sem classificação forçada; plano central</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Evolução Git & Calor de Churn */}
        <div className={`p-2.5 rounded-xl border transition-all ${
          isCommitScope
            ? 'bg-purple-950/30 border-purple-500/40 shadow-sm shadow-purple-500/20'
            : 'bg-white/5 border-white/5'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="w-3 h-3 text-orange-400" />
              <span>Evolução & Manutenção</span>
            </span>
            {isCommitScope && (
              <span className="text-[9px] bg-purple-500/20 text-purple-300 px-1.5 py-0.2 rounded border border-purple-500/30">
                Commit Ativo
              </span>
            )}
          </div>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#a855f7] shadow-[0_0_8px_#a855f7]" />
                Commit Git (Ápice / Órbita)
              </span>
              <span className="text-purple-300 font-mono">nave-mãe</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] shadow-[0_0_8px_#ef4444]" />
                Hotspot Crítico
              </span>
              <span className="text-rose-400 font-bold">risco max</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f97316] shadow-[0_0_8px_#f97316]" />
                Alto Churn de Linhas
              </span>
              <span className="text-orange-400 font-bold">frequente</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#94a3b8] shadow-[0_0_8px_#94a3b8]" />
                Ponte Inter-Região
              </span>
              <span className="text-slate-400">bridge</span>
            </div>
          </div>
        </div>

        {/* 4. Evidência & Confiança das Conexões */}
        <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
          <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider block mb-2">
            Níveis de Confiança das Arestas
          </span>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
                Nível 1: Confirmada
              </span>
              <span className="text-slate-400 text-[9px]">Resolução AST</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-indigo-300">
                <span className="w-3 h-0.5 bg-indigo-400 inline-block" />
                Nível 2: Inferida
              </span>
              <span className="text-slate-400 text-[9px]">Convenções</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-amber-300">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                Nível 3: Potencial
              </span>
              <span className="text-slate-400 text-[9px]">Git Co-commits</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-orange-300">
                <span className="w-3 h-0.5 bg-orange-400 inline-block" />
                Nível 4: Incerteza
              </span>
              <span className="text-slate-400 text-[9px]">Dinâmico / eval</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
