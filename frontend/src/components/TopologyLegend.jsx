import React, { useState } from 'react';
import {
  Palette,
  X,
  ChevronDown,
  Layers,
  Flame,
  GitBranch,
  Box,
  FileCode,
  Network
} from 'lucide-react';

/**
 * Universal Color & Level Legend for 3D Software Topology (DNA Graph).
 * 
 * Atualizado e alinhado com a ontologia determinística do sistema:
 * 1. Topologia & Símbolos (Prismas, Arquivos, Rotas, Classes, Funções, Tabelas, Views)
 * 2. Andares Verticais do Prisma (Y) (Entrada/Telas, Regras/Services, Dados/Tabelas)
 * 3. Evolução Git & Hotspots (Commits orbitais, Churn e Co-commits)
 * 4. Confiança das Conexões (AST, Inferida, Temporal)
 * 
 * Estilo 100% sóbrio e discreto em tons dark slate, sem saturação excessiva.
 */
export const TopologyLegend = ({
  currentScope = null,
  graphData = null,
  showHeatmap = true,
  defaultOpen = false,
  position = 'bottom-right',
  isDetailsPanelOpen = false
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const isMicroScope = currentScope?.startsWith('file:') || currentScope?.startsWith('symbol:');
  const isCommitScope = currentScope?.startsWith('commit:');

  // Ajuste dinâmico de posição para não colidir com o painel lateral quando aberto
  const posClasses =
    position === 'bottom-left'
      ? 'absolute bottom-16 left-4 z-20'
      : position === 'top-left'
      ? 'absolute top-16 left-4 z-20'
      : 'absolute bottom-16 z-20 transition-all duration-300';

  const dynamicStyle = position === 'bottom-right'
    ? { right: isDetailsPanelOpen ? '25rem' : '1rem' }
    : {};

  if (!isOpen) {
    return (
      <div className={posClasses} style={dynamicStyle}>
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-800 text-slate-300 hover:text-white font-mono text-xs shadow-xl backdrop-blur-md transition-all cursor-pointer active:scale-95 group"
          title="Visualizar legenda de cores, símbolos e níveis arquiteturais"
        >
          <Palette className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-200 transition-colors" />
          <span className="font-medium text-[11px] text-slate-300 group-hover:text-white">Legenda</span>
          <ChevronDown className="w-3 h-3 text-slate-500 group-hover:text-slate-300" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`${posClasses} w-80 max-h-[72vh] flex flex-col rounded-2xl bg-slate-950/95 border border-slate-800 backdrop-blur-xl shadow-2xl font-mono text-xs overflow-hidden z-30 animate-fadeIn`}
      style={dynamicStyle}
    >
      {/* Header */}
      <div className="p-2.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/40 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-[11px] text-slate-200 tracking-wider uppercase">
            Legenda Arquitetural
          </span>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Minimizar legenda"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="p-3 space-y-3 overflow-y-auto max-h-[calc(72vh-45px)] pr-2 text-slate-300">
        {/* 1. Elementos da Topologia & Símbolos */}
        <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Box className="w-3 h-3 text-slate-400" />
              <span>Elementos & Símbolos</span>
            </span>
            {isMicroScope && (
              <span className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.2 rounded border border-slate-700">
                Escopo Atômico
              </span>
            )}
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-700 border border-slate-600" />
                Diretório / Módulo
              </span>
              <span className="text-[10px] text-slate-500 font-mono">prisma</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                Arquivo de Código
              </span>
              <span className="text-[10px] text-slate-500 font-mono">file</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#c084fc]" />
                Rota / Endpoint
              </span>
              <span className="text-[10px] text-purple-400/90 font-mono">route</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
                Classe / Serviço
              </span>
              <span className="text-[10px] text-emerald-400/90 font-mono">class</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                Função / Método
              </span>
              <span className="text-[10px] text-sky-400/90 font-mono">function</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
                Tabela / Model
              </span>
              <span className="text-[10px] text-amber-400/90 font-mono">table</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ec4899]" />
                Componente UI / Blade
              </span>
              <span className="text-[10px] text-pink-400/90 font-mono">view</span>
            </div>
          </div>
        </div>

        {/* 2. Andares Verticais do Prisma (Y) */}
        <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
            <Layers className="w-3 h-3 text-slate-400" />
            <span>Andares Verticais do Prisma (Y)</span>
          </span>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold border border-slate-700 flex-shrink-0 font-mono">
                L1 (+110)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-slate-200 block">Entrada & Telas</span>
                <span className="text-slate-400 text-[9px]">Rotas, Controllers, Views e Entry Points</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold border border-slate-700 flex-shrink-0 font-mono">
                L2 (0)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-slate-200 block">Services & Regras</span>
                <span className="text-slate-400 text-[9px]">Lógica de Negócio, Handlers e Domínio</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold border border-slate-700 flex-shrink-0 font-mono">
                L3 (-110)
              </span>
              <div className="min-w-0">
                <span className="font-semibold text-slate-200 block">Dados & Persistência</span>
                <span className="text-slate-400 text-[9px]">Models, Tabelas de Banco e Migrações</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Evolução Git & Calor de Churn */}
        <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="w-3 h-3 text-slate-400" />
              <span>Evolução & Manutenção Git</span>
            </span>
            {isCommitScope && (
              <span className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.2 rounded border border-slate-700">
                Commit em Foco
              </span>
            )}
          </div>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#a855f7]" />
                Commit Git (Órbita)
              </span>
              <span className="text-slate-400 font-mono">commit</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
                Hotspot Crítico
              </span>
              <span className="text-rose-400/90 font-medium">alto churn</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />
                Alta Frequência
              </span>
              <span className="text-amber-400/90 font-medium">frequente</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-300">
                <span className="w-2.5 h-0.5 bg-slate-500 inline-block border-b border-dashed border-slate-400" />
                Co-commits
              </span>
              <span className="text-slate-500 font-mono">alterados juntos</span>
            </div>
          </div>
        </div>

        {/* 4. Confiança & Tipos de Conexões */}
        <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
            <Network className="w-3 h-3 text-slate-400" />
            <span>Níveis de Confiança das Arestas</span>
          </span>
          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-sky-400 inline-block" />
                Nível 1: Confirmada
              </span>
              <span className="text-slate-400 text-[9px]">Resolução AST</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-indigo-400 inline-block" />
                Nível 2: Inferida
              </span>
              <span className="text-slate-400 text-[9px]">Convenção / Rotas</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                Nível 3: Potencial
              </span>
              <span className="text-slate-400 text-[9px]">Acoplamento Git</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-3 h-0.5 bg-rose-400 inline-block" />
                Inter-Região
              </span>
              <span className="text-slate-400 text-[9px]">Ponte Externa</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
