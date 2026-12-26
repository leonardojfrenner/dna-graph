import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  X,
  Send,
  ShieldAlert,
  Layers,
  GitBranch,
  CheckCircle2,
  Loader2,
  Code,
  Folder,
  FileCode,
  User,
  MessageSquare,
  Trash2,
  Minus,
  Maximize2,
  Plus,
  Edit2,
  Check,
  CopyPlus
} from 'lucide-react';
import { fetchElysContext } from '../services/api';

/**
 * Utilitário para renderizar badges discretos de nomenclaturas do projeto
 * (Pastas, arquivos de código e classes/símbolos)
 */
const renderCodeBadge = (val, key) => {
  const cleanVal = String(val).trim();
  if (!cleanVal) return null;

  const isFolder = cleanVal.endsWith('/') || (cleanVal.includes('/') && !cleanVal.includes('.'));
  const isFile = /\.[a-zA-Z0-9]+$/.test(cleanVal);

  if (isFolder) {
    return (
      <span
        key={key}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] font-mono text-cyan-300/90 font-medium select-all shadow-sm"
      >
        <Folder className="w-3 h-3 text-cyan-400/75 flex-shrink-0 inline" />
        <span>{cleanVal}</span>
      </span>
    );
  }

  if (isFile) {
    return (
      <span
        key={key}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-200 font-medium select-all shadow-sm"
      >
        <FileCode className="w-3 h-3 text-slate-400 flex-shrink-0 inline" />
        <span>{cleanVal}</span>
      </span>
    );
  }

  return (
    <span
      key={key}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-300/90 font-medium select-all shadow-sm"
    >
      <Code className="w-3 h-3 text-emerald-400/75 flex-shrink-0 inline" />
      <span>{cleanVal}</span>
    </span>
  );
};

/**
 * Parser inline que elimina asteriscos brutos (** e *) e dá destaque sóbrio
 * a caminhos e nomenclaturas do projeto com ícones suaves, preservando snake_case.
 */
const parseInlineMarkdown = (text) => {
  if (!text) return null;

  const tokenRegex = /(\*\*[^*]+\*\*|(?<!\*)\*(?!\s)[^*\n]+?(?<!\s)\*(?!\*)|`[^`]+`|\b(?:app|resources|routes|config|database|src|public|tests?)\/[a-zA-Z0-9_./\-]+(?:\.[a-zA-Z0-9]+)?|\b[A-Za-z0-9_]+\.(?:php|js|jsx|ts|tsx|py|json|blade\.php|sql|md|ya?ml)\b)/g;

  const elements = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      elements.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      elements.push(
        <strong key={`bold-${match.index}`} className="font-semibold text-slate-100">
          {parseInlineMarkdown(inner)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const inner = token.slice(1, -1);
      elements.push(
        <em key={`italic-${match.index}`} className="italic text-slate-200/95">
          {parseInlineMarkdown(inner)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const codeVal = token.slice(1, -1);
      elements.push(renderCodeBadge(codeVal, `code-${match.index}`));
    } else {
      elements.push(renderCodeBadge(token, `path-${match.index}`));
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    elements.push(text.slice(lastIndex));
  }

  return elements;
};

/**
 * Renderizador de parágrafos, cabeçalhos e listas markdown sem caracteres brutos de controle
 */
export const FormattedMarkdown = ({ content, className = '' }) => {
  if (!content) return null;

  const lines = String(content).split('\n');

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((line, lIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lIdx} className="h-1" />;
        }

        // Cabeçalhos Markdown (#, ##, ###, ####) -> subtítulos tipográficos limpos
        const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch) {
          const level = headingMatch[1].length;
          const headingText = headingMatch[2].trim();
          const headingClass =
            level <= 2
              ? 'text-[13px] font-semibold text-slate-100 pt-2 pb-0.5 tracking-tight'
              : 'text-xs font-semibold text-slate-100/95 pt-1.5 pb-0.5';
          return (
            <h4 key={lIdx} className={headingClass}>
              {parseInlineMarkdown(headingText)}
            </h4>
          );
        }

        // Lista numerada (1. ..., 2. ...)
        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={lIdx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
              <span className="text-slate-400 font-semibold flex-shrink-0 text-[11px] mt-0.5">
                {numberedMatch[1]}
              </span>
              <div className="flex-1">{parseInlineMarkdown(numberedMatch[2])}</div>
            </div>
          );
        }

        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ');
        const cleanLine = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : line;

        if (isBullet) {
          return (
            <div key={lIdx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
              <span className="text-slate-500 mt-1 flex-shrink-0 text-[10px]">•</span>
              <div className="flex-1">{parseInlineMarkdown(cleanLine)}</div>
            </div>
          );
        }

        return (
          <p key={lIdx} className="text-xs leading-relaxed text-slate-300">
            {parseInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
};

/**
 * Extrai um tópico conciso e significativo para nomear a aba automaticamente pela ELYS
 */
const extractTopicFromQuestion = (question, currentTitle) => {
  if (!question) return currentTitle || 'Conversa';
  const q = question.trim().toLowerCase();

  const cleanCurrent = (currentTitle || 'Elemento').split(' • ')[0];

  if (q.includes('/fx') || q.includes('erro') || q.includes('falha') || q.includes('problema') || q.includes('bug')) {
    return `Riscos • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('/?') || q.includes('dúvida') || q.includes('duvida')) {
    return `Dúvidas • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('como funciona') || q.includes('funcionamento') || q.includes('explica') || q.includes('explique')) {
    return `Funcionamento • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('método') || q.includes('metodo') || q.includes('função') || q.includes('funcao')) {
    return `Métodos • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('dependência') || q.includes('dependencia') || q.includes('import')) {
    return `Dependências • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('fluxo') || q.includes('pipeline') || q.includes('data flow')) {
    return `Fluxo de Dados • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('rota') || q.includes('endpoint') || q.includes('controller')) {
    return `Rotas • ${cleanCurrent}`.substring(0, 26);
  }
  if (q.includes('arquitetura') || q.includes('estrutura')) {
    return `Arquitetura • ${cleanCurrent}`.substring(0, 26);
  }

  // Pega palavras-chave limpas da pergunta
  const cleanWords = question
    .replace(/[?!,.:;]/g, '')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 2 &&
        !['qual', 'quais', 'como', 'onde', 'porque', 'quando', 'esse', 'essa', 'este', 'esta', 'para', 'com', 'que', 'por', 'sobre', 'diga', 'fale', 'mostre'].includes(
          w.toLowerCase()
        )
    );

  if (cleanWords.length > 0) {
    const summary = cleanWords.slice(0, 3).join(' ');
    return summary.charAt(0).toUpperCase() + summary.slice(1).substring(0, 24);
  }

  return (currentTitle || 'Conversa').substring(0, 24);
};

/**
 * ELYS — Card Flutuante de Diálogo e Inteligência Contextual com MÚLTIPLAS ABAS
 * - Suporta abas de conversas simultâneas no mesmo card.
 * - Renomeação manual de abas (duplo clique ou ícone de lápis).
 * - Renomeação automática pela ELYS a partir do assunto da conversa (para não se perder).
 * - Movimentação livre (Drag & Drop) e minimização dock compacta.
 */
export const ElysFloatingCard = ({
  cardId,
  isOpen = true,
  isMinimized = false,
  position = { x: 24, y: 64 },
  zIndex = 50,
  onClose,
  onToggleMinimize,
  onBringToFront,
  onUpdatePosition,
  onOpenNewCard = null,
  databaseId,
  activeDatabaseId,
  projectName,
  selectedNode,
  onSelectNode,
  onInspectNode,
  initialQuestion = null
}) => {
  const effectiveDbId = databaseId || activeDatabaseId;
  const displayProjectName = projectName || effectiveDbId?.replace(/_/g, ' ') || 'Projeto';

  // Helper para construir um objeto de aba limpo e isolado
  const buildTabObject = useCallback((node = null, customTitle = null, initQ = null) => {
    const selId = typeof node === 'string' ? node : node?.id || null;
    const rawName = node?.name || node?.label || (selId ? selId.split('/').pop().split('#').pop() : null);
    const title = customTitle || rawName || displayProjectName || 'Geral';
    return {
      id: `tab_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title,
      isCustomTitle: Boolean(customTitle),
      node: node || null,
      nodeId: selId,
      nodeName: rawName,
      chatHistory: [],
      questionInput: initQ || '',
      contextData: null,
      activeSection: 'dialogue',
      loadingContext: false,
      askingQuestion: false,
      initialQuestion: initQ || null
    };
  }, [displayProjectName]);

  // Coleção de abas dentro desta janela
  const [tabs, setTabs] = useState(() => [buildTabObject(selectedNode, null, initialQuestion)]);
  const [activeTabId, setActiveTabId] = useState(() => tabs[0]?.id);

  // Controle de renomeação de abas (inline)
  const [editingTabId, setEditingTabId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Posição e controle de arrasto (drag and drop)
  const [pos, setPos] = useState(position || { x: 24, y: 64 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, posX: 24, posY: 64 });

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Aba atualmente selecionada
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0] || null;

  // Sincroniza posição externa inicial
  useEffect(() => {
    if (position && !isDragging) {
      setPos(position);
    }
  }, [position, isDragging]);

  // Sincroniza quando o nó selecionado no grafo 3D muda externamente
  const prevSelectedNodeIdRef = useRef(
    selectedNode ? (typeof selectedNode === 'string' ? selectedNode : selectedNode?.id) : null
  );
  const loadingTabIdsRef = useRef(new Set());

  useEffect(() => {
    if (!selectedNode) return;
    const selId = typeof selectedNode === 'string' ? selectedNode : selectedNode.id;
    if (!selId || prevSelectedNodeIdRef.current === selId) return;
    prevSelectedNodeIdRef.current = selId;

    setTabs((prevTabs) => {
      // Se já existe uma aba para esse nó, apenas foca nela
      const existing = prevTabs.find((t) => t.nodeId === selId);
      if (existing) {
        setActiveTabId(existing.id);
        return prevTabs;
      }
      // Cria nova aba associada a esse nó
      const newTab = buildTabObject(selectedNode, null, initialQuestion);
      setActiveTabId(newTab.id);
      return [...prevTabs, newTab];
    });
  }, [selectedNode, buildTabObject, initialQuestion]);

  // Auto-foco suave no input ao trocar de aba ou desminimizar
  useEffect(() => {
    if (isOpen && !isMinimized && activeTab) {
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 80);
    }
  }, [isOpen, isMinimized, activeTabId]);

  // Auto-scroll para o fim da conversa na aba ativa
  useEffect(() => {
    if (activeTab?.activeSection === 'dialogue' && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTab?.chatHistory, activeTab?.askingQuestion, activeTab?.activeSection, isMinimized]);

  // Carrega inteligência contextual automaticamente para a aba ativa (se ainda não carregada)
  useEffect(() => {
    if (!isOpen || !activeTabId) return;

    // Busca o snapshot da aba ativa
    const currentTab = tabs.find((t) => t.id === activeTabId);
    if (!currentTab || currentTab.contextData || loadingTabIdsRef.current.has(activeTabId)) {
      return;
    }

    loadingTabIdsRef.current.add(activeTabId);
    const currentTabId = activeTabId;
    const targetNodeId = currentTab.nodeId;
    const q = currentTab.initialQuestion ? currentTab.initialQuestion.trim() : null;
    const nextHistory = q ? [{ role: 'user', content: q }] : [];

    setTabs((prev) =>
      prev.map((t) => (t.id === currentTabId ? { ...t, loadingContext: true } : t))
    );

    let isEffectActive = true;

    fetchElysContext(effectiveDbId, targetNodeId, q, nextHistory)
      .then((res) => {
        loadingTabIdsRef.current.delete(currentTabId);
        if (!isEffectActive) return;

        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== currentTabId) return t;
            const nextChat = res?.answer && q
              ? [...nextHistory, { id: `a-${Date.now()}`, role: 'assistant', content: res.answer }]
              : t.chatHistory;
            return {
              ...t,
              contextData: res,
              chatHistory: nextChat,
              loadingContext: false
            };
          })
        );
      })
      .catch((err) => {
        loadingTabIdsRef.current.delete(currentTabId);
        if (!isEffectActive) return;

        setTabs((prev) =>
          prev.map((t) => (t.id === currentTabId ? { ...t, contextData: null, loadingContext: false } : t))
        );
      });

    return () => {
      isEffectActive = false;
      loadingTabIdsRef.current.delete(currentTabId);
    };
  }, [isOpen, activeTabId, effectiveDbId]);

  if (!isOpen || !activeTab) return null;

  // Gerenciamento de Abas
  const handleCreateNewTab = () => {
    const newTab = buildTabObject(null, `Nova Conversa ${tabs.length + 1}`);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setEditingTabId(newTab.id);
    setEditingTitle(newTab.title);
  };

  const handleStartRenameTab = (tabId) => {
    const target = tabs.find((t) => t.id === tabId);
    if (!target) return;
    setEditingTabId(tabId);
    setEditingTitle(target.title);
  };

  const handleSaveRename = (tabId) => {
    const cleanTitle = editingTitle.trim();
    if (cleanTitle) {
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, title: cleanTitle, isCustomTitle: true } : t))
      );
    }
    setEditingTabId(null);
  };

  const handleCloseTab = (tabIdToClose) => {
    if (tabs.length <= 1) {
      if (onClose) onClose();
      return;
    }
    const idx = tabs.findIndex((t) => t.id === tabIdToClose);
    const remaining = tabs.filter((t) => t.id !== tabIdToClose);
    setTabs(remaining);
    if (activeTabId === tabIdToClose) {
      const nextActive = remaining[Math.max(0, idx - 1)] || remaining[0];
      setActiveTabId(nextActive.id);
    }
  };

  // Lógica de Arrasto pelo Cabeçalho
  const handlePointerDownHeader = (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;

    if (onBringToFront) onBringToFront();

    setIsDragging(true);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      posX: pos.x,
      posY: pos.y
    };

    const handlePointerMove = (moveEvt) => {
      const dx = moveEvt.clientX - dragStartRef.current.mouseX;
      const dy = moveEvt.clientY - dragStartRef.current.mouseY;

      const cardW = isMinimized ? 280 : 520;
      const maxX = Math.max(10, window.innerWidth - cardW - 10);
      const maxY = Math.max(50, window.innerHeight - (isMinimized ? 50 : 100));

      const nextX = Math.max(10, Math.min(maxX, dragStartRef.current.posX + dx));
      const nextY = Math.max(54, Math.min(maxY, dragStartRef.current.posY + dy));

      setPos({ x: nextX, y: nextY });
    };

    const handlePointerUp = (upEvt) => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);

      const dx = upEvt.clientX - dragStartRef.current.mouseX;
      const dy = upEvt.clientY - dragStartRef.current.mouseY;

      const cardW = isMinimized ? 280 : 520;
      const maxX = Math.max(10, window.innerWidth - cardW - 10);
      const maxY = Math.max(50, window.innerHeight - (isMinimized ? 50 : 100));

      const finalX = Math.max(10, Math.min(maxX, dragStartRef.current.posX + dx));
      const finalY = Math.max(54, Math.min(maxY, dragStartRef.current.posY + dy));

      if (onUpdatePosition) {
        onUpdatePosition({ x: finalX, y: finalY });
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  // Envio de Pergunta na Aba Ativa
  const handleAskElys = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const q = activeTab.questionInput?.trim();
    if (!q || activeTab.askingQuestion) return;

    // Se o usuário ainda não deu um nome manual à aba, a ELYS nomeia automaticamente
    let autoTitle = activeTab.title;
    if (!activeTab.isCustomTitle) {
      autoTitle = extractTopicFromQuestion(q, activeTab.nodeName || activeTab.title);
    }

    const userMessage = { id: `u-${Date.now()}`, role: 'user', content: q };
    const updatedHistory = [...(activeTab.chatHistory || []), userMessage];
    const currentTabId = activeTab.id;

    setTabs((prev) =>
      prev.map((t) =>
        t.id === currentTabId
          ? {
              ...t,
              title: autoTitle,
              chatHistory: updatedHistory,
              questionInput: '',
              askingQuestion: true,
              activeSection: 'dialogue'
            }
          : t
      )
    );

    try {
      const res = await fetchElysContext(effectiveDbId, activeTab.nodeId, q, updatedHistory);
      // Se a ELYS do backend retornou um suggested_topic e a aba não foi renomeada manualmente
      const refinedTitle = (!activeTab.isCustomTitle && res?.suggested_topic)
        ? res.suggested_topic
        : autoTitle;

      setTabs((prev) =>
        prev.map((t) =>
          t.id === currentTabId
            ? {
                ...t,
                title: refinedTitle,
                contextData: res,
                chatHistory: res?.answer
                  ? [...updatedHistory, { id: `a-${Date.now()}`, role: 'assistant', content: res.answer }]
                  : updatedHistory,
                askingQuestion: false
              }
            : t
        )
      );
    } catch (err) {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === currentTabId
            ? {
                ...t,
                chatHistory: [
                  ...updatedHistory,
                  {
                    id: `err-${Date.now()}`,
                    role: 'assistant',
                    content: 'Não foi possível analisar o elemento no momento. Verifique se o backend está ativo.'
                  }
                ],
                askingQuestion: false
              }
            : t
        )
      );
    }
  };

  const handleClearChat = () => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, chatHistory: [] } : t))
    );
  };

  const handleQuickShortcut = (cmd) => {
    let autoTitle = activeTab.title;
    if (!activeTab.isCustomTitle) {
      autoTitle = cmd === '/fx' ? `Riscos • ${activeTab.nodeName || 'Elemento'}` : `Dúvidas • ${activeTab.nodeName || 'Elemento'}`;
    }

    const userMessage = { id: `u-${Date.now()}`, role: 'user', content: cmd };
    const updatedHistory = [...(activeTab.chatHistory || []), userMessage];
    const currentTabId = activeTab.id;

    setTabs((prev) =>
      prev.map((t) =>
        t.id === currentTabId
          ? {
              ...t,
              title: autoTitle,
              chatHistory: updatedHistory,
              askingQuestion: true,
              activeSection: 'dialogue'
            }
          : t
      )
    );

    fetchElysContext(effectiveDbId, activeTab.nodeId, cmd, updatedHistory)
      .then((res) => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === currentTabId
              ? {
                  ...t,
                  contextData: res,
                  chatHistory: res?.answer
                    ? [...updatedHistory, { id: `a-${Date.now()}`, role: 'assistant', content: res.answer }]
                    : updatedHistory,
                  askingQuestion: false
                }
              : t
          )
        );
      })
      .catch(() => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === currentTabId
              ? {
                  ...t,
                  chatHistory: [
                    ...updatedHistory,
                    { id: `err-${Date.now()}`, role: 'assistant', content: 'Erro ao consultar a ELYS para o atalho.' }
                  ],
                  askingQuestion: false
                }
              : t
          )
        );
      });
  };

  const preventiveCount = activeTab.contextData?.preventive_issues?.length || 0;
  const totalMsgs = tabs.reduce((acc, t) => acc + (t.chatHistory?.length || 0), 0);

  // RENDERIZAÇÃO 1: ESTADO MINIMIZADO (Cápsula Flutuante Compacta e Arrastável)
  if (isMinimized) {
    return (
      <div
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          zIndex: zIndex || 50
        }}
        onClick={() => {
          if (onBringToFront) onBringToFront();
        }}
        onPointerDown={handlePointerDownHeader}
        className={`fixed flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/95 border border-slate-700/80 shadow-2xl backdrop-blur-xl text-slate-200 font-mono text-xs cursor-move select-none animate-fade-in group hover:border-cyan-500/50 transition-colors pointer-events-auto ${
          isDragging ? 'cursor-grabbing opacity-90' : ''
        }`}
      >
        <div className="w-4 h-4 rounded-md bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
        </div>
        <span className="font-semibold text-slate-200 truncate max-w-[130px]">
          {activeTab.title}
        </span>
        {tabs.length > 1 && (
          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] text-cyan-300 font-medium">
            +{tabs.length - 1} abas
          </span>
        )}
        {totalMsgs > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">
            {totalMsgs}
          </span>
        )}
        <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-slate-800">
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleMinimize) onToggleMinimize();
            }}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer transition-colors"
            title="Expandir card de diálogo"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onClose) onClose();
            }}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer transition-colors"
            title="Fechar card"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // RENDERIZAÇÃO 2: CARD FLUTUANTE EXPANDIDO COM BARRA DE ABAS
  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        zIndex: zIndex || 50
      }}
      onClick={() => {
        if (onBringToFront) onBringToFront();
      }}
      className={`fixed w-[520px] max-w-[calc(100vw-2rem)] h-[600px] max-h-[calc(100vh-4.5rem)] flex flex-col rounded-2xl bg-slate-950/95 border border-slate-800 shadow-2xl backdrop-blur-xl text-slate-100 font-mono animate-fade-in pointer-events-auto ${
        isDragging ? 'opacity-95' : ''
      }`}
    >
      {/* Top Header Bar — Arrastável (Drag Handle) */}
      <div
        onPointerDown={handlePointerDownHeader}
        className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800/80 bg-slate-900/40 rounded-t-2xl flex-shrink-0 cursor-move select-none"
        title="Clique e arraste para movimentar a caixa de diálogo pela tela"
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <div className="w-5 h-5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-3 h-3 text-cyan-400" />
          </div>
          <span className="text-xs font-bold tracking-wider text-slate-200">
            ELYS
          </span>
          <span className="text-slate-600">•</span>
          <span className="text-[11px] text-slate-400 truncate max-w-[200px]">
            {displayProjectName}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* Botão de Nova Janela (se suportado pelo parent) */}
          {onOpenNewCard && (
            <button
              onClick={onOpenNewCard}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
              title="Abrir outra janela flutuante independente"
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>
          )}

          {activeTab.chatHistory?.length > 0 && activeTab.activeSection === 'dialogue' && (
            <button
              onClick={handleClearChat}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800/60 transition-colors cursor-pointer"
              title="Limpar mensagens desta aba"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Botão de Minimizar */}
          <button
            onClick={onToggleMinimize}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
            title="Minimizar card"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          {/* Botão de Fechar */}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
            title="Fechar card"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BARRA DE MÚLTIPLAS ABAS (TABS STRIP) */}
      <div className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900/60 border-b border-slate-800/70 overflow-x-auto scrollbar-none flex-shrink-0 select-none">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const isEditing = editingTabId === tab.id;

          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                handleStartRenameTab(tab.id);
              }}
              className={`group relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all border select-none max-w-[170px] ${
                isActive
                  ? 'bg-slate-800/95 text-slate-100 border-slate-700/80 shadow-sm'
                  : 'bg-slate-950/40 text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border-transparent'
              }`}
              title="Clique para alternar. Dê duplo clique para renomear."
            >
              <Sparkles className={`w-3 h-3 flex-shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />

              {isEditing ? (
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <input
                    autoFocus
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRename(tab.id);
                      if (e.key === 'Escape') setEditingTabId(null);
                    }}
                    onBlur={() => handleSaveRename(tab.id)}
                    className="bg-slate-950 text-slate-100 text-[11px] px-1 py-0.5 rounded border border-cyan-500/70 outline-none w-24 font-sans"
                  />
                  <button
                    onClick={() => handleSaveRename(tab.id)}
                    className="p-0.5 text-cyan-400 hover:text-cyan-300"
                    title="Salvar nome da aba"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <span className="truncate text-[11px] font-sans font-medium" title={tab.title}>
                  {tab.title}
                </span>
              )}

              {/* Botão de Renomear Rápido (Lápis) */}
              {!isEditing && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartRenameTab(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-500 hover:text-slate-200 transition-opacity flex-shrink-0"
                  title="Renomear aba"
                >
                  <Edit2 className="w-2.5 h-2.5" />
                </button>
              )}

              {/* Botão de Fechar Aba */}
              {tabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded text-slate-500 hover:text-rose-300 hover:bg-slate-700/50 transition-colors ml-0.5 flex-shrink-0"
                  title="Fechar aba"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {/* Botão + (Nova Aba) */}
        <button
          onClick={handleCreateNewTab}
          className="flex items-center justify-center p-1 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer flex-shrink-0"
          title="Abrir nova aba de conversa (+)"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Segmented Control — Visões da Aba Ativa */}
      <div className="px-3 pt-2 pb-1 flex-shrink-0 border-b border-slate-800/40">
        <div className="flex items-center p-1 rounded-xl bg-slate-900/60 border border-slate-800/70 text-xs">
          <button
            onClick={() =>
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, activeSection: 'dialogue' } : t))
              )
            }
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab.activeSection === 'dialogue'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
            <span>Diálogo</span>
            {(activeTab.chatHistory?.length || 0) > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-bold">
                {activeTab.chatHistory.length}
              </span>
            )}
          </button>

          <button
            onClick={() =>
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, activeSection: 'context' } : t))
              )
            }
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab.activeSection === 'context'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <span>{activeTab.nodeId ? 'Conhecimento' : 'Visão'}</span>
          </button>

          <button
            onClick={() =>
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, activeSection: 'preventive' } : t))
              )
            }
            className={`flex-1 py-1.5 px-2 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab.activeSection === 'preventive'
                ? 'bg-slate-800 text-slate-100 shadow-sm border border-slate-700/50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
            <span>Possíveis Erros</span>
            {preventiveCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                {preventiveCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Scrollable Body da Aba Ativa */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0 select-text">
        {/* ABA 1: DIÁLOGO (FLUXO CONTÍNUO DE CONVERSA) */}
        {activeTab.activeSection === 'dialogue' && (
          <div className="space-y-3">
            {/* Mensagem Inicial de Abertura da ELYS sobre o Elemento ou Projeto */}
            <div className="flex flex-col items-start space-y-1">
              <span className="text-[10px] text-cyan-400/90 font-mono flex items-center gap-1 font-semibold">
                <Sparkles className="w-3 h-3 text-cyan-400" />
                ELYS
              </span>
              <div className="max-w-[96%] rounded-2xl rounded-tl-sm bg-slate-900/80 border border-slate-800/80 p-3.5 text-xs text-slate-200 shadow-sm">
                {activeTab.loadingContext && !activeTab.contextData ? (
                  <div className="flex items-center gap-2 text-slate-400 text-xs font-mono">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                    <span>Sintetizando inteligência arquitetural...</span>
                  </div>
                ) : activeTab.nodeId ? (
                  <FormattedMarkdown
                    content={`Olá! Estou analisando o elemento **${activeTab.nodeName || 'selecionado'}**.\n\n${activeTab.contextData?.purpose_summary || 'Componente arquitetural ativo.'}\n\nComo posso ajudar você a explorá-lo?`}
                  />
                ) : (
                  <FormattedMarkdown
                    content={`Olá! Estou acompanhando a arquitetura de **${displayProjectName}**.\n\n${activeTab.contextData?.purpose_summary || 'Visão global dos módulos e fluxos do sistema.'}\n\nComo posso ajudar você a explorá-lo?`}
                  />
                )}
              </div>
            </div>

            {/* Mensagens da Conversa (O que o usuário manda NUNCA some) */}
            {(activeTab.chatHistory || []).map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id || idx}
                  className={`flex flex-col space-y-1 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                    {isUser ? (
                      <>
                        <User className="w-3 h-3 text-slate-400" />
                        <span>Você</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 text-cyan-400" />
                        <span>ELYS</span>
                      </>
                    )}
                  </span>
                  <div
                    className={`max-w-[96%] rounded-2xl p-3.5 text-xs shadow-sm leading-relaxed ${
                      isUser
                        ? 'rounded-tr-sm bg-slate-800 border border-slate-700/80 text-slate-100 font-sans'
                        : 'rounded-tl-sm bg-slate-900/90 border border-slate-800 text-slate-200 font-sans'
                    }`}
                  >
                    <FormattedMarkdown content={msg.content} />
                  </div>
                </div>
              );
            })}

            {/* Loading Indicator quando ELYS está respondendo */}
            {activeTab.askingQuestion && (
              <div className="flex flex-col items-start space-y-1">
                <span className="text-[10px] text-cyan-400/90 font-mono flex items-center gap-1 font-semibold">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  ELYS
                </span>
                <div className="rounded-2xl rounded-tl-sm bg-slate-900/80 border border-slate-800 p-3 text-xs text-slate-400 flex items-center gap-2 font-mono">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>Analisando grafo, contratos e histórico...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}

        {/* ABA 2: CONHECIMENTO & RESPONSABILIDADE */}
        {activeTab.activeSection === 'context' && (
          <>
            {activeTab.loadingContext && !activeTab.contextData ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                <span>Carregando síntese do elemento...</span>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Card 1: Responsabilidade */}
                <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase font-mono">
                      Responsabilidade
                    </span>
                    {activeTab.node && (
                      <button
                        onClick={() => onInspectNode && onInspectNode(activeTab.node)}
                        className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        &lt;&gt; Ver Código
                      </button>
                    )}
                  </div>
                  <FormattedMarkdown
                    content={activeTab.contextData?.purpose_summary || 'Sem resumo de responsabilidade documentado.'}
                  />
                </div>

                {/* Card 2: Funcionamento Interno */}
                <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800/80 space-y-2">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase font-mono">
                    Funcionamento Interno
                  </span>
                  {(activeTab.contextData?.how_it_works?.length || 0) > 0 ? (
                    <ul className="space-y-1.5">
                      {activeTab.contextData.how_it_works.map((step, idx) => (
                        <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                          <span className="text-slate-500 mt-0.5">•</span>
                          <span className="flex-1">
                            <FormattedMarkdown content={step} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      Fluxo de execução direto sem bifurcações mapeadas.
                    </p>
                  )}
                </div>

                {/* Card 3: Consumidores e Dependências */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/70 space-y-1.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase font-mono">
                      Consumidores ({activeTab.contextData?.upstream_dependents?.length || 0})
                    </span>
                    <div className="max-h-28 overflow-y-auto space-y-1 scrollbar-thin">
                      {(activeTab.contextData?.upstream_dependents?.length || 0) > 0 ? (
                        activeTab.contextData.upstream_dependents.map((dep, idx) => (
                          <div
                            key={idx}
                            onClick={() => onSelectNode && onSelectNode(dep.id)}
                            className="text-[11px] text-slate-300 hover:text-cyan-300 cursor-pointer truncate transition-colors"
                            title={dep.id}
                          >
                            ← {dep.name}
                          </div>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-500">Nenhum direto</span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800/70 space-y-1.5">
                    <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase font-mono">
                      Dependências ({activeTab.contextData?.downstream_dependencies?.length || 0})
                    </span>
                    <div className="max-h-28 overflow-y-auto space-y-1 scrollbar-thin">
                      {(activeTab.contextData?.downstream_dependencies?.length || 0) > 0 ? (
                        activeTab.contextData.downstream_dependencies.map((dep, idx) => (
                          <div
                            key={idx}
                            onClick={() => onSelectNode && onSelectNode(dep.id)}
                            className="text-[11px] text-slate-300 hover:text-cyan-300 cursor-pointer truncate transition-colors"
                            title={dep.id}
                          >
                            → {dep.name}
                          </div>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-500">Nenhuma direta</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ABA 3: POSSÍVEIS ERROS */}
        {activeTab.activeSection === 'preventive' && (
          <div className="space-y-2.5">
            {activeTab.loadingContext && !activeTab.contextData ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                <span>Analisando contratos e possíveis quebras...</span>
              </div>
            ) : (activeTab.contextData?.preventive_issues?.length || 0) === 0 ? (
              <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800 text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-400/80 mx-auto" />
                <p className="text-xs font-medium text-slate-200">
                  Nenhuma inconsistência arquitetural crítica detectada
                </p>
                <p className="text-[11px] text-slate-500">
                  Você pode usar o campo abaixo para simular alterações específicas.
                </p>
              </div>
            ) : (
              activeTab.contextData.preventive_issues.map((issue, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-900/40 border-l-2 border-amber-500/80 border-y border-r border-slate-800/70 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200 leading-snug">
                      {issue.title}
                    </span>
                    {issue.affected_part && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 truncate max-w-[140px]">
                        {issue.affected_part.split(',')[0]}
                      </span>
                    )}
                  </div>

                  <FormattedMarkdown content={issue.what_can_go_wrong} />

                  {issue.suggestion && (
                    <div className="pt-1.5 border-t border-slate-800/60 text-[11px] text-slate-400 space-y-0.5">
                      <span className="text-slate-300 font-mono text-[10px] uppercase font-semibold">
                        Sugestão de Mitigação:
                      </span>
                      <FormattedMarkdown content={issue.suggestion} />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Barra Inferior Fixa — Atalhos Rápidos & Caixa de Entrada */}
      <div className="p-2.5 border-t border-slate-800 bg-slate-950/95 rounded-b-2xl space-y-1.5 flex-shrink-0">
        {/* Chips de Atalho Rápido */}
        <div className="flex items-center gap-1.5 px-0.5">
          <span className="text-[10px] text-slate-500 font-mono">Atalhos:</span>
          <button
            type="button"
            onClick={() => handleQuickShortcut('/?')}
            className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-[10px] text-slate-300 font-mono border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
            title="Ver dúvidas e premissas em aberto identificadas pela ELYS"
          >
            <span className="text-amber-400 font-semibold">/?</span>
            <span>Dúvidas</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickShortcut('/fx')}
            className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-[10px] text-slate-300 font-mono border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
            title="Ver análise preventiva de possíveis erros e pontos de atenção"
          >
            <span className="text-rose-400 font-semibold">/fx</span>
            <span>Possíveis Erros</span>
          </button>
        </div>

        {/* Form Input com Envio */}
        <form onSubmit={handleAskElys} className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={activeTab.questionInput || ''}
            onChange={(e) => {
              const val = e.target.value;
              setTabs((prev) =>
                prev.map((t) => (t.id === activeTab.id ? { ...t, questionInput: val } : t))
              );
            }}
            placeholder={
              activeTab.nodeId
                ? `Pergunte à ELYS sobre ${activeTab.nodeName || 'o elemento'}...`
                : 'Pergunte à ELYS sobre o projeto (ou use /?, /fx)...'
            }
            className="flex-1 bg-slate-900 border border-slate-800 focus:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 font-sans focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={activeTab.askingQuestion || !activeTab.questionInput?.trim()}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 hover:border-slate-600 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer flex-shrink-0"
          >
            {activeTab.askingQuestion ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-300" />
            ) : (
              <Send className="w-3.5 h-3.5 text-slate-300" />
            )}
            <span>Perguntar</span>
          </button>
        </form>
      </div>
    </div>
  );
};
