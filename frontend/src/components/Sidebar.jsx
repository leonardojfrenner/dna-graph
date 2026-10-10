import React, { useState, useEffect } from 'react';
import { Database, RefreshCw, Layers, CheckCircle2, Clock, PanelLeftClose, FolderGit2, Link2, Trash2, ArrowRight } from 'lucide-react';

export const Sidebar = ({
  databases,
  selectedDb,
  onSelectDb,
  onReprocessDb,
  onDeleteDb,
  currentProjectPath,
  onLinkProject,
  onScanAndIndex,
  isProcessing,
  onToggleSidebar
}) => {
  const [inputPath, setInputPath] = useState(currentProjectPath || '');

  useEffect(() => {
    if (currentProjectPath) {
      setInputPath(currentProjectPath);
    }
  }, [currentProjectPath]);

  const handleLinkSubmit = (e) => {
    e.preventDefault();
    if (inputPath.trim()) {
      onLinkProject(inputPath.trim());
    }
  };

  return (
    <aside className="w-80 h-full bg-dark-950 border-r border-white/10 flex flex-col flex-shrink-0 z-20 glass-panel shadow-2xl transition-all duration-300">
      {/* Brand Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/20 flex items-center justify-center text-white shadow-lg shadow-white/5">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-widest font-mono uppercase bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent silver-text-glow">
              PROJECT GRAPH
            </h1>
            <p className="text-[10px] text-slate-400 font-mono tracking-wider">GRAPH RAG PLANNER</p>
          </div>
        </div>

        {/* Sidebar Collapse Toggle Button */}
        <button
          onClick={onToggleSidebar}
          title="Recolher Sidebar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors border border-transparent hover:border-white/10"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Project Path Linker Section */}
      <div className="p-4 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-slate-300 tracking-wider font-mono uppercase">
          <FolderGit2 className="w-3.5 h-3.5 text-blue-400" />
          <span>Vincular Projeto Real</span>
        </div>
        <form onSubmit={handleLinkSubmit} className="space-y-2">
          <div className="relative flex items-center">
            <input
              type="text"
              value={inputPath}
              onChange={(e) => setInputPath(e.target.value)}
              placeholder="Caminho do projeto (ex: samples/ecommerce-system)"
              className="w-full pl-8 pr-8 py-2 bg-dark-900/80 border border-white/10 rounded-lg text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all"
            />
            <Link2 className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 pointer-events-none" />
            <button
              type="submit"
              title="Vincular diretório do projeto"
              disabled={isProcessing || !inputPath.trim()}
              className="absolute right-1 p-1 bg-blue-600/80 hover:bg-blue-500 text-white rounded-md transition-colors disabled:opacity-40"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
        {currentProjectPath && (
          <div className="mt-2.5 space-y-2">
            <p className="text-[10px] text-slate-400 font-mono truncate" title={currentProjectPath}>
              Ativo: <span className="text-slate-300 font-semibold">{currentProjectPath}</span>
            </p>
            <button
              type="button"
              onClick={onScanAndIndex}
              disabled={isProcessing}
              className="w-full py-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>Escanear AST & Cérebro</span>
            </button>
          </div>
        )}
      </div>

      {/* Section Title */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between text-xs font-semibold text-slate-400 tracking-widest font-mono uppercase">
        <span className="flex items-center gap-2 text-slate-300">
          <FolderGit2 className="w-3.5 h-3.5 text-blue-400" />
          Projeto Vinculado
        </span>
        <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-slate-300 font-mono border border-white/10">
          {databases.length} PROJETO
        </span>
      </div>

      {/* Database / Project List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {databases.length === 0 ? (
          <div className="p-4 text-center text-xs font-mono text-slate-500 border border-dashed border-white/10 rounded-xl">
            Nenhum projeto vinculado. Insira o caminho acima.
          </div>
        ) : (
          databases.map((db) => {
            const isSelected = selectedDb?.id === db.id;
            const isProcessed = db.status === 'processed';

            return (
              <div
                key={db.id}
                onClick={() => onSelectDb(db.id)}
                className={`group relative p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white/10 border-slate-300/80 shadow-xl text-white silver-border-glow'
                    : 'bg-dark-900/60 border-white/5 hover:border-white/20 text-slate-300 hover:bg-white/5'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 transition-transform ${
                      isSelected ? 'bg-white shadow-sm shadow-white scale-125' : isProcessed ? 'bg-emerald-400' : 'bg-amber-400'
                    }`} />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-xs tracking-wide truncate text-slate-100 font-mono" title={db.title}>
                        {db.title}
                      </h3>
                      <p className="text-[10px] text-slate-400 font-mono truncate">Grafo do Projeto</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      title="Reprocessar Grafo do Projeto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReprocessDb(db.id);
                      }}
                      disabled={isProcessing}
                      className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isProcessing && isSelected ? 'animate-spin text-white' : ''}`} />
                    </button>

                    <button
                      title="Excluir do DNA Graph (limpar cache)"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Deseja limpar o cache do projeto '${db.title}' no DNA Graph?`)) {
                          onDeleteDb(db.id);
                        }
                      }}
                      disabled={isProcessing}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Status & Metrics */}
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <div className="flex items-center gap-1.5">
                    {isProcessed ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3 h-3" /> Processado
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-amber-400 font-medium">
                        <Clock className="w-3 h-3" /> Não processado
                      </span>
                    )}
                  </div>

                  {isProcessed && (
                    <span className="text-slate-400">
                      {db.node_count} nós • {db.completion_percentage}%
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
