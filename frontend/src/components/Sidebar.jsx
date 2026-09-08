import React from 'react';
import { Database, RefreshCw, Layers, CheckCircle2, Clock, PanelLeftClose } from 'lucide-react';

export const Sidebar = ({
  databases,
  selectedDb,
  onSelectDb,
  onReprocessDb,
  isProcessing,
  onToggleSidebar
}) => {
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

      {/* Section Title */}
      <div className="px-4 pt-5 pb-2 flex items-center justify-between text-xs font-semibold text-slate-400 tracking-widest font-mono uppercase">
        <span className="flex items-center gap-2 text-slate-300">
          <Database className="w-3.5 h-3.5 text-slate-400" />
          Bases de conhecimento
        </span>
        <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded text-slate-300 font-mono border border-white/10">
          {databases.length} `.md`
        </span>
      </div>

      {/* Database List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {databases.map((db) => {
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
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 transition-transform ${
                    isSelected ? 'bg-white shadow-sm shadow-white scale-125' : isProcessed ? 'bg-emerald-400' : 'bg-amber-400'
                  }`} />
                  <h3 className="font-semibold text-xs tracking-wide truncate text-slate-100 font-mono">
                    {db.title}
                  </h3>
                </div>

                <button
                  title="Reprocessar base com GraphRAG"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReprocessDb(db.id);
                  }}
                  disabled={isProcessing}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isProcessing && isSelected ? 'animate-spin text-white' : ''}`} />
                </button>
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
        })}
      </div>
    </aside>
  );
};
