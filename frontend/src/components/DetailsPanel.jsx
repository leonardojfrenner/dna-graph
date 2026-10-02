import React, { useState, useEffect } from 'react';
import { StatusBadge } from './StatusBadge';
import {
  X,
  Layers,
  CheckCircle2,
  Clock,
  Circle,
  AlertTriangle,
  GitCommit,
  ChevronRight,
  GitBranch,
  FileCode,
  AlertCircle,
  CheckCircle,
  Activity,
  Sparkles,
  Bot,
  TrendingUp,
  Target
} from 'lucide-react';
import { fetchNodeSubgraph, investigateNodeWithAgent } from '../services/api';

export const DetailsPanel = ({
  selectedNode,
  nodeDetails,
  graphStats,
  selectedDbId,
  onClose,
  onStatusChange,
  onSelectNode
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [subgraphData, setSubgraphData] = useState(null);
  const [isLoadingSub, setIsLoadingSub] = useState(false);

  // Agent State
  const [agentReport, setAgentReport] = useState(null);
  const [isAgentLoading, setIsAgentLoading] = useState(false);
  const [userQuestion, setUserQuestion] = useState('');

  useEffect(() => {
    if (!selectedNode || !selectedDbId) {
      setSubgraphData(null);
      setAgentReport(null);
      return;
    }

    const loadSubgraph = async () => {
      setIsLoadingSub(true);
      try {
        const sub = await fetchNodeSubgraph(selectedDbId, selectedNode.id);
        setSubgraphData(sub);
      } catch (err) {
        setSubgraphData(null);
      } finally {
        setIsLoadingSub(false);
      }
    };

    loadSubgraph();
    setActiveTab('overview');
    setAgentReport(null);
    setUserQuestion('');
  }, [selectedNode, selectedDbId]);

  const handleRunAgentInvestigation = async (customQ = null) => {
    if (!selectedNode || !selectedDbId) return;
    setIsAgentLoading(true);
    try {
      const report = await investigateNodeWithAgent(selectedDbId, selectedNode.id, customQ || userQuestion);
      setAgentReport(report);
    } catch (err) {
      setAgentReport(null);
    } finally {
      setIsAgentLoading(false);
    }
  };

  if (!selectedNode) {
    if (!graphStats) return null;

    return (
      <aside className="w-80 h-full bg-dark-950 border-l border-white/10 p-4 flex flex-col flex-shrink-0 z-20 glass-panel overflow-y-auto box-border font-sans">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-slate-200 font-mono text-xs font-semibold tracking-widest uppercase">
            <Layers className="w-4 h-4 text-slate-400" />
            Visão Geral do Repositório
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="mt-4 p-3.5 rounded-xl bg-white/5 border border-white/10 font-mono">
          <div className="flex justify-between items-center mb-2 text-xs">
            <span className="text-slate-400 tracking-wider text-[11px]">PROGRESSO GERAL</span>
            <span className="text-white font-bold text-xs">{graphStats.completion_percentage}%</span>
          </div>
          <div className="w-full bg-dark-900 h-2 rounded-full overflow-hidden border border-white/10">
            <div
              className="bg-gradient-to-r from-blue-400 to-indigo-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-blue-500/20"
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
            <span className="text-[10px] text-slate-400 block mb-1 tracking-wider uppercase">Conexões AST</span>
            <span className="text-lg font-bold text-white">{graphStats.relationships_count}</span>
          </div>
        </div>

        {/* Breakdown Status list */}
        <div className="mt-5 space-y-2 font-mono">
          <h4 className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-2.5">Status dos Componentes</h4>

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

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs">
            <span className="flex items-center gap-2 text-blue-400">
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

        <div className="mt-auto pt-4 text-[10px] text-slate-400 text-center font-mono tracking-wider uppercase">
          💡 Selecione qualquer elemento para investigar as 8 camadas de conhecimento do DNA Graph.
        </div>
      </aside>
    );
  }

  const meta = selectedNode.metadata || {};
  const metrics = subgraphData?.complexity_metrics || {};
  const profile = subgraphData?.complexity_profile || null;
  const drift = subgraphData?.documentation_drift || null;
  const topoChanges = subgraphData?.topological_changes || [];

  const complexity = profile?.overall_score || metrics.complexity_score || meta.complexity || 25;
  const riskLevel = profile?.risk_level || metrics.risk_level || meta.risk_level || 'Low';
  const businessImpact = metrics.business_impact || meta.business_impact || 'Sem dados de interferência.';

  const riskBadgeColors = {
    Critical: 'bg-rose-500/20 border-rose-500/40 text-rose-300',
    High: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
    Medium: 'bg-blue-500/20 border-blue-500/40 text-blue-300',
    Low: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
  };

  const tabsList = [
    { id: 'overview', label: '1. Visão' },
    { id: 'structure', label: '2. Estrutura' },
    { id: 'impact', label: '3. Impacto' },
    { id: 'complexity', label: '4. Complexidade' },
    { id: 'churn', label: '5. Volatilidade' },
    { id: 'commits', label: '6. Commits' },
    { id: 'topology', label: '7. Topologia' },
    { id: 'agent', label: '8. Agente (IA)' }
  ];

  return (
    <aside className="w-[450px] h-full bg-dark-950 border-l border-white/10 p-4 flex flex-col flex-shrink-0 z-20 glass-panel overflow-y-auto box-border font-sans">
      {/* Top Controls */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <button
          onClick={onClose}
          className="text-[11px] font-mono text-slate-300 hover:text-white flex items-center gap-1 uppercase tracking-wider font-semibold"
        >
          ← Restaurar Visão Geral
        </button>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Selected Component Header */}
      <div className="mt-3">
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-slate-200 font-semibold tracking-wider">
            {selectedNode.type}
          </span>
          <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border font-bold ${riskBadgeColors[riskLevel] || riskBadgeColors.Low}`}>
            {riskLevel === 'Critical' ? '🔥 Crítico' : riskLevel === 'High' ? '⚠️ Alto Risco' : riskLevel === 'Medium' ? '⚡ Médio Risco' : '✓ Baixo Risco'}
          </span>
        </div>
        <h3 className="text-base font-bold text-white font-mono leading-tight uppercase tracking-wide break-words">
          {selectedNode.name}
        </h3>
        {meta.relative_path && (
          <div className="mt-1 flex items-center gap-1 text-[11px] font-mono text-slate-400">
            <FileCode className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
            <span className="truncate">{meta.relative_path}:{meta.line || 1}</span>
          </div>
        )}
      </div>

      {/* 8 Progressive Layers Tabs Navigation */}
      <div className="mt-3 flex flex-wrap border-b border-white/10 font-mono text-[10px] gap-1 pb-1">
        {tabsList.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setActiveTab(t.id);
              if (t.id === 'agent' && !agentReport) {
                handleRunAgentInvestigation();
              }
            }}
            className={`py-1.5 px-2 rounded-t font-semibold transition-all border-b-2 cursor-pointer ${
              activeTab === t.id
                ? 'border-blue-400 bg-white/10 text-blue-300 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* LAYER 1: VISÃO GERAL E DOMÍNIO */}
      {activeTab === 'overview' && (
        <div className="mt-4 space-y-4 text-xs font-sans">
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <h4 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
              Descrição & Contexto do Componente
            </h4>
            <p className="text-slate-200 leading-relaxed">
              {selectedNode.description || `Símbolo '${selectedNode.name}' indexado via AST.`}
            </p>
          </div>

          {meta.sub_items && meta.sub_items.length > 0 && (
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2 font-mono">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Componentes e Fontes Mapeadas
              </h4>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {meta.sub_items.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[11px] font-medium"
                  >
                    ✦ {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <h4 className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
              Interferência nas Regras de Negócio
            </h4>
            <p className="text-slate-200 leading-relaxed font-sans">
              {businessImpact}
            </p>
          </div>

          {/* Development Status Selector */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 font-mono">
            <label className="text-[10px] text-slate-400 block mb-2 font-semibold tracking-wider uppercase">
              Status de Desenvolvimento
            </label>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              {[
                { value: 'pending', label: '○ Pendente' },
                { value: 'in_progress', label: '◐ Em andamento' },
                { value: 'completed', label: '✓ Concluído' },
                { value: 'blocked', label: '! Bloqueado' }
              ].map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onStatusChange(selectedNode.id, opt.value)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left transition-all truncate cursor-pointer ${
                    selectedNode.status === opt.value
                      ? 'bg-white/20 border-slate-300 text-white font-bold shadow-md'
                      : 'bg-dark-900 border-white/10 text-slate-400 hover:border-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LAYER 2: ESTRUTURA E DEPENDÊNCIAS */}
      {activeTab === 'structure' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-300">
            <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1 flex items-center gap-1.5">
              <GitBranch className="w-4 h-4" /> Chamadas & Dependências de Saída
            </h4>
            <p className="text-[11px] text-slate-300 font-sans leading-relaxed">
              Mapeamento sintático AST das funções e serviços consumidos diretamente por este componente.
            </p>
          </div>

          <div>
            <h4 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
              <GitCommit className="w-3.5 h-3.5 text-slate-300" />
              Depende de / Consome ({nodeDetails?.depends_on?.length || 0})
            </h4>
            {nodeDetails?.depends_on?.length > 0 ? (
              <div className="space-y-1.5">
                {nodeDetails.depends_on.map((dep) => (
                  <div
                    key={dep.id}
                    onClick={() => onSelectNode(dep)}
                    className="p-2.5 rounded-lg bg-white/5 border border-white/10 hover:border-blue-400/50 flex items-center justify-between cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 pr-1">
                      <ChevronRight className="w-3 h-3 text-blue-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                      <span className="text-[11px] font-mono text-slate-200 truncate">{dep.name}</span>
                    </div>
                    <StatusBadge status={dep.status} showSymbolOnly={true} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] font-mono text-slate-500 italic p-2 bg-white/5 rounded border border-white/5">
                Nenhuma dependência externa direta invocada.
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAYER 3: DEPENDENTES E RAIO DE IMPACTO */}
      {activeTab === 'impact' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300">
            <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1 flex items-center gap-1.5">
              <Target className="w-4 h-4" /> Componentes Dependentes (Callers)
            </h4>
            <p className="text-[11px] text-slate-300 font-sans leading-relaxed">
              Componentes e módulos que chamam ou dependem deste elemento. Qualquer refatoração afetará estas entidades.
            </p>
          </div>

          <div>
            <h4 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
              Raio de Impacto Direto ({nodeDetails?.blocks?.length || 0})
            </h4>
            {nodeDetails?.blocks?.length > 0 ? (
              <div className="space-y-1.5">
                {nodeDetails.blocks.map((blk) => (
                  <div
                    key={blk.id}
                    onClick={() => onSelectNode(blk)}
                    className="p-2.5 rounded-lg bg-white/5 border border-white/10 hover:border-amber-400/50 flex items-center justify-between cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 pr-1">
                      <ChevronRight className="w-3 h-3 text-amber-400 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                      <span className="text-[11px] font-mono text-slate-200 truncate">{blk.name}</span>
                    </div>
                    <StatusBadge status={blk.status} showSymbolOnly={true} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] font-mono text-slate-500 italic p-2 bg-white/5 rounded border border-white/5">
                Nenhum chamador direto identificado no grafo AST.
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAYER 4: PERFIL DE COMPLEXIDADE (4 PILARES) */}
      {activeTab === 'complexity' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-3 font-mono">
            <div className="flex justify-between items-center font-mono text-xs">
              <span className="text-slate-300 tracking-wider text-[11px] font-bold">PERFIL DE COMPLEXIDADE 4 PILARES</span>
              <span className="text-white font-bold text-xs bg-white/10 px-2 py-0.5 rounded border border-white/20">
                {complexity}/100 ({riskLevel})
              </span>
            </div>

            {/* 4 Pillars Progress Bars */}
            <div className="space-y-2 text-[10px]">
              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>• Complexidade Estrutural (AST)</span>
                  <span className="font-bold">{profile?.structural?.score || metrics.structural_score || 10}/100</span>
                </div>
                <div className="w-full bg-dark-900 h-1.5 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="bg-blue-400 h-full rounded-full"
                    style={{ width: `${profile?.structural?.score || metrics.structural_score || 10}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>• Volatilidade de Mudanças (Git Churn)</span>
                  <span className="font-bold">{profile?.volatility?.score || metrics.volatility_score || 10}/100</span>
                </div>
                <div className="w-full bg-dark-900 h-1.5 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="bg-amber-400 h-full rounded-full"
                    style={{ width: `${profile?.volatility?.score || metrics.volatility_score || 10}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>• Superfície de Impacto (Grafo de Chamadas)</span>
                  <span className="font-bold">{profile?.impact_surface?.score || metrics.impact_surface_score || 10}/100</span>
                </div>
                <div className="w-full bg-dark-900 h-1.5 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="bg-rose-400 h-full rounded-full"
                    style={{ width: `${profile?.impact_surface?.score || metrics.impact_surface_score || 10}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1">
                  <span>• Contexto de Negócio (RAG & Docs)</span>
                  <span className="font-bold">{profile?.business_context?.score || metrics.business_context_score || 10}/100</span>
                </div>
                <div className="w-full bg-dark-900 h-1.5 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="bg-indigo-400 h-full rounded-full"
                    style={{ width: `${profile?.business_context?.score || metrics.business_context_score || 10}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Complexity Evidence Reasons */}
          {(profile?.summary_reasons?.length > 0 || metrics.summary_reasons?.length > 0) && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <h4 className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-widest mb-1.5">
                Evidências & Justificativas
              </h4>
              <ul className="space-y-1 text-xs text-slate-300 font-sans">
                {(profile?.summary_reasons || metrics.summary_reasons || []).map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-blue-400 font-bold">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* LAYER 5: VOLATILIDADE E CHURN */}
      {activeTab === 'churn' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-bold uppercase tracking-wider text-[11px]">
              <TrendingUp className="w-4 h-4" />
              <span>Indicador de Hotspot & Frequência de Alteração</span>
            </div>
            <p className="text-slate-200 font-sans text-xs leading-relaxed">
              O arquivo de origem registrou <strong className="text-white font-bold">{metrics.churn_count || meta.churn_count || 1} edições</strong> no histórico do Git.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <h4 className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">
              Análise de Instabilidade
            </h4>
            <p className="text-slate-300 font-sans text-xs">
              {(metrics.churn_count || 1) > 5
                ? '⚠️ Componente de alta volatilidade. Alterações frequentes aumentam a probabilidade de regressão sintática.'
                : '✓ Componente com baixa frequência de mudanças. Código estabilizado no controle de versão.'}
            </p>
          </div>
        </div>
      )}

      {/* LAYER 6: HISTÓRICO DE COMMITS */}
      {activeTab === 'commits' && (
        <div className="mt-4 space-y-3 font-mono text-xs">
          <h5 className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-2">
            Commits Recentes Registrados ({subgraphData?.git_commits?.length || 0})
          </h5>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {subgraphData?.git_commits?.length > 0 ? (
              subgraphData.git_commits.map((c) => (
                <div key={c.hash} className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px]">
                  <div className="flex items-center justify-between text-[10px] text-blue-400 font-bold mb-1">
                    <span>commit {c.hash}</span>
                    <span className="text-slate-400">{c.date}</span>
                  </div>
                  <p className="text-slate-200 font-sans mb-1">{c.message}</p>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Autor: {c.author}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[10px] text-slate-500 italic p-3 bg-white/5 rounded-xl border border-white/5">
                Nenhum commit individual filtrado para este arquivo.
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAYER 7: ALTERAÇÕES DE TOPOLOGIA E DRIFT */}
      {activeTab === 'topology' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          {/* Documentation Drift Warning */}
          {drift && (
            <div className={`p-3.5 rounded-xl border ${
              drift.has_drift
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
            }`}>
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                {drift.has_drift ? <AlertCircle className="w-4 h-4 text-amber-400" /> : <CheckCircle className="w-4 h-4 text-emerald-400" />}
                <span>Documentation Drift Status</span>
              </div>
              <p className="text-xs font-sans text-slate-200 mt-1">
                {drift.summary}
              </p>
            </div>
          )}

          {/* Topological Changes */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <h4 className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-400" />
              Alterações de Topologia & Redirecionamentos ({topoChanges.length})
            </h4>
            {topoChanges.length > 0 ? (
              <div className="space-y-2">
                {topoChanges.map((tc, idx) => (
                  <div key={idx} className="p-2 rounded bg-dark-900 border border-white/10 text-[10px]">
                    <span className="font-bold text-indigo-300">{tc.change_type}:</span> {tc.description}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-slate-500 italic">
                Nenhuma alteração de topologia ou quebra de contrato registrada.
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAYER 8: AGENTE INVESTIGADOR & RAG (IA) */}
      {activeTab === 'agent' && (
        <div className="mt-4 space-y-4 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-blue-500/10 border border-purple-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-purple-300 font-bold uppercase tracking-wider text-[11px]">
                <Bot className="w-4 h-4 text-purple-400 animate-pulse" />
                <span>Agente Investigador de IA</span>
              </div>
              <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 font-bold">
                Multi-step Reasoning
              </span>
            </div>
            <p className="text-slate-300 font-sans text-xs leading-relaxed">
              O agente realiza a exploração combinada do Grafo AST + Churn Git + Métricas + Base de Conhecimento Markdown (RAG).
            </p>
          </div>

          {/* User Question input */}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
              Pergunta ou Investigação Personalizada:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={userQuestion}
                onChange={(e) => setUserQuestion(e.target.value)}
                placeholder="Ex: Por que este componente é crítico e qual o risco de refatorar?"
                className="flex-1 bg-dark-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
              />
              <button
                onClick={() => handleRunAgentInvestigation()}
                disabled={isAgentLoading}
                className="px-3.5 py-1.5 rounded-lg bg-purple-600 border border-purple-400 text-white font-bold hover:bg-purple-500 transition-all text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isAgentLoading ? <Sparkles className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                <span>Investigar</span>
              </button>
            </div>
          </div>

          {/* Agent Analysis Report */}
          {isAgentLoading ? (
            <div className="py-8 text-center text-slate-400 space-y-2 font-mono">
              <Sparkles className="w-6 h-6 text-purple-400 animate-spin mx-auto" />
              <p className="text-xs">Executando raciocínio multi-etapa do Agente no RAG...</p>
            </div>
          ) : agentReport ? (
            <div className="space-y-3 font-sans text-xs">
              {/* Criticality Diagnosis */}
              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <h4 className="font-mono text-[10px] font-bold text-purple-400 uppercase tracking-widest">
                  Diagnóstico de Criticidade
                </h4>
                <p className="text-slate-200 leading-relaxed font-sans">
                  {agentReport.criticality_diagnosis}
                </p>
              </div>

              {/* Multi-step Reasoning Trace */}
              {agentReport.multi_step_reasoning?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-dark-900 border border-white/10 space-y-2 font-mono text-[11px]">
                  <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                    Trilha de Raciocínio Multi-Etapas (Agente)
                  </h4>
                  <div className="space-y-1 text-slate-300">
                    {agentReport.multi_step_reasoning.map((step, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="text-blue-400 font-bold">•</span>
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Technical Debt Risks */}
              {agentReport.technical_debt_risks?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-1.5 font-sans">
                  <h4 className="font-mono text-[10px] font-bold text-amber-400 uppercase tracking-widest">
                    Riscos de Débito Técnico
                  </h4>
                  <ul className="space-y-1 text-slate-300">
                    {agentReport.technical_debt_risks.map((riskItem, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-400 font-bold">•</span>
                        <span>{riskItem}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Refactoring Impact */}
              {agentReport.refactoring_impact && (
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1 font-sans">
                  <h4 className="font-mono text-[10px] font-bold text-rose-400 uppercase tracking-widest">
                    Avaliação do Risco de Refatoração
                  </h4>
                  <p className="text-slate-200 leading-relaxed">
                    {agentReport.refactoring_impact}
                  </p>
                </div>
              )}

              {/* Recommendations */}
              {agentReport.recommendations?.length > 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1.5 font-sans">
                  <h4 className="font-mono text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                    Recomendações Arquiteturais Acionáveis
                  </h4>
                  <ul className="space-y-1 text-slate-200">
                    {agentReport.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-400 font-bold">✓</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-center text-slate-400 font-mono text-xs">
              Clique em "Investigar" para rodar o Agente de IA neste componente.
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
