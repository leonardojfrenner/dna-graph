import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  FileCode,
  Settings,
  Sparkles,
  Copy,
  Check,
  Search,
  ExternalLink,
  Code2,
  BookOpen,
  Folder,
  Layers,
  ChevronRight
} from 'lucide-react';
import { fetchNodeEvidence, fetchFileContent } from '../services/api';

export const NodeInspectionModal = ({ isOpen, onClose, node }) => {
  const [evidenceData, setEvidenceData] = useState(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContentData, setFileContentData] = useState(null);
  const [loadingFileContent, setLoadingFileContent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState('raw'); // 'raw' or 'preview'

  // Load Evidence when modal opens or node changes
  useEffect(() => {
    if (!isOpen || !node) {
      setEvidenceData(null);
      setSelectedFile(null);
      setFileContentData(null);
      return;
    }

    const loadEvidence = async () => {
      setLoadingEvidence(true);
      try {
        const data = await fetchNodeEvidence(node.id);
        setEvidenceData(data);
        if (data.files && data.files.length > 0) {
          handleSelectFile(data.files[0]);
        }
      } catch (err) {
        console.error('Erro ao carregar evidências do nó:', err);
      } finally {
        setLoadingEvidence(false);
      }
    };

    loadEvidence();
  }, [isOpen, node]);

  // Load content when a file is selected
  const handleSelectFile = async (fileItem) => {
    setSelectedFile(fileItem);
    setLoadingFileContent(true);
    setCopied(false);
    try {
      const data = await fetchFileContent(fileItem.relative_path);
      setFileContentData(data);
      if (fileItem.relative_path.endsWith('.md')) {
        setViewMode('preview');
      } else {
        setViewMode('raw');
      }
    } catch (err) {
      console.error('Erro ao buscar conteúdo do arquivo:', err);
      setFileContentData({
        relative_path: fileItem.relative_path,
        content: `// Não foi possível carregar o conteúdo do arquivo: ${err.message}`,
        language: 'text'
      });
    } finally {
      setLoadingFileContent(false);
    }
  };

  const handleCopy = () => {
    if (fileContentData?.content) {
      navigator.clipboard.writeText(fileContentData.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isOpen || !node) return null;

  const filteredFiles = (evidenceData?.files || []).filter((f) =>
    f.relative_path.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'doc':
        return <BookOpen className="w-5 h-5 text-emerald-400" />;
      case 'code':
        return <Code2 className="w-5 h-5 text-blue-400" />;
      case 'config':
        return <Settings className="w-5 h-5 text-amber-400" />;
      case 'overview':
        return <Sparkles className="w-5 h-5 text-indigo-400" />;
      default:
        return <Layers className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 bg-dark-950/85 backdrop-blur-md flex items-center justify-center z-50 p-4 md:p-6 animate-fadeIn">
      <div className="bg-dark-900 border border-white/15 rounded-2xl w-full max-w-6xl h-[88vh] flex flex-col shadow-2xl glass-panel overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-dark-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/15 flex items-center justify-center shadow-lg">
              {getCategoryIcon(evidenceData?.category || node.type)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm tracking-wider font-mono text-white uppercase">
                  {evidenceData?.title || node.name}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-slate-300 uppercase">
                  {evidenceData?.files_count || 0} arquivos
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono tracking-wide mt-0.5">
                Evidências e arquivos reais vinculados a este elemento no projeto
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

        {/* Modal Body: Split View (Files on left, Content on right) */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Left Column: Files Explorer */}
          <div className="w-80 md:w-96 border-r border-white/10 flex flex-col bg-dark-950/40">
            {/* Search Input */}
            <div className="p-3 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar arquivos..."
                  className="w-full pl-8 pr-3 py-1.5 bg-dark-900 border border-white/10 rounded-lg text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
                />
              </div>
            </div>

            {/* Files List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1 font-mono">
              {loadingEvidence ? (
                <div className="p-6 text-center text-xs text-slate-400 animate-pulse">
                  Carregando evidências...
                </div>
              ) : filteredFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Nenhum arquivo encontrado.
                </div>
              ) : (
                filteredFiles.map((fileItem) => {
                  const isSelected = selectedFile?.relative_path === fileItem.relative_path;
                  return (
                    <div
                      key={fileItem.relative_path}
                      onClick={() => handleSelectFile(fileItem)}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-start justify-between gap-2 ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-500/50 text-white shadow-lg shadow-blue-500/10 font-semibold'
                          : 'bg-dark-900/60 border-white/5 hover:border-white/20 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {fileItem.file_type === 'code' ? (
                            <FileCode className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                          ) : fileItem.file_type === 'config' ? (
                            <Settings className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                          )}
                          <span className="truncate text-[11px]" title={fileItem.relative_path}>
                            {fileItem.relative_path}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400 font-normal">
                          <span>{Math.round(fileItem.size_bytes / 1024 * 10) / 10} KB</span>
                          {fileItem.symbols_count > 0 && (
                            <span className="text-blue-400 font-mono">
                              • {fileItem.symbols_count} símbolos AST
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronRight className={`w-3.5 h-3.5 mt-1 flex-shrink-0 ${isSelected ? 'text-blue-400' : 'text-slate-600'}`} />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Code & File Content Inspector */}
          <div className="flex-1 flex flex-col bg-dark-950/80 min-w-0">
            {selectedFile ? (
              <>
                {/* Content Header */}
                <div className="p-3 border-b border-white/10 flex items-center justify-between bg-dark-900/40">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-semibold text-slate-200 truncate" title={selectedFile.relative_path}>
                      {selectedFile.relative_path}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-400 border border-white/10 uppercase">
                      {selectedFile.language}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {selectedFile.relative_path.endsWith('.md') && (
                      <div className="flex items-center bg-dark-900 border border-white/10 rounded-lg p-0.5 text-xs font-mono">
                        <button
                          onClick={() => setViewMode('preview')}
                          className={`px-2.5 py-1 rounded text-[11px] ${
                            viewMode === 'preview' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Visualização
                        </button>
                        <button
                          onClick={() => setViewMode('raw')}
                          className={`px-2.5 py-1 rounded text-[11px] ${
                            viewMode === 'raw' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Texto Bruto
                        </button>
                      </div>
                    )}

                    <button
                      onClick={handleCopy}
                      title="Copiar conteúdo"
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-slate-300 hover:text-white transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>

                {/* Symbols Bar (if code file has symbols) */}
                {selectedFile.symbols && selectedFile.symbols.length > 0 && (
                  <div className="p-2 border-b border-white/10 bg-blue-950/20 flex items-center gap-2 overflow-x-auto text-[10px] font-mono">
                    <span className="text-blue-300 font-semibold uppercase flex-shrink-0">Símbolos AST:</span>
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      {selectedFile.symbols.map((sym, sIdx) => (
                        <span
                          key={sIdx}
                          className="px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-200 truncate max-w-[200px]"
                          title={`${sym.symbol_type}: ${sym.signature || sym.name}`}
                        >
                          {sym.name} ({sym.symbol_type})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Content Body */}
                <div className="flex-1 p-4 overflow-y-auto font-mono text-xs text-slate-200">
                  {loadingFileContent ? (
                    <div className="h-full flex items-center justify-center text-slate-500 animate-pulse">
                      Carregando conteúdo do arquivo...
                    </div>
                  ) : viewMode === 'preview' && selectedFile.relative_path.endsWith('.md') ? (
                    <div className="prose prose-invert max-w-none text-slate-200 space-y-4 font-sans text-sm leading-relaxed p-2">
                      <div className="whitespace-pre-wrap font-sans text-slate-300">
                        {fileContentData?.content || 'Arquivo vazio.'}
                      </div>
                    </div>
                  ) : (
                    <pre className="font-mono text-xs leading-relaxed text-slate-300 whitespace-pre overflow-x-auto p-2 bg-dark-950/60 rounded-xl border border-white/5">
                      {fileContentData?.content || 'Arquivo vazio.'}
                    </pre>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500 font-mono text-xs">
                Selecione um arquivo à esquerda para visualizar seu conteúdo.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
