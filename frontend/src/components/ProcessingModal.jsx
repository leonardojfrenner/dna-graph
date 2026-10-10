import React, { useState, useEffect } from 'react';
import { Sparkles, CheckCircle2, Loader2, Circle } from 'lucide-react';

export const ProcessingModal = ({ isOpen, baseName }) => {
  const [step, setStep] = useState(1);

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      return;
    }

    const t1 = setTimeout(() => setStep(2), 600);
    const t2 = setTimeout(() => setStep(3), 1600);
    const t3 = setTimeout(() => setStep(4), 2800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const steps = [
    { title: 'Lendo Markdown', status: step > 1 ? 'completed' : step === 1 ? 'active' : 'pending' },
    { title: 'Extraindo entidades', status: step > 2 ? 'completed' : step === 2 ? 'active' : 'pending' },
    { title: 'Construindo relacionamentos', status: step > 3 ? 'completed' : step === 3 ? 'active' : 'pending' },
    { title: 'Construindo grafo', status: step > 4 ? 'completed' : step === 4 ? 'active' : 'pending' }
  ];

  return (
    <div className="fixed inset-0 bg-dark-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-dark-800 border border-slate-700/80 rounded-2xl p-6 w-full max-w-md shadow-2xl shadow-indigo-950/50 glass-panel">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 font-mono">Processando base GraphRAG</h3>
            <p className="text-xs text-slate-400 font-mono truncate">{baseName || 'Documento Markdown'}</p>
          </div>
        </div>

        <div className="space-y-3 my-6 font-mono text-xs">
          {steps.map((s, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                s.status === 'completed'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                  : s.status === 'active'
                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300 font-bold'
                  : 'bg-dark-900/40 border-slate-800 text-slate-500'
              }`}
            >
              <span>{s.title}</span>
              {s.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              {s.status === 'active' && <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />}
              {s.status === 'pending' && <Circle className="w-4 h-4 text-slate-600" />}
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-400 text-center font-mono italic">
          O LLM está analisando as seções, etapas e dependências do escopo...
        </p>
      </div>
    </div>
  );
};
