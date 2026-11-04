import React, { useState, useEffect } from 'react';
import {
  Brain,
  Sparkles,
  BookOpen,
  Layers,
  Box,
  Cpu,
  RefreshCw,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronRight,
  FileText
} from 'lucide-react';
import {
  fetchCognitiveMemoryStatus,
  fetchCognitiveLayerContent,
  synthesizeCognitiveMemory,
  learnAllCognitiveRegions
} from '../services/api';

const LAYER_CONFIG = {
  overview: {
    label: 'Visão Geral',
    icon: GlobeIcon,
    color: '#38bdf8',
    desc: 'Propósito do produto e objetivos de negócio'
  },
  domains: {
    label: 'Domínios',
    icon: Box,
    color: '#4ade80',
    desc: 'Bounded contexts e regras de negócio'
  },
  architecture: {
    label: 'Arquitetura',
    icon: Layers,
    color: '#a78bfa',
    desc: 'Padrões, territórios e fronteiras de camadas'
  },
  components: {
    label: 'Componentes',
    icon: Cpu,
    color: '#fbbf24',
    desc: 'Módulos, acoplamento e hotspots Git'
  }
};

function GlobeIcon(props) {
  return <BookOpen {...props} />;
}

export const CognitiveMemoryPanel = ({
  activeDatabaseId,
  onSelectNode,
  onInspectNode
}) => {
  const [activeLayer, setActiveLayer] = useState('overview');
  const [memoryStatus, setMemoryStatus] = useState([]);
  const [layerContent, setLayerContent] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesizeSuccess, setSynthesizeSuccess] = useState(false);
  const [isLearningAll, setIsLearningAll] = useState(false);
  const [learnAllSuccess, setLearnAllSuccess] = useState(false);

  const loadStatus = async () => {
    try {
      const data = await fetchCognitiveMemoryStatus(activeDatabaseId);
      setMemoryStatus(data);
    } catch (err) {
      console.error('Erro ao carregar status da memória cognitiva:', err);
    }
  };

  const loadLayer = async (layerName) => {
    setIsLoading(true);
    try {
      const data = await fetchCognitiveLayerContent(layerName, activeDatabaseId);
      setLayerContent(data);
    } catch (err) {
      setLayerContent(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    loadLayer(activeLayer);
  }, [activeDatabaseId, activeLayer]);

  const handleSynthesize = async (layerToSynthesize = null) => {
    setIsSynthesizing(true);
    setSynthesizeSuccess(false);
    try {
      await synthesizeCognitiveMemory(activeDatabaseId, layerToSynthesize);
      await loadStatus();
      await loadLayer(activeLayer);
      setSynthesizeSuccess(true);
      setTimeout(() => setSynthesizeSuccess(false), 3000);
    } catch (err) {
      console.error('Erro ao sintetizar memória cognitiva:', err);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleLearnAll = async () => {
    setIsLearningAll(true);
    setLearnAllSuccess(false);
    try {
      await learnAllCognitiveRegions(activeDatabaseId);
      setLearnAllSuccess(true);
      setTimeout(() => setLearnAllSuccess(false), 4000);
      await loadStatus();
      await loadLayer(activeLayer);
    } catch (err) {
      console.error('Erro ao investigar todas as regiões:', err);
    } finally {
      setIsLearningAll(false);
    }
  };

  const handleWikiLinkClick = (target) => {
    const cleanTarget = target.split('|')[0].trim().replace(/^\[\[/, '').replace(/\]\]$/, '');

    // Se for link para outra camada cognitiva
    if (['overview', 'domains', 'architecture', 'components'].includes(cleanTarget.toLowerCase())) {
      setActiveLayer(cleanTarget.toLowerCase());
      return;
    }

    // Se for arquivo ou nó, seleciona no grafo
    if (onSelectNode) {
      const nodeId = cleanTarget.startsWith('file:') ? cleanTarget : `file:${cleanTarget}`;
      onSelectNode({ id: nodeId, name: cleanTarget });
    }
  };

  // Renderizador com formatação de tags e wiki-links
  const renderFormattedMarkdown = (text) => {
    if (!text) return null;

    const lines = text.split('\n');

    return (
      <div className="space-y-2 text-xs font-sans text-slate-300 leading-relaxed">
        {lines.map((line, idx) => {
          if (line.startsWith('# ')) {
            return (
              <h1 key={idx} className="text-base font-bold text-white pt-2 pb-1 border-b border-white/10 flex items-center gap-2">
                <Brain className="w-4 h-4 text-cyan-400" />
                {line.replace('# ', '')}
              </h1>
            );
          }
          if (line.startsWith('## ')) {
            return (
              <h2 key={idx} className="text-sm font-semibold text-cyan-300 pt-3 pb-1 border-b border-white/5">
                {line.replace('## ', '')}
              </h2>
            );
          }
          if (line.startsWith('### ')) {
            return (
              <h3 key={idx} className="text-xs font-semibold text-slate-200 pt-2 text-amber-300">
                {line.replace('### ', '')}
              </h3>
            );
          }

          // Realce de tags de procedência
          let enrichedLine = line;
          let badgeType = null;
          if (line.includes('[Fato observável]')) {
            badgeType = 'fato';
            enrichedLine = enrichedLine.replace('[Fato observável]', '');
          } else if (line.includes('[Documentado]')) {
            badgeType = 'doc';
            enrichedLine = enrichedLine.replace('[Documentado]', '');
          } else if (line.includes('[Inferência IA]')) {
            badgeType = 'ia';
            enrichedLine = enrichedLine.replace('[Inferência IA]', '');
          }

          // Processamento de wiki-links [[target|alias]] ou [[target]]
          const parts = [];
          const regex = /\[\[(.*?)\]\]/g;
          let lastIndex = 0;
          let match;

          while ((match = regex.exec(enrichedLine)) !== null) {
            if (match.index > lastIndex) {
              parts.push(enrichedLine.substring(lastIndex, match.index));
            }
            const fullLink = match[1];
            const [target, alias] = fullLink.split('|');
            const displayText = alias || target;

            parts.push(
              <button
                key={`${idx}-${match.index}`}
                onClick={() => handleWikiLinkClick(target)}
                className="inline-flex items-center gap-0.5 text-cyan-400 hover:text-cyan-200 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-800/40 rounded px-1.5 py-0.5 mx-0.5 font-mono text-[10px] cursor-pointer transition-colors"
                title={`Navegar para: ${target}`}
              >
                <span>{displayText}</span>
                <ChevronRight className="w-2.5 h-2.5 opacity-60" />
              </button>
            );
            lastIndex = regex.lastIndex;
          }

          if (lastIndex < enrichedLine.length) {
            parts.push(enrichedLine.substring(lastIndex));
          }

          return (
            <div key={idx} className={`flex items-start gap-1.5 ${line.startsWith('- ') ? 'pl-2' : ''}`}>
              {badgeType === 'fato' && (
                <span className="inline-flex items-center text-[9px] font-mono font-medium px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/50 flex-shrink-0 mt-0.5">
                  Fato
                </span>
              )}
              {badgeType === 'doc' && (
                <span className="inline-flex items-center text-[9px] font-mono font-medium px-1.5 py-0.2 rounded bg-blue-950/80 text-blue-300 border border-blue-800/50 flex-shrink-0 mt-0.5">
                  Docs
                </span>
              )}
              {badgeType === 'ia' && (
                <span className="inline-flex items-center text-[9px] font-mono font-medium px-1.5 py-0.2 rounded bg-purple-950/80 text-purple-300 border border-purple-800/50 flex-shrink-0 mt-0.5">
                  IA
                </span>
              )}
              <div className="flex-1">
                {parts.length > 0 ? parts : enrichedLine}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const currentStatus = memoryStatus.find((s) => s.layer === activeLayer);

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Cabeçalho da Mente Cognitiva */}
      <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-xs font-bold text-white tracking-wide">Mente Cognitiva</div>
              <div className="text-[10px] text-slate-400 font-mono">Memória declarativa .dna-graph/</div>
            </div>
          </div>
          <button
            onClick={() => handleSynthesize()}
            disabled={isSynthesizing || isLearningAll}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-all cursor-pointer ${
              isSynthesizing
                ? 'bg-cyan-950 text-cyan-400 border border-cyan-800/60 animate-pulse'
                : synthesizeSuccess
                ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-700/60'
                : 'bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
            }`}
            title="Sintetizar as 4 camadas macro (Visão Geral, Domínios, Arquitetura, Componentes)"
          >
            {isSynthesizing ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>Sintetizando...</span>
              </>
            ) : synthesizeSuccess ? (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Atualizado!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3 text-cyan-400" />
                <span>Sintetizar Mente</span>
              </>
            )}
          </button>
        </div>

        {/* Botão de Investigação Profunda por Regiões */}
        <button
          onClick={handleLearnAll}
          disabled={isLearningAll || isSynthesizing}
          className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-mono font-medium flex items-center justify-center gap-2 border transition-all cursor-pointer disabled:opacity-50 ${
            learnAllSuccess
              ? 'bg-emerald-900/40 text-emerald-300 border-emerald-500/40'
              : 'bg-indigo-900/30 hover:bg-indigo-900/50 text-indigo-300 border-indigo-500/30 shadow-sm'
          }`}
          title="Executa ciclos cognitivos iterativos autônomos em todas as regiões estruturais do software (.dna-graph/regions/)"
        >
          {isLearningAll ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-300" />
              <span>Investigando Todas as Regiões (AST + Código)...</span>
            </>
          ) : learnAllSuccess ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Regiões Consolidadas em .dna-graph/regions/!</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Investigar Todo o Software (Regiões AST)</span>
            </>
          )}
        </button>
      </div>

      {/* Grade de Seleção de Camadas */}
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(LAYER_CONFIG).map(([key, config]) => {
          const stat = memoryStatus.find((s) => s.layer === key);
          const isSelected = activeLayer === key;
          const Icon = config.icon;

          return (
            <button
              key={key}
              onClick={() => setActiveLayer(key)}
              className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-white/10 border-cyan-400/60 shadow-[0_0_12px_rgba(34,211,238,0.15)]'
                  : 'bg-black/30 hover:bg-white/5 border-white/5 text-slate-400'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-1">
                <div className="flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" style={{ color: config.color }} />
                  <span className={`text-xs font-semibold ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                    {config.label}
                  </span>
                </div>
                {stat?.exists ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Documento gerado" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-600" title="Não gerado" />
                )}
              </div>
              <div className="text-[10px] text-slate-400 line-clamp-1">{config.desc}</div>
              {stat?.exists && (
                <div className="text-[9px] font-mono text-slate-400 mt-1 flex items-center justify-between">
                  <span>{stat.lines_count} lin</span>
                  <span>{stat.wiki_links_count} links</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Painel do Documento com Scroll */}
      <div className="flex-1 bg-black/40 border border-white/10 rounded-lg p-3 overflow-y-auto max-h-[460px]">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 gap-2 text-slate-400 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
            <span>Carregando documento cognitivo...</span>
          </div>
        ) : layerContent ? (
          <div className="space-y-3">
            {/* Metadados do frontmatter */}
            {layerContent.frontmatter && Object.keys(layerContent.frontmatter).length > 0 && (
              <div className="p-2 rounded bg-white/5 border border-white/5 font-mono text-[10px] text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                <span>Camada: <strong className="text-cyan-300">{layerContent.layer}</strong></span>
                {layerContent.frontmatter.generated_at && (
                  <span>Atualizado: {new Date(layerContent.frontmatter.generated_at).toLocaleDateString()}</span>
                )}
                {layerContent.wiki_links && (
                  <span>Conexões: <strong className="text-emerald-300">{layerContent.wiki_links.length}</strong></span>
                )}
              </div>
            )}

            {/* Conteúdo Renderizado */}
            {renderFormattedMarkdown(layerContent.body || layerContent.full_content)}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-48 text-center p-4">
            <Brain className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold text-slate-300 mb-1">
              Documento de {LAYER_CONFIG[activeLayer]?.label} ainda não gerado
            </div>
            <div className="text-[11px] text-slate-400 mb-3 max-w-xs">
              Execute a síntese para que o agente cognitivo interprete as evidências desta camada.
            </div>
            <button
              onClick={() => handleSynthesize(activeLayer)}
              disabled={isSynthesizing}
              className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sintetizar Camada {LAYER_CONFIG[activeLayer]?.label}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
