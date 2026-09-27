import React, { useState } from 'react';
import { X, FolderGit2, Sparkles, Check, AlertCircle } from 'lucide-react';
import { scanProjectDirectory } from '../services/api';

export const ScanModal = ({ isOpen, onClose, onScanComplete }) => {
  const [projectPath, setProjectPath] = useState('');
  const [projectId, setProjectId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  if (!isOpen) return null;

  const handleScan = async (e) => {
    e.preventDefault();
    if (!projectPath.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await scanProjectDirectory(projectPath.trim(), projectId.trim() || null, true);
      setSuccessMsg(`Projeto '${res.project_name}' indexado com sucesso! (${res.files_indexed} arquivos, ${res.total_symbols} símbolos)`);
      setTimeout(() => {
        onScanComplete(res.project_id);
        onClose();
      }, 1200);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || 'Erro ao escanear repositório.');
    } finally {
      setIsLoading(false);
    }
  };

  const setPresetPath = (path, id) => {
    setProjectPath(path);
    setProjectId(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-dark-950 border border-white/20 rounded-2xl p-6 shadow-2xl glass-panel relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400">
            <FolderGit2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-mono uppercase tracking-wide">Indexar Repositório Real</h3>
            <p className="text-xs text-slate-400 font-sans">
              Mapeie a complexidade (Tree-sitter), histórico de commits e subgrafos de qualquer projeto local.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono flex items-center gap-2">
            <Check className="w-4 h-4 flex-shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleScan} className="space-y-4 font-mono text-xs">
          <div>
            <label className="block text-slate-300 mb-1 font-semibold uppercase tracking-wider text-[11px]">
              Caminho Absoluto do Repositório no Disco
            </label>
            <input
              type="text"
              required
              value={projectPath}
              onChange={(e) => setProjectPath(e.target.value)}
              placeholder="Ex: C:\Users\nome\projetos\meu-app ou ./samples/ecommerce-system"
              className="w-full px-3.5 py-2.5 rounded-xl bg-dark-900 border border-white/15 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-400"
            />
          </div>

          <div>
            <label className="block text-slate-300 mb-1 font-semibold uppercase tracking-wider text-[11px]">
              Identificador Único (Opcional)
            </label>
            <input
              type="text"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="Ex: meu-app-v1"
              className="w-full px-3.5 py-2.5 rounded-xl bg-dark-900 border border-white/15 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-400"
            />
          </div>

          {/* Quick Presets */}
          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1.5 font-semibold">Projetos de Exemplo Locais:</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPresetPath('c:/Users/leona/ws-antigravity/dna-graph/samples/ecommerce-system', 'ecommerce-system')}
                className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 text-slate-300 text-[11px]"
              >
                📦 E-Commerce & Gateway (Com Git + Regras)
              </button>
              <button
                type="button"
                onClick={() => setPresetPath('c:/Users/leona/ws-antigravity/dna-graph', 'dna-graph')}
                className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 text-slate-300 text-[11px]"
              >
                🧬 DNA Graph (Este Repositório Core)
              </button>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-2 shadow-lg shadow-blue-500/20 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Indexando (Tree-sitter)...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Indexar Repositório
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
