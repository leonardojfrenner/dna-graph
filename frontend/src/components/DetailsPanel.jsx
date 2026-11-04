import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  HelpCircle,
  AlertTriangle,
  GitBranch,
  GitCommit,
  ArrowRight,
  Send,
  Loader2,
  Code,
  Flame,
  Link2,
  Users,
  FileText,
  Clock
} from 'lucide-react';
import {
  fetchContextIntelligence,
  fetchGitSummary,
  fetchHotspots,
  fetchTemporalCoupling,
  fetchCommits
} from '../services/api';

/**
 * Inspector Contextual — DNA Graph
 * 
 * 1. Modo Arquitetura (Context Inspector):
 *    - Identificação do elemento
 *    - Responsabilidade e papel na arquitetura
 *    - Síntese do conhecimento que a ELYS possui
 *    - Pontos de atenção realmente relevantes
 *    - Histórico e atividade recente
 *    - Acesso direto ao diálogo com a ELYS (/?, /fx)
 * 
 * 2. Modo Git (Evolução & Manutenção):
 *    - Resumo do repositório, branch e autores
 *    - Hotspots de manutenção e rotatividade de código
 *    - Acoplamentos temporais (arquivos alterados juntos)
 *    - Linha do tempo de commits e inspeção de diffs
 *    - Visualização estritamente técnica, sem poluição de IA ou chat
 */
export const DetailsPanel = ({
  selectedNode,
  nodeDetails,
  graphStats,
  gitSummary,
  isImpactView = false,
  currentScope = null,
  activeDatabaseId = null,
  onEnterScope,
  onGoBackScope,
  onRestoreMacroView,
  onClose,
  onSelectNode,
  onInspectNode,
  onToggleCollapse,
  activeLens = 'structure',
  riskFieldData = null,
  onOpenDialogue = null,
  onHighlightCommitFiles = null,
  selectedGitBranch = null,
  onChangeGitBranch = null,
  gitSubgraphInfo = null
}) => {
  const [intelData, setIntelData] = useState(null);
  const [loadingIntel, setLoadingIntel] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');

  // Git mode state
  const [gitTab, setGitTab] = useState('hotspots'); // 'hotspots' | 'couplings' | 'commits'
  const [gitSummaryState, setGitSummaryState] = useState(gitSummary || null);
  const [hotspots, setHotspots] = useState([]);
  const [temporalCouplings, setTemporalCouplings] = useState([]);
  const [commitsList, setCommitsList] = useState([]);
  const [loadingGit, setLoadingGit] = useState(false);

  const selectedId = selectedNode?.id || null;
  const isCommit = Boolean(selectedNode?.type === 'commit' || selectedId?.startsWith('commit:'));

  // Carrega a inteligência contextual imediata para o modo Arquitetura
  useEffect(() => {
    if (activeLens === 'git') return;
    let isCancelled = false;
    setLoadingIntel(true);

    const load = async () => {
      try {
        const data = await fetchContextIntelligence(activeDatabaseId, isCommit ? null : selectedId);
        if (!isCancelled) {
          setIntelData(data);
        }
      } catch (err) {
        if (!isCancelled) setIntelData(null);
      } finally {
        if (!isCancelled) setLoadingIntel(false);
      }
    };

    load();
    return () => { isCancelled = true; };
  }, [activeDatabaseId, selectedId, isCommit, activeLens]);

  // Carrega dados específicos de telemetria do Git quando no modo Git
  useEffect(() => {
    if (activeLens !== 'git' && !isCommit) return;
    let isCancelled = false;
    setLoadingGit(true);

    const loadGitTelemetry = async () => {
      try {
        const filePath = selectedNode?.type === 'file' || (selectedId && selectedId.startsWith('file:'))
          ? selectedId.replace(/^file:/, '')
          : null;

        const [summaryRes, hotspotsRes, couplingsRes, commitsRes] = await Promise.all([
          !gitSummary ? fetchGitSummary().catch(() => null) : Promise.resolve(gitSummary),
          fetchHotspots(20).catch(() => []),
          fetchTemporalCoupling(filePath, 15).catch(() => []),
          fetchCommits(filePath, 25).catch(() => [])
        ]);

        if (!isCancelled) {
          if (summaryRes) setGitSummaryState(summaryRes);
          setHotspots(Array.isArray(hotspotsRes) ? hotspotsRes : (summaryRes?.top_hotspots || []));
          setTemporalCouplings(Array.isArray(couplingsRes) ? couplingsRes : []);
          setCommitsList(Array.isArray(commitsRes) ? commitsRes : []);
        }
      } catch (err) {
        console.warn('Erro ao carregar telemetria do Git:', err);
      } finally {
        if (!isCancelled) setLoadingGit(false);
      }
    };

    loadGitTelemetry();
    return () => { isCancelled = true; };
  }, [activeLens, isCommit, selectedId, selectedNode, gitSummary]);

  const handleAskElys = (questionText) => {
    const q = (questionText || customQuestion).trim();
    if (!q) return;
    if (onOpenDialogue) {
      onOpenDialogue(selectedNode, q);
    }
    setCustomQuestion('');
  };

  // ============================================================================
  // CASO A: NÓ DE COMMIT SELECIONADO (Exibição Limpa de Histórico Git)
  // ============================================================================
  if (isCommit) {
    const meta = selectedNode.metadata || nodeDetails?.node?.metadata || {};
    const cHash = meta.commit_hash || selectedId?.replace('commit:', '') || '';
    const shortH = meta.short_hash || selectedNode.label || cHash.slice(0, 8);
    const isFixCommit = Boolean(selectedNode.is_fix || meta.is_fix);
    const commitFiles = meta.files_modified || [];

    return (
      <aside className="w-96 h-full bg-slate-950/95 border-l border-slate-800 p-4 flex flex-col flex-shrink-0 z-20 backdrop-blur-2xl overflow-y-auto box-border shadow-2xl font-mono text-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Commit em Evidência
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3.5 space-y-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-slate-100">
                Commit {shortH}
              </span>
              {isFixCommit && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700 font-semibold">
                  Correção
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {meta.author_name || 'Autor'} • {(meta.committed_at || '').slice(0, 10)}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-sans text-slate-300 leading-relaxed">
            "{meta.message || selectedNode.description || 'Sem mensagem'}"
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800">
              <span className="text-[9px] text-slate-500 block uppercase">Arquivos</span>
              <span className="font-bold text-slate-200">{meta.files_changed_count || commitFiles.length || 0}</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800">
              <span className="text-[9px] text-slate-500 block uppercase">Adições</span>
              <span className="font-bold text-emerald-400/90">+{meta.total_lines_added || 0}</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800">
              <span className="text-[9px] text-slate-500 block uppercase">Remoções</span>
              <span className="font-bold text-rose-400/90">-{meta.total_lines_deleted || 0}</span>
            </div>
          </div>

          {onInspectNode && (
            <button
              onClick={() => onInspectNode(selectedNode)}
              className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Code className="w-3.5 h-3.5 text-slate-400" />
              <span>Visualizar Diff</span>
            </button>
          )}
        </div>
      </aside>
    );
  }

  // ============================================================================
  // CASO B: MODO GIT ATIVO — EVOLUÇÃO & MANUTENÇÃO (DISCRETO & SÓBRIO)
  // ============================================================================
  if (activeLens === 'git') {
    const totalCommits = gitSummaryState?.total_commits || commitsList.length || 0;
    const totalAuthors = gitSummaryState?.total_authors || 1;
    const currentBranch = selectedGitBranch || gitSummaryState?.current_branch || 'main';
    const isFileFilter = Boolean(selectedId && (selectedNode?.type === 'file' || selectedId.startsWith('file:')));
    const filterPath = isFileFilter ? selectedId.replace(/^file:/, '') : null;

    return (
      <aside className="w-96 h-full bg-slate-950/95 border-l border-slate-800 p-4 flex flex-col flex-shrink-0 z-20 backdrop-blur-2xl overflow-y-auto box-border shadow-2xl font-mono text-slate-200 animate-fade-in">
        {/* Header do Modo Git */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="min-w-0 pr-2">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
              Evolução & Manutenção
            </span>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <GitBranch className="w-3.5 h-3.5 text-slate-400" />
              <span>{currentBranch}</span>
            </h2>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer flex-shrink-0"
              title="Fechar painel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Resumo Métrico Discreto */}
        <div className="grid grid-cols-3 gap-2 mt-3.5 text-center text-xs">
          <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <span className="text-[9px] text-slate-500 block uppercase font-medium">Commits</span>
            <span className="font-bold text-slate-200 text-sm mt-0.5 block">{totalCommits}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <span className="text-[9px] text-slate-500 block uppercase font-medium">Hotspots</span>
            <span className="font-bold text-slate-200 text-sm mt-0.5 block">{hotspots.length}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <span className="text-[9px] text-slate-500 block uppercase font-medium">Autores</span>
            <span className="font-bold text-slate-200 text-sm mt-0.5 block">{totalAuthors}</span>
          </div>
        </div>

        {/* Chip de Filtro por Arquivo Ativo */}
        {isFileFilter && (
          <div className="mt-2.5 p-2 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs">
            <div className="min-w-0 pr-2">
              <span className="text-[9px] text-slate-500 uppercase block font-semibold">Foco Atual</span>
              <span className="truncate block text-slate-300 font-medium">{filterPath}</span>
            </div>
            <button
              onClick={() => onSelectNode && onSelectNode(null)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 transition-colors cursor-pointer flex-shrink-0"
              title="Limpar filtro e ver todo o repositório"
            >
              Ver Global
            </button>
          </div>
        )}

        {/* Sub-Navegação Discreta */}
        <div className="flex items-center gap-1 mt-3.5 p-1 rounded-xl bg-slate-900/70 border border-slate-800/80">
          <button
            onClick={() => setGitTab('hotspots')}
            className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              gitTab === 'hotspots'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="w-3 h-3 text-slate-400" />
            <span>Hotspots</span>
          </button>
          <button
            onClick={() => setGitTab('couplings')}
            className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              gitTab === 'couplings'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="w-3 h-3 text-slate-400" />
            <span>Co-commits</span>
          </button>
          <button
            onClick={() => setGitTab('commits')}
            className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              gitTab === 'commits'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitCommit className="w-3 h-3 text-slate-400" />
            <span>Histórico</span>
          </button>
        </div>

        {/* Conteúdo da Aba */}
        <div className="mt-3 flex-1 overflow-y-auto space-y-2">
          {loadingGit ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              <span>Carregando histórico Git...</span>
            </div>
          ) : gitTab === 'hotspots' ? (
            /* TAB 1: HOTSPOTS */
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider px-1">
                Arquivos com Maior Frequência e Churn
              </div>
              {hotspots.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-500 text-center">
                  Nenhum hotspot registrado neste escopo.
                </div>
              ) : (
                hotspots.map((h, idx) => {
                  const path = h.relative_path || '';
                  const fileName = path.split('/').pop();
                  const dirPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
                  const isSelected = selectedId === `file:${path}` || selectedId === path;

                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectNode && onSelectNode({ id: `file:${path}`, name: fileName, type: 'file' })}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/90 border-slate-600 text-white'
                          : 'bg-slate-900/40 border-slate-800/80 hover:bg-slate-800/50 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs truncate text-slate-200" title={path}>
                          {fileName}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 flex-shrink-0">
                          {h.commit_count} commits
                        </span>
                      </div>
                      {dirPath && (
                        <p className="text-[10px] text-slate-500 truncate mt-0.5" title={dirPath}>
                          {dirPath}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono">
                        <span className="text-emerald-400/90">+{h.lines_added || 0}</span>
                        <span className="text-rose-400/90">-{h.lines_deleted || 0}</span>
                        {h.risk_score ? (
                          <span className="text-slate-500 ml-auto">
                            score: {Math.round(h.risk_score)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : gitTab === 'couplings' ? (
            /* TAB 2: CO-COMMITS */
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider px-1">
                Acoplamentos Temporais (Alterados Juntos)
              </div>
              {temporalCouplings.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-500 text-center">
                  Nenhum acoplamento temporal identificado.
                </div>
              ) : (
                temporalCouplings.map((c, idx) => {
                  const fA = (c.file_a || '').split('/').pop();
                  const fB = (c.file_b || '').split('/').pop();

                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/80 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-400 font-medium">Par Acoplado</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                          {c.co_commit_count}x juntos
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-200 truncate" title={c.file_a}>
                        {fA}
                      </div>
                      <div className="text-xs font-semibold text-slate-300 truncate pl-3 border-l-2 border-slate-700" title={c.file_b}>
                        {fB}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* TAB 3: LINHA DO TEMPO DE COMMITS */
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider px-1">
                Linha do Tempo de Commits
              </div>
              {commitsList.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-500 text-center">
                  Nenhum commit encontrado para este escopo.
                </div>
              ) : (
                commitsList.map((c, idx) => {
                  const fullHash = c.commit_hash || c.hash || '';
                  const shortHash = fullHash.slice(0, 7) || 'commit';
                  const dateStr = (c.committed_at || c.date || '').slice(0, 10);
                  const isFix = Boolean(c.is_fix);

                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/80 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-bold text-slate-200">{shortHash}</span>
                        {isFix && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 border border-slate-700 text-slate-300 font-semibold">
                            fix
                          </span>
                        )}
                        <span className="text-slate-500 text-[10px] ml-auto">{dateStr}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 font-sans line-clamp-2 leading-relaxed">
                        {c.message || 'Sem mensagem de commit'}
                      </p>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px]">
                        <span className="text-slate-400 truncate max-w-[140px]">{c.author_name || c.author || 'Autor'}</span>
                        {onInspectNode && (
                          <button
                            onClick={() => onInspectNode({ id: `commit:${fullHash}`, type: 'commit', metadata: c })}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Code className="w-3 h-3 text-slate-400" />
                            <span>Diff</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>
    );
  }

  // ============================================================================
  // CASO C: ELEMENTO DO PROJETO SELECIONADO OU VISÃO GLOBAL DO PROJETO (MODO ARQUITETURA)
  // ============================================================================
  const title = intelData?.name || selectedNode?.name || selectedNode?.label || (selectedId ? selectedId.split('/').pop() : 'Projeto');
  const category = intelData?.category || (selectedId ? (selectedNode?.type === 'file' ? 'Arquivo de Código' : 'Componente Estrutural') : 'Projeto de Software');
  const roleText = intelData?.role || selectedNode?.description || (loadingIntel ? 'Sintetizando papel arquitetural...' : 'Elemento mapeado na arquitetura do software.');
  const elysKnowledge = intelData?.elys_knowledge || 'A ELYS estruturou a compreensão deste elemento e sua participação nos fluxos de dados.';
  const attentionPoints = intelData?.attention_points || [];
  const recentActivity = intelData?.recent_activity;
  const sampleQuestions = intelData?.sample_questions || [
    'Quais são os principais fluxos que passam por aqui?',
    'Existe algum problema de autorização ou inconsistência identificada?'
  ];

  return (
    <aside className="w-96 h-full bg-slate-950/95 border-l border-slate-800 p-4 flex flex-col flex-shrink-0 z-20 backdrop-blur-2xl overflow-y-auto box-border shadow-2xl font-mono text-slate-200 animate-fade-in">
      {/* 1. Identificação do Elemento Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="min-w-0 pr-2">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
            {category}
          </span>
          <h2 className="text-sm font-bold text-slate-100 truncate" title={title}>
            {title}
          </h2>
          {selectedId && (
            <p className="text-[11px] text-slate-500 truncate mt-0.5" title={selectedId}>
              {selectedId.replace(/^comp:/, '').replace(/^file:/, '')}
            </p>
          )}
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer flex-shrink-0"
            title="Fechar Inspector"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {loadingIntel ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-slate-500 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
          <span>Carregando contexto da ELYS...</span>
        </div>
      ) : (
        <div className="mt-3.5 space-y-4 flex-1">
          {/* 2. Responsabilidade e Papel na Arquitetura */}
          <div className="space-y-1.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
              Papel na Arquitetura
            </span>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-200 font-sans leading-relaxed">
              {roleText}
            </div>
          </div>

          {/* 3. Síntese do Conhecimento da ELYS */}
          <div className="space-y-1.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-slate-400" />
              <span>Conhecimento da ELYS</span>
            </span>
            <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/70 text-xs text-slate-300 font-sans leading-relaxed">
              {elysKnowledge}
            </div>
          </div>

          {/* 4. Pontos de Atenção Relevantes */}
          {attentionPoints.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-semibold text-amber-400/90 tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 text-amber-400" />
                <span>Pontos de Atenção</span>
              </span>
              <div className="p-3 rounded-xl bg-slate-900/40 border-l-2 border-amber-500/80 border-y border-r border-slate-800/70 space-y-2">
                {attentionPoints.map((point, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-slate-300 font-sans leading-relaxed">
                    <span className="text-amber-400/80 mt-0.5">•</span>
                    <span>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Histórico ou Atividade Recente */}
          {recentActivity && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900/30 border border-slate-800/50 text-[11px] text-slate-400 font-sans">
              <GitBranch className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              <span className="truncate">{recentActivity}</span>
            </div>
          )}

          {/* 6. Pergunte à ELYS */}
          <div className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
                Pergunte à ELYS
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAskElys('/?')}
                  className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] text-slate-300 font-mono border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  title="Ver dúvidas e perguntas da ELYS sobre este elemento"
                >
                  <span className="text-amber-400 font-semibold">/?</span>
                  <span>Dúvidas</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAskElys('/fx')}
                  className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-[10px] text-slate-300 font-mono border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                  title="Ver análise preventiva de possíveis erros"
                >
                  <span className="text-rose-400 font-semibold">/fx</span>
                  <span>Erros</span>
                </button>
              </div>
            </div>

            {/* Sugestões de Perguntas Rápidas */}
            <div className="space-y-1">
              {sampleQuestions.slice(0, 2).map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAskElys(q)}
                  className="w-full text-left p-2 rounded-lg bg-slate-900/50 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 font-sans flex items-center justify-between gap-1.5 transition-colors cursor-pointer group"
                >
                  <span className="truncate">{q}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-slate-300 flex-shrink-0" />
                </button>
              ))}
            </div>

            {/* Input Rápido para ELYS */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskElys();
              }}
              className="flex items-center gap-1.5 pt-1"
            >
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder={selectedId ? `Questione sobre ${title} (ou use /?, /fx)...` : 'Pergunte à ELYS sobre o projeto (ou use /?, /fx)...'}
                className="flex-1 bg-slate-900 border border-slate-800 focus:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 font-sans focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!customQuestion.trim()}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 transition-colors cursor-pointer flex-shrink-0"
                title="Perguntar à ELYS"
              >
                <Send className="w-3 h-3 text-slate-300" />
              </button>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
};
