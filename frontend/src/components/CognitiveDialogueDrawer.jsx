import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Sparkles,
  HelpCircle,
  ShieldAlert,
  Flame,
  Zap,
  CheckCircle2,
  Send,
  RefreshCw,
  X,
  FileCode,
  ArrowRight,
  Eye,
  CornerDownRight,
  TrendingDown,
  Layers,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import {
  chatWithCognitiveNode,
  resolveCognitiveGap,
  surgicalInvestigateNode,
  fetchCognitiveRegionKnowledge
} from '../services/api';

/**
 * CognitiveDialogueDrawer
 * 
 * Console de Diálogo Cognitivo em Primeira Pessoa com o Software no Espaço 3D.
 * - Inquirição direta do nó fundamentada na Tríade (AST + Git + Memória Declarativa).
 * - Resolução em tempo real de lacunas [Desconhecido] com input do arquiteto.
 * - Investigação cirúrgica no código real.
 * - Dissipação visual imediata da temperatura e da mancha térmica.
 */
export const CognitiveDialogueDrawer = ({
  isOpen,
  onClose,
  node,
  activeDatabaseId,
  cognitiveLens = 'all',
  riskFieldData,
  onRiskFieldUpdated,
  onHighlightNodes,
  onHighlightEdges,
  onFocusNodeIn3D
}) => {
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'unknowns' | 'triad'
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [regionKnowledge, setRegionKnowledge] = useState(null);
  const [resolvingGapIndex, setResolvingGapIndex] = useState(null);
  const [resolutionText, setResolutionText] = useState('');
  const [isResolvingGap, setIsResolvingGap] = useState(false);
  const [coolingNotification, setCoolingNotification] = useState(null);
  const [investigatingGapIndex, setInvestigatingGapIndex] = useState(null);
  const [surgicalResult, setSurgicalResult] = useState(null);

  const messagesEndRef = useRef(null);

  const nodeId = node?.id || '';
  const nodeName = node?.name || node?.label || nodeId;
  const filePath = node?.file_path || (nodeId.startsWith('file:') ? nodeId.replace('file:', '') : null);

  // Recupera dados térmicos do nó
  const nodeRisk = riskFieldData?.nodes ? (
    riskFieldData.nodes[nodeId] ||
    riskFieldData.nodes[nodeId.replace('file:', '')] ||
    riskFieldData.nodes[`file:${filePath}`] ||
    {}
  ) : {};

  const currentTemp = nodeRisk.total_risk || node?.risk_score || 0;
  const riskLevel = nodeRisk.risk_level || 'low';
  const riskColor = nodeRisk.heat_color || '#38bdf8';

  // Carrega conhecimento da região ao abrir
  useEffect(() => {
    let isMounted = true;
    if (!isOpen || !nodeId) return;

    const loadKnowledge = async () => {
      try {
        const kn = await fetchCognitiveRegionKnowledge(activeDatabaseId, nodeId);
        if (isMounted) setRegionKnowledge(kn);
      } catch (e) {
        if (isMounted) setRegionKnowledge(null);
      }
    };

    loadKnowledge();
    return () => { isMounted = false; };
  }, [isOpen, nodeId, activeDatabaseId]);

  // Mensagem inicial de apresentação do nó quando o diálogo se abre
  useEffect(() => {
    if (!isOpen || !nodeId) return;

    const reasons = nodeRisk.risk_reasons?.length > 0 
      ? nodeRisk.risk_reasons.join(', ')
      : 'minhas dependências operam de forma estável';

    const initialGreeting = {
      sender: 'node',
      text: `Olá! Eu sou o componente \`${nodeName}\`. Na lente atual, minha gravidade térmica está em **${currentTemp.toFixed(1)}/100** (${riskLevel.toUpperCase()}). Motivos da minha temperatura: ${reasons}. O que você deseja compreender ou esclarecer sobre mim?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      highlight_nodes: [],
      suggested_actions: [
        { label: "Por que você está tão quente?", action: "why_hot" },
        { label: "Quem depende de você?", action: "who_depends" },
        { label: "Quais são suas lacunas abertas?", action: "list_gaps" }
      ]
    };

    setMessages([initialGreeting]);
  }, [isOpen, nodeId]);

  // Rolagem automática do chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!isOpen || !node) return null;

  // Envio de mensagem livre no chat
  const handleSendMessage = async (textToSend = null) => {
    const text = textToSend || inputMessage;
    if (!text.trim() || isSending) return;

    const userMsg = {
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputMessage('');
    setIsSending(true);

    try {
      const historyPayload = messages.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const res = await chatWithCognitiveNode(activeDatabaseId, nodeId, {
        message: text.trim(),
        lens: cognitiveLens,
        history: historyPayload
      });

      const replyMsg = {
        sender: 'node',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        highlight_nodes: res.highlight_nodes || [],
        highlight_edges: res.highlight_edges || [],
        suggested_actions: res.suggested_actions || []
      };

      setMessages((prev) => [...prev, replyMsg]);

      // Aciona iluminação no 3D
      if (res.highlight_nodes?.length > 0 && onHighlightNodes) {
        onHighlightNodes(res.highlight_nodes);
      }
      if (res.highlight_edges?.length > 0 && onHighlightEdges) {
        onHighlightEdges(res.highlight_edges);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'node',
          text: `Erro ao processar consulta com o componente: ${err.message || 'Falha de comunicação'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  // Resolução de Lacuna via Arquiteto
  const handleResolveGap = async (gapText) => {
    if (!resolutionText.trim() || isResolvingGap) return;
    setIsResolvingGap(true);

    try {
      const res = await resolveCognitiveGap(activeDatabaseId, nodeId, {
        gap_text: gapText,
        resolution_text: resolutionText.trim(),
        resolution_type: 'architect_input',
        node_id: nodeId
      });

      // Notificação de resfriamento
      setCoolingNotification(res.message);

      // Atualiza o conhecimento local
      const kn = await fetchCognitiveRegionKnowledge(activeDatabaseId, nodeId);
      setRegionKnowledge(kn);

      // Notifica o App para atualizar o campo de risco e re-renderizar o 3D com a mancha menor
      if (onRiskFieldUpdated) {
        onRiskFieldUpdated();
      }

      // Adiciona mensagem no chat confirmando o resfriamento
      setMessages((prev) => [
        ...prev,
        {
          sender: 'node',
          text: `🎉 **Lacuna Sanada pelo Arquiteto!**\n> "${resolutionText.trim()}"\n\nMinha temperatura dissipou para **${res.new_risk_score}/100** (${res.delta_risk} pontos). A mancha térmica no canvas 3D foi resfriada.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);

      setResolvingGapIndex(null);
      setResolutionText('');
    } catch (err) {
      console.error('Erro ao resolver lacuna:', err);
    } finally {
      setIsResolvingGap(false);
    }
  };

  // Investigação Cirúrgica no Código
  const handleSurgicalInvestigate = async (gapText, index) => {
    setInvestigatingGapIndex(index);
    setSurgicalResult(null);

    try {
      const res = await surgicalInvestigateNode(activeDatabaseId, nodeId, {
        gap_text: gapText
      });
      setSurgicalResult({ index, ...res });
    } catch (err) {
      console.error('Erro na investigação cirúrgica:', err);
    } finally {
      setInvestigatingGapIndex(null);
    }
  };

  const openUnknowns = regionKnowledge?.unknown || [];
  const provenFacts = regionKnowledge?.facts || [];

  return (
    <div className="fixed inset-y-0 right-0 w-[480px] max-w-full z-50 flex flex-col bg-slate-950/90 backdrop-blur-2xl border-l border-white/10 shadow-2xl transition-all duration-300 font-sans text-slate-200">
      
      {/* 1. Cabeçalho Holográfico do Diálogo */}
      <div className="p-4 border-b border-white/10 bg-gradient-to-r from-slate-900/80 to-slate-950/80 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-white/10"
              style={{ backgroundColor: `${riskColor}22` }}
            >
              <MessageSquare className="w-4 h-4" style={{ color: riskColor }} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-mono font-bold text-white truncate" title={nodeName}>
                {nodeName}
              </h2>
              <span className="text-[10px] text-slate-400 font-mono truncate block">
                {filePath || nodeId}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Badge de Temperatura */}
            <div
              className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 border shrink-0"
              style={{
                backgroundColor: `${riskColor}18`,
                borderColor: `${riskColor}55`,
                color: riskColor
              }}
            >
              <Flame className="w-3 h-3 animate-pulse" />
              <span>{currentTemp.toFixed(1)}/100</span>
            </div>

            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Fechar Diálogo (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lente Ativa & Alerta de Resfriamento */}
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="text-slate-400 flex items-center gap-1">
            <Layers className="w-3 h-3 text-cyan-400" />
            Lente: <strong className="text-cyan-300 uppercase">{cognitiveLens}</strong>
          </span>
          <span className="text-slate-400 flex items-center gap-1">
            <HelpCircle className="w-3 h-3 text-amber-400" />
            Lacunas: <strong className="text-amber-300">{openUnknowns.length}</strong>
          </span>
        </div>

        {/* Notificação de Dissipação Térmica em Tempo Real */}
        {coolingNotification && (
          <div className="mt-1 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-[10px] text-emerald-300 flex items-center gap-2 animate-fadeIn">
            <TrendingDown className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="leading-snug">{coolingNotification}</span>
          </div>
        )}
      </div>

      {/* 2. Barra de Abas */}
      <div className="flex items-center border-b border-white/5 bg-slate-900/40 text-[11px] font-medium px-4">
        <button
          onClick={() => setActiveTab('chat')}
          className={`py-2 px-3 border-b-2 flex items-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'chat'
              ? 'border-cyan-400 text-cyan-300 font-semibold bg-white/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Diálogo Vivo</span>
        </button>

        <button
          onClick={() => setActiveTab('unknowns')}
          className={`py-2 px-3 border-b-2 flex items-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'unknowns'
              ? 'border-amber-400 text-amber-300 font-semibold bg-white/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Sanar Dúvidas ({openUnknowns.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('triad')}
          className={`py-2 px-3 border-b-2 flex items-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'triad'
              ? 'border-indigo-400 text-indigo-300 font-semibold bg-white/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Evidências da Tríade</span>
        </button>
      </div>

      {/* 3. Conteúdo da Aba */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {activeTab === 'chat' && (
          <div className="flex flex-col gap-3 min-h-full justify-between">
            {/* Feed de Mensagens */}
            <div className="space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] p-3 rounded-xl text-xs leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-cyan-600/25 border border-cyan-500/40 text-cyan-100 rounded-br-xs'
                        : m.isError
                        ? 'bg-rose-950/40 border border-rose-500/40 text-rose-200'
                        : 'bg-slate-900/80 border border-white/10 text-slate-200 rounded-bl-xs shadow-lg'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.text}</div>

                    {/* Símbolos e Nós Conectados Citados para Spotlight 3D */}
                    {m.highlight_nodes?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1 items-center">
                        <span className="text-[10px] text-slate-400 font-mono">Conexões citadas:</span>
                        {m.highlight_nodes.map((hn, hIdx) => (
                          <button
                            key={hIdx}
                            onClick={() => onFocusNodeIn3D && onFocusNodeIn3D(hn)}
                            className="px-1.5 py-0.5 rounded bg-cyan-950/70 hover:bg-cyan-800/80 text-cyan-300 border border-cyan-500/30 text-[9px] font-mono flex items-center gap-1 transition-all cursor-pointer"
                            title="Focar este nó no Canvas 3D"
                          >
                            <Eye className="w-2.5 h-2.5" />
                            <span>{hn.split('/').pop()}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Sugestões de Ação na Resposta */}
                    {m.suggested_actions?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-1">
                        {m.suggested_actions.map((act, aIdx) => (
                          <button
                            key={aIdx}
                            onClick={() => {
                              if (act.action === 'resolve_gap') {
                                setActiveTab('unknowns');
                              } else {
                                handleSendMessage(act.label);
                              }
                            }}
                            className="text-left px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[10px] text-cyan-200 hover:text-cyan-100 border border-white/5 flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span>⚡ {act.label}</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-0.5 px-1 font-mono">
                    {m.timestamp}
                  </span>
                </div>
              ))}
              {isSending && (
                <div className="flex items-center gap-2 text-cyan-300 text-xs italic p-2 bg-slate-900/40 rounded-lg border border-cyan-500/20 animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>O componente está consultando a AST, Git e regras...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Aba 2: Sanar Dúvidas e Lacunas [Desconhecido] */}
        {activeTab === 'unknowns' && (
          <div className="space-y-3">
            <div className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Estas são as dúvidas que o software ainda não conseguiu provar sozinho no código.
                Ao responder, você converte a dúvida em <strong>fato documentado</strong> e a mancha térmica dissipa no 3D!
              </span>
            </div>

            {openUnknowns.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs italic">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                <span>Nenhuma lacuna crítica aberta. Esta região está com conhecimento consolidado (Evergreen)!</span>
              </div>
            ) : (
              openUnknowns.map((gap, gIdx) => {
                const isResolvingThis = resolvingGapIndex === gIdx;
                const isInvestigatingThis = investigatingGapIndex === gIdx;
                const hasSurgicalForThis = surgicalResult && surgicalResult.index === gIdx;

                return (
                  <div
                    key={gIdx}
                    className="p-3 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col gap-2 hover:border-amber-500/30 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-200 leading-snug">
                        {gap}
                      </span>
                    </div>

                    {/* Ações da Lacuna */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => {
                          setResolvingGapIndex(isResolvingThis ? null : gIdx);
                          setResolutionText('');
                        }}
                        className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[10px] font-mono font-medium flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <CornerDownRight className="w-3 h-3" />
                        <span>{isResolvingThis ? 'Cancelar' : '💡 Esclarecer Regra'}</span>
                      </button>

                      <button
                        onClick={() => handleSurgicalInvestigate(gap, gIdx)}
                        disabled={isInvestigatingThis}
                        className="px-2 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-[10px] font-mono font-medium flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isInvestigatingThis ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" />
                            <span>Inspecionando...</span>
                          </>
                        ) : (
                          <>
                            <FileCode className="w-3 h-3" />
                            <span>🔬 Investigar Código</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Formulário de Esclarecimento do Arquiteto */}
                    {isResolvingThis && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex flex-col gap-2 animate-fadeIn">
                        <textarea
                          value={resolutionText}
                          onChange={(e) => setResolutionText(e.target.value)}
                          placeholder="Digite a resposta técnica ou regra de negócio (ex: 'O controller usa fila RabbitMQ e possui timeout de 60s')..."
                          rows={2}
                          className="w-full p-2 rounded-lg bg-black/50 border border-amber-500/40 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          onClick={() => handleResolveGap(gap)}
                          disabled={!resolutionText.trim() || isResolvingGap}
                          className="self-end px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isResolvingGap ? (
                            <>
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              <span>Gravando & Esfriando...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Consolidar & Dissipar Mancha</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Resultado da Investigação Cirúrgica */}
                    {hasSurgicalForThis && (
                      <div className="mt-2 p-2.5 rounded-lg bg-black/60 border border-indigo-500/40 text-[10px] space-y-1.5 animate-fadeIn">
                        <div className="flex items-center gap-1 text-indigo-300 font-bold">
                          <Sparkles className="w-3 h-3 text-indigo-400" />
                          <span>Evidência Localizada no Código Real:</span>
                        </div>
                        <p className="text-slate-300">{surgicalResult.evidence_text}</p>
                        {surgicalResult.code_snippet && (
                          <pre className="p-1.5 rounded bg-slate-950 font-mono text-[9px] text-cyan-200 overflow-x-auto border border-white/5">
                            {surgicalResult.code_snippet}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Aba 3: Evidências da Tríade */}
        {activeTab === 'triad' && (
          <div className="space-y-3 text-xs">
            {/* AST & Símbolos */}
            <div className="p-3 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
              <span className="text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                Símbolos & Centralidade AST
              </span>
              <p className="text-slate-400 text-[11px]">
                Nó: <code className="text-slate-200">{nodeId}</code>
              </p>
              {node?.methods?.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-mono">Métodos Identificados:</span>
                  <div className="flex flex-wrap gap-1">
                    {node.methods.map((m, mIdx) => (
                      <span key={mIdx} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/5 font-mono text-[10px] text-slate-300">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Git Churn */}
            <div className="p-3 rounded-xl bg-slate-900/60 border border-white/10 space-y-1.5">
              <span className="text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Histórico & Pressão Git
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div className="p-2 rounded bg-black/40 border border-white/5">
                  <span className="text-slate-500 block text-[9px] font-mono">COMMITS</span>
                  <strong className="text-white text-sm">{nodeRisk.commits_count || 0}</strong>
                </div>
                <div className="p-2 rounded bg-black/40 border border-white/5">
                  <span className="text-slate-500 block text-[9px] font-mono">CHURN TOTAL</span>
                  <strong className="text-amber-300 text-sm">{nodeRisk.total_churn || 0} lns</strong>
                </div>
              </div>
            </div>

            {/* Fatos Provados na Mente Declarativa */}
            <div className="p-3 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
              <span className="text-[11px] font-mono font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Fatos Comprovados pela Mente ({provenFacts.length})
              </span>
              {provenFacts.length === 0 ? (
                <span className="text-slate-500 italic text-[11px]">Nenhum fato consolidado ainda.</span>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {provenFacts.map((f, fIdx) => (
                    <div key={fIdx} className="p-1.5 rounded bg-black/40 border-l-2 border-emerald-500 text-[10px] text-slate-300">
                      {f}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Barra Inferior de Entrada de Mensagem (Apenas na aba Chat) */}
      {activeTab === 'chat' && (
        <div className="p-3 border-t border-white/10 bg-slate-950/90 flex flex-col gap-2">
          {/* Sugestões Rápidas de Prompt */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px] font-mono text-slate-400">
            <button
              onClick={() => handleSendMessage('Por que sua temperatura está alta?')}
              className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 hover:text-white border border-white/5 shrink-0 transition-colors cursor-pointer"
            >
              🔥 Por que está quente?
            </button>
            <button
              onClick={() => handleSendMessage('Quem depende de você no sistema?')}
              className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 hover:text-white border border-white/5 shrink-0 transition-colors cursor-pointer"
            >
              🌐 Quem te chama?
            </button>
            <button
              onClick={() => handleSendMessage('O que acontece se o banco ou servidor falhar?')}
              className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 hover:text-white border border-white/5 shrink-0 transition-colors cursor-pointer"
            >
              ⚡ E se falhar?
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={`Converse com ${nodeName}...`}
              disabled={isSending}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isSending}
              className="p-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-cyan-600/20"
              title="Enviar (Enter)"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
