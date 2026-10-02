import React, { useState, useEffect } from 'react';
import { X, BookOpen, Layers, Cpu, Code, Network, Sparkles, CheckCircle2 } from 'lucide-react';
import { fetchCognitiveContext } from '../services/api';

export const CognitiveContextModal = ({ isOpen, onClose, selectedDbId, projectTitle }) => {
  const [contextData, setContextData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !selectedDbId) {
      setContextData(null);
      return;
    }

    const loadContext = async () => {
      setIsLoading(true);
      try {
        const data = await fetchCognitiveContext(selectedDbId);
        setContextData(data);
      } catch (err) {
        setContextData(null);
      } finally {
        setIsLoading(false);
      }
    };

    loadContext();
  }, [isOpen, selectedDbId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-3xl bg-dark-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] font-sans">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10 bg-white/5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-mono tracking-wide uppercase">
                Representação Cognitiva do Projeto
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Conhecimento de contexto derivado do LLM + Markdown ({projectTitle || selectedDbId})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 font-sans text-xs">
          {isLoading ? (
            <div className="py-12 text-center font-mono text-slate-400 space-y-2">
              <Sparkles className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
              <p>Recuperando conhecimento cognitivo da base de dados RAG...</p>
            </div>
          ) : contextData ? (
            <>
              {/* System Idea & Purpose */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-blue-500/10 border border-indigo-500/30 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-indigo-300 uppercase tracking-wider">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  <span>Ideia Central & Propósito do Sistema</span>
                </div>
                <p className="text-slate-200 text-xs leading-relaxed font-semibold">
                  {contextData.system_idea || 'Sistema modular de software indexado.'}
                </p>
                {contextData.purpose && (
                  <p className="text-slate-300 text-xs leading-relaxed">
                    <span className="font-mono text-indigo-400 font-bold">Propósito:</span> {contextData.purpose}
                  </p>
                )}
                {contextData.domain && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-500/20 border border-indigo-500/30 text-indigo-200 font-mono text-[10px] uppercase font-bold mt-1">
                    Domínio: {contextData.domain}
                  </div>
                )}
              </div>

              {/* Architecture Overview */}
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2 font-sans">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-blue-300 uppercase tracking-wider">
                  <Layers className="w-4 h-4 text-blue-400" />
                  <span>Visão Geral da Arquitetura</span>
                </div>
                <p className="text-slate-200 text-xs leading-relaxed">
                  {contextData.architecture_overview || 'Arquitetura estruturada por camadas e módulos de código.'}
                </p>
              </div>

              {/* Grid: Main Modules, Tech Stack, Integrations */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-[11px]">
                {/* Main Modules */}
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-blue-400" /> Módulos Conceituais
                  </div>
                  <div className="space-y-1">
                    {contextData.main_modules?.length > 0 ? (
                      contextData.main_modules.map((m, idx) => (
                        <div key={idx} className="p-1.5 rounded bg-dark-950 border border-white/10 text-slate-200 truncate">
                          • {m}
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500 italic text-[10px]">Mapeamento dinâmico no grafo</span>
                    )}
                  </div>
                </div>

                {/* Technologies */}
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-emerald-400" /> Tecnologias
                  </div>
                  <div className="space-y-1">
                    {contextData.technologies?.length > 0 ? (
                      contextData.technologies.map((t, idx) => (
                        <div key={idx} className="p-1.5 rounded bg-dark-950 border border-white/10 text-emerald-300 truncate">
                          ✓ {t}
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500 italic text-[10px]">Linguagens detectadas pelo AST</span>
                    )}
                  </div>
                </div>

                {/* Integrations */}
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <Network className="w-3.5 h-3.5 text-amber-400" /> Integrações & RAG
                  </div>
                  <div className="space-y-1">
                    {contextData.integrations?.length > 0 ? (
                      contextData.integrations.map((i, idx) => (
                        <div key={idx} className="p-1.5 rounded bg-dark-950 border border-white/10 text-amber-300 truncate">
                          ⚡ {i}
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500 italic text-[10px]">Git & SQLite local</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Cognitive Rules from Markdown */}
              <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-purple-400" />
                    Regras Cognitivas & Diretrizes Extraídas do Markdown ({contextData.cognitive_rules_count || 0})
                  </span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto font-mono text-[11px]">
                  {contextData.cognitive_rules?.length > 0 ? (
                    contextData.cognitive_rules.map((rule, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-dark-950 border border-white/10">
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold mb-1 inline-block">
                          {rule.category} ({rule.source_file || 'doc'})
                        </span>
                        <p className="text-slate-300 font-sans text-xs">{rule.rule_text}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 italic text-xs">
                      Os arquivos Markdown foram processados como fonte de conhecimento sem criar nós no grafo de código.
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="py-8 text-center font-mono text-slate-400">
              Não foi possível carregar a representação cognitiva do projeto.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 bg-white/5 flex items-center justify-between font-mono text-xs text-slate-400">
          <span>💡 O Markdown é usado exclusivamente como base cognitiva para o LLM e RAG.</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white font-semibold hover:bg-white/20 transition-all"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
