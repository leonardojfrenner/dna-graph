import React, { useState, useEffect } from 'react';
import {
  Brain,
  Sparkles,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Play,
  FileText,
  MessageSquare,
  CornerDownRight
} from 'lucide-react';
import {
  startCognitiveCycle,
  executeCognitiveCycleStep,
  runCognitiveCycleToCompletion,
  fetchCognitiveRegionKnowledge,
  fetchCognitiveCycleDetail,
  learnAllCognitiveRegions,
  resolveCognitiveGap
} from '../services/api';

/**
 * CognitiveRegionLearningCard
 * 
 * Implementação do Ciclo Cognitivo Iterativo no painel de detalhes:
 * - Exibe o status de maturidade cognitiva da região (initial, investigating, consolidated).
 * - Permite disparar novas rodadas de investigação progressiva com controle de orçamento.
 * - Apresenta o conhecimento segregado: Fatos Comprovados, Inferências, Desconhecido e Perguntas.
 * - Trilha de auditoria das rodadas com decisões e justificativas.
 * - Diálogo vivo e resolução instantânea de lacunas com dissipação térmica.
 */
export const CognitiveRegionLearningCard = ({
  selectedNode,
  activeDatabaseId,
  onOpenDialogue,
  onRiskFieldUpdated
}) => {
  const [knowledge, setKnowledge] = useState(null);
  const [activeCycle, setActiveCycle] = useState(null);
  const [cycleDetail, setCycleDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRunningCycle, setIsRunningCycle] = useState(false);
  const [isLearningAll, setIsLearningAll] = useState(false);
  const [expandedSection, setExpandedSection] = useState('facts');
  const [showHistory, setShowHistory] = useState(false);
  const [resolvingGapIdx, setResolvingGapIdx] = useState(null);
  const [gapResolutionInput, setGapResolutionInput] = useState('');
  const [isResolvingGapInline, setIsResolvingGapInline] = useState(false);

  const regionId = selectedNode?.id;
  const regionName = selectedNode?.name || selectedNode?.label || regionId;

  const handleLearnAll = async () => {
    setIsLearningAll(true);
    try {
      await learnAllCognitiveRegions(activeDatabaseId, 5, 2);
      if (regionId) {
        const kn = await fetchCognitiveRegionKnowledge(activeDatabaseId, regionId);
        setKnowledge(kn);
      }
    } catch (err) {
      console.error('Erro ao aprender todas as regiões:', err);
    } finally {
      setIsLearningAll(false);
    }
  };

  // Carrega conhecimento consolidado e ciclo ativo ao selecionar um nó
  useEffect(() => {
    let isMounted = true;
    if (!regionId) return;

    const loadRegionData = async () => {
      setIsLoading(true);
      try {
        const kn = await fetchCognitiveRegionKnowledge(activeDatabaseId, regionId);
        if (isMounted) setKnowledge(kn);
      } catch (e) {
        if (isMounted) setKnowledge(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadRegionData();
    return () => { isMounted = false; };
  }, [regionId, activeDatabaseId]);

  if (!selectedNode || !regionId) return null;

  // Iniciar um novo Ciclo Cognitivo
  const handleStartCycle = async (runFull = false) => {
    setIsRunningCycle(true);
    try {
      const cycle = await startCognitiveCycle(activeDatabaseId, {
        region_id: regionId,
        region_name: regionName,
        objective: `Compreender as responsabilidades, dependências e fluxo de dados da região '${regionName}'.`,
        max_rounds: 3
      });
      setActiveCycle(cycle);

      if (runFull) {
        // Executa até a conclusão
        const fullRes = await runCognitiveCycleToCompletion(activeDatabaseId, cycle.id);
        setActiveCycle(fullRes.cycle);
        if (fullRes.knowledge) {
          setKnowledge(fullRes.knowledge);
        }
        const detail = await fetchCognitiveCycleDetail(activeDatabaseId, cycle.id);
        setCycleDetail(detail);
      } else {
        // Executa uma única rodada
        const stepRes = await executeCognitiveCycleStep(activeDatabaseId, cycle.id);
        setActiveCycle(stepRes.cycle);
        if (stepRes.consolidated) {
          setKnowledge(stepRes.consolidated);
        }
        const detail = await fetchCognitiveCycleDetail(activeDatabaseId, cycle.id);
        setCycleDetail(detail);
      }
    } catch (err) {
      console.error('Erro ao executar ciclo cognitivo:', err);
    } finally {
      setIsRunningCycle(false);
    }
  };

  // Executar próxima rodada de um ciclo em andamento
  const handleNextStep = async () => {
    if (!activeCycle?.id) return;
    setIsRunningCycle(true);
    try {
      const stepRes = await executeCognitiveCycleStep(activeDatabaseId, activeCycle.id);
      setActiveCycle(stepRes.cycle);
      if (stepRes.consolidated) {
        setKnowledge(stepRes.consolidated);
      }
      const detail = await fetchCognitiveCycleDetail(activeDatabaseId, activeCycle.id);
      setCycleDetail(detail);
    } catch (err) {
      console.error('Erro ao avançar rodada cognitiva:', err);
    } finally {
      setIsRunningCycle(false);
    }
  };

  const handleInlineResolve = async (gapText) => {
    if (!gapResolutionInput.trim() || isResolvingGapInline) return;
    setIsResolvingGapInline(true);
    try {
      await resolveCognitiveGap(activeDatabaseId, regionId, {
        gap_text: gapText,
        resolution_text: gapResolutionInput.trim(),
        resolution_type: 'architect_input',
        node_id: regionId
      });
      const kn = await fetchCognitiveRegionKnowledge(activeDatabaseId, regionId);
      setKnowledge(kn);
      setResolvingGapIdx(null);
      setGapResolutionInput('');
      if (onRiskFieldUpdated) onRiskFieldUpdated();
    } catch (err) {
      console.error('Erro ao resolver lacuna:', err);
    } finally {
      setIsResolvingGapInline(false);
    }
  };

  const maturityBadge = {
    initial: { label: 'Não Investigado', bg: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
    investigating: { label: 'Em Investigação', bg: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    consolidated: { label: 'Consolidado', bg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    partial: { label: 'Parcial', bg: 'bg-blue-500/20 text-blue-300 border-blue-500/30' }
  }[knowledge?.maturity_level || (activeCycle ? 'investigating' : 'initial')];

  return (
    <div className="mt-3.5 p-3.5 rounded-xl bg-gradient-to-b from-cyan-950/20 to-black/40 border border-cyan-500/25 font-mono shadow-lg relative overflow-hidden">
      {/* Glow de fundo */}
      <div className="absolute -top-12 -right-12 w-28 h-28 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Header do Card */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
          <Brain className={`w-3.5 h-3.5 text-cyan-400 ${isRunningCycle ? 'animate-pulse' : ''}`} />
          <span>Mente Cognitiva</span>
        </div>
        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${maturityBadge.bg}`}>
          {maturityBadge.label}
        </span>
      </div>

      {/* Estado: Carregando dados da região */}
      {isLoading ? (
        <div className="py-3 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
          <span>Consultando evidências cognitivas...</span>
        </div>
      ) : knowledge ? (
        /* Estado: Região já possui conhecimento consolidado */
        <div className="space-y-2.5 text-xs">
          {/* Métricas do Conhecimento */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="p-1.5 rounded bg-white/5 border border-white/5">
              <span className="text-[9px] text-slate-400 block uppercase">Fatos</span>
              <span className="text-cyan-300 font-bold">{knowledge.facts?.length || 0}</span>
            </div>
            <div className="p-1.5 rounded bg-white/5 border border-white/5">
              <span className="text-[9px] text-slate-400 block uppercase">Inferências</span>
              <span className="text-emerald-300 font-bold">{knowledge.inferences?.length || 0}</span>
            </div>
            <div className="p-1.5 rounded bg-white/5 border border-white/5">
              <span className="text-[9px] text-slate-400 block uppercase">Dúvidas</span>
              <span className="text-amber-300 font-bold">{knowledge.unknown?.length || 0}</span>
            </div>
          </div>

          {/* Abas de Conhecimento Segregado */}
          <div className="space-y-1.5">
            {/* Fatos Observáveis */}
            <div className="rounded-lg bg-black/40 border border-white/5 overflow-hidden">
              <button
                onClick={() => setExpandedSection(expandedSection === 'facts' ? null : 'facts')}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] text-slate-300 font-semibold hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-cyan-300">
                  <CheckCircle2 className="w-3 h-3 text-cyan-400" />
                  Fatos Observáveis ({knowledge.facts?.length || 0})
                </span>
                {expandedSection === 'facts' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {expandedSection === 'facts' && (
                <div className="p-2 pt-0 text-[10px] text-slate-300 space-y-1 max-h-32 overflow-y-auto">
                  {knowledge.facts?.length > 0 ? (
                    knowledge.facts.map((f, i) => (
                      <div key={i} className="pl-2 border-l border-cyan-500/40 text-slate-200 leading-snug">
                        {f}
                      </div>
                    ))
                  ) : (
                    <span className="text-slate-500 italic">Nenhum fato registrado.</span>
                  )}
                </div>
              )}
            </div>

            {/* Inferências IA */}
            <div className="rounded-lg bg-black/40 border border-white/5 overflow-hidden">
              <button
                onClick={() => setExpandedSection(expandedSection === 'inferences' ? null : 'inferences')}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] text-slate-300 font-semibold hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  Inferências IA ({knowledge.inferences?.length || 0})
                </span>
                {expandedSection === 'inferences' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {expandedSection === 'inferences' && (
                <div className="p-2 pt-0 text-[10px] text-slate-300 space-y-1 max-h-32 overflow-y-auto">
                  {knowledge.inferences?.length > 0 ? (
                    knowledge.inferences.map((inf, i) => (
                      <div key={i} className="pl-2 border-l border-emerald-500/40 text-slate-200 leading-snug">
                        {inf}
                      </div>
                    ))
                  ) : (
                    <span className="text-slate-500 italic">Nenhuma inferência registrada.</span>
                  )}
                </div>
              )}
            </div>

            {/* Desconhecido & Lacunas */}
            <div className="rounded-lg bg-black/40 border border-white/5 overflow-hidden">
              <button
                onClick={() => setExpandedSection(expandedSection === 'unknown' ? null : 'unknown')}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] text-slate-300 font-semibold hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-amber-300">
                  <HelpCircle className="w-3 h-3 text-amber-400" />
                  Lacunas & Desconhecido ({knowledge.unknown?.length || 0})
                </span>
                {expandedSection === 'unknown' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {expandedSection === 'unknown' && (
                <div className="p-2 pt-0 text-[10px] text-slate-300 space-y-1.5 max-h-48 overflow-y-auto">
                  {knowledge.unknown?.length > 0 ? (
                    knowledge.unknown.map((u, i) => (
                      <div key={i} className="p-1.5 rounded bg-black/40 border border-white/5 text-slate-300 leading-snug space-y-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="text-[10px] text-slate-200">{u}</span>
                          <button
                            onClick={() => {
                              setResolvingGapIdx(resolvingGapIdx === i ? null : i);
                              setGapResolutionInput('');
                            }}
                            className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[9px] font-mono cursor-pointer transition-colors"
                          >
                            {resolvingGapIdx === i ? 'Cancelar' : '💡 Esclarecer'}
                          </button>
                        </div>
                        {resolvingGapIdx === i && (
                          <div className="pt-1.5 flex flex-col gap-1 border-t border-white/5">
                            <input
                              type="text"
                              value={gapResolutionInput}
                              onChange={(e) => setGapResolutionInput(e.target.value)}
                              placeholder="Digite a resposta do arquiteto..."
                              className="w-full px-2 py-1 text-[10px] bg-slate-900 border border-amber-500/40 rounded text-white focus:outline-none focus:border-amber-300"
                            />
                            <button
                              onClick={() => handleInlineResolve(u)}
                              disabled={!gapResolutionInput.trim() || isResolvingGapInline}
                              className="self-end px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[9px] font-bold cursor-pointer disabled:opacity-50 transition-colors"
                            >
                              {isResolvingGapInline ? 'Salvando...' : 'Salvar & Esfriar'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <span className="text-slate-500 italic">Nenhuma lacuna crítica pendente.</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Ações de Investigação & Diálogo */}
          <div className="pt-2 flex flex-col gap-1.5">
            <button
              onClick={() => onOpenDialogue && onOpenDialogue(selectedNode)}
              className="w-full py-1.5 px-2 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 font-mono text-[10px] font-semibold flex items-center justify-center gap-1.5 border border-emerald-500/40 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>💬 Diálogo Cognitivo com o Nó</span>
            </button>

            <button
              onClick={() => handleStartCycle(true)}
              disabled={isRunningCycle || isLearningAll}
              className="w-full py-1.5 px-2 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 font-mono text-[10px] font-semibold flex items-center justify-center gap-1.5 border border-cyan-500/40 transition-all cursor-pointer disabled:opacity-50"
            >
              {isRunningCycle ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Investigando Região...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Novo Ciclo na Região</span>
                </>
              )}
            </button>
            <button
              onClick={handleLearnAll}
              disabled={isLearningAll || isRunningCycle}
              className="w-full py-1.5 px-2 rounded-lg bg-indigo-900/30 hover:bg-indigo-900/50 text-indigo-300 font-mono text-[10px] font-medium flex items-center justify-center gap-1.5 border border-indigo-500/30 transition-all cursor-pointer disabled:opacity-50"
              title="Investiga autonomamente as principais regiões de código do projeto"
            >
              {isLearningAll ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-300" />
                  <span>Investigando Todas as Regiões...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  <span>Investigar Todo o Software</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* Estado: Região virgem / Não investigada */
        <div className="space-y-2.5 text-center py-2">
          <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
            Esta região ainda não foi investigada pela Mente Cognitiva do DNA Graph.
          </p>
          <div className="space-y-1.5">
            <button
              onClick={() => onOpenDialogue && onOpenDialogue(selectedNode)}
              className="w-full py-1.5 px-2 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 font-mono text-[10px] font-semibold flex items-center justify-center gap-1.5 border border-emerald-500/40 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>💬 Diálogo Cognitivo com o Nó</span>
            </button>

            <button
              onClick={() => handleStartCycle(true)}
              disabled={isRunningCycle || isLearningAll}
              className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-cyan-600/40 to-blue-600/40 hover:from-cyan-600/60 hover:to-blue-600/60 text-cyan-200 font-mono text-xs font-semibold flex items-center justify-center gap-2 border border-cyan-500/40 transition-all shadow-md cursor-pointer disabled:opacity-50 active:scale-[0.98]"
            >
              {isRunningCycle ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Investigando Região...</span>
                </>
              ) : (
                <>
                  <Brain className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Iniciar Ciclo Cognitivo</span>
                </>
              )}
            </button>
            <button
              onClick={handleLearnAll}
              disabled={isLearningAll || isRunningCycle}
              className="w-full py-1.5 px-2 rounded-lg bg-indigo-900/30 hover:bg-indigo-900/50 text-indigo-300 font-mono text-[10px] font-medium flex items-center justify-center gap-1.5 border border-indigo-500/30 transition-all cursor-pointer disabled:opacity-50"
              title="Investiga autonomamente as principais regiões de código do projeto"
            >
              {isLearningAll ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-300" />
                  <span>Investigando Todas as Regiões...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  <span>Investigar Todo o Software</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Footer com link para .dna-graph/regions/ */}
      {knowledge && (
        <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400">
          <span className="flex items-center gap-1">
            <FileText className="w-2.5 h-2.5 text-cyan-400" />
            .dna-graph/regions/
          </span>
          <span className="text-slate-400">{knowledge.rounds_count} rodadas acumuladas</span>
        </div>
      )}
    </div>
  );
};
