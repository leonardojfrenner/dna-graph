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
  ChevronRight,
  Flame,
  GitCommit,
  History,
  GitBranch
} from 'lucide-react';
import { fetchNodeEvidence, fetchFileContent, fetchCommits, fetchCommitDiff } from '../services/api';

export const NodeInspectionModal = ({ isOpen, onClose, node, databaseId }) => {
  const [evidenceData, setEvidenceData] = useState(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContentData, setFileContentData] = useState(null);
  const [loadingFileContent, setLoadingFileContent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState('raw'); // 'raw', 'preview', 'git', or 'diff'
  const [fileCommits, setFileCommits] = useState([]);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [commitDiff, setCommitDiff] = useState('');
  const [selectedCommitFile, setSelectedCommitFile] = useState(null);

  // Load Evidence when modal opens or node changes
  useEffect(() => {
    if (!isOpen || !node) {
      setEvidenceData(null);
      setSelectedFile(null);
      setFileContentData(null);
      setFileCommits([]);
      setCommitDiff('');
      setSelectedCommitFile(null);
      return;
    }

    const loadEvidence = async () => {
      setLoadingEvidence(true);
      try {
        const data = await fetchNodeEvidence(node.id, databaseId);
        setEvidenceData(data);
        if (data.category === 'commit') {
          setCommitDiff(data.diff || '');
          setSelectedCommitFile(null);
          setViewMode('diff');
        } else {
          let targetFile = null;
          if (node.file_path) {
            targetFile = data.files?.find((f) => f.relative_path === node.file_path) || {
              relative_path: node.file_path,
              language: node.file_path.split('.').pop() || 'text'
            };
          } else if (data.files && data.files.length > 0) {
            targetFile = data.files[0];
          }
          if (targetFile) {
            handleSelectFile(targetFile);
          }
        }
      } catch (err) {
        console.error('Erro ao carregar evidências do nó:', err);
      } finally {
        setLoadingEvidence(false);
      }
    };

    loadEvidence();
  }, [isOpen, node]);

  // Load isolated diff for a specific file in a commit
  const handleSelectCommitFile = async (relPath) => {
    setSelectedCommitFile(relPath);
    setLoadingFileContent(true);
    setCopied(false);
    try {
      if (!relPath) {
        setCommitDiff(evidenceData?.diff || '');
      } else {
        const diffRes = await fetchCommitDiff(databaseId, evidenceData.commit_hash, relPath);
        setCommitDiff(diffRes.diff || '');
      }
    } catch (err) {
      console.error('Erro ao buscar diff isolado:', err);
    } finally {
      setLoadingFileContent(false);
    }
  };

  // Helper to render syntax-colored diff lines
  const renderDiffLines = (diffText) => {
    if (!diffText) {
      return (
        <div className="p-8 text-center text-slate-500 font-mono text-xs italic">
          Nenhuma alteração de código ou diff detectado para este commit.
        </div>
      );
    }

    const lines = diffText.split('\n');
    return (
      <div className="font-mono text-xs divide-y divide-white/5 select-text overflow-x-auto">
        {lines.map((line, idx) => {
          let lineStyle = 'text-slate-300 px-3 py-0.5 hover:bg-white/5';
          if (line.startsWith('+++') || line.startsWith('---')) {
            lineStyle = 'text-amber-300 bg-amber-950/20 font-bold px-3 py-0.5';
          } else if (line.startsWith('+')) {
            lineStyle = 'text-emerald-300 bg-emerald-950/35 border-l-2 border-emerald-500 px-3 py-0.5';
          } else if (line.startsWith('-')) {
            lineStyle = 'text-rose-300 bg-rose-950/35 border-l-2 border-rose-500 px-3 py-0.5';
          } else if (line.startsWith('@@')) {
            lineStyle = 'text-cyan-300 bg-cyan-950/30 font-semibold px-3 py-1 my-0.5';
          } else if (line.startsWith('diff --git') || line.startsWith('index ')) {
            lineStyle = 'text-purple-300 font-bold bg-white/5 px-3 py-1 mt-2';
          }

          return (
            <div key={idx} className={`flex items-start ${lineStyle}`}>
              <span className="w-10 text-[10px] text-slate-500 select-none flex-shrink-0 text-right pr-3 font-mono">
                {idx + 1}
              </span>
              <pre className="flex-1 whitespace-pre-wrap break-all font-mono leading-relaxed m-0">
                {line || ' '}
              </pre>
            </div>
          );
        })}
      </div>
    );
  };

  // Load content when a file is selected
  const handleSelectFile = async (fileItem) => {
    if (!fileItem) return;
    const relPath = typeof fileItem === 'string' ? fileItem : fileItem?.relative_path;
    if (!relPath) return;

    const fileObj = typeof fileItem === 'object' && fileItem !== null && fileItem.relative_path
      ? fileItem
      : {
          relative_path: relPath,
          language: relPath.split('.').pop() || 'text'
        };

    setSelectedFile(fileObj);
    setLoadingFileContent(true);
    setCopied(false);
    setLoadingCommits(true);

    fetchCommits(relPath, 20)
      .then(setFileCommits)
      .catch(() => setFileCommits([]))
      .finally(() => setLoadingCommits(false));

    try {
      const data = await fetchFileContent(relPath);
      setFileContentData(data);
      if (viewMode !== 'git') {
        if (relPath.endsWith('.md')) {
          setViewMode('preview');
        } else {
          setViewMode('raw');
        }
      }
    } catch (err) {
      console.error('Erro ao buscar conteúdo do arquivo:', err);
      setFileContentData({
        relative_path: relPath,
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
      case 'commit':
        return <GitBranch className="w-5 h-5 text-purple-400" />;
      case 'doc':
        return <BookOpen className="w-5 h-5 text-emerald-400" />;
      case 'code':
        return <Code2 className="w-5 h-5 text-blue-400" />;
      case 'config':
        return <Settings className="w-5 h-5 text-amber-400" />;
      case 'overview':
        return <Sparkles className="w-5 h-5 text-indigo-400" />;
      case 'hotspot':
        return <Flame className="w-5 h-5 text-rose-400" />;
      case 'git_evolution':
        return <History className="w-5 h-5 text-orange-400" />;
      default:
        return <Layers className="w-5 h-5 text-slate-400" />;
    }
  };

  const isCommitModal = evidenceData?.category === 'commit' || node.type === 'commit' || node.id?.startsWith('commit:');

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
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-slate-300 font-semibold uppercase tracking-wider">
                  {evidenceData?.category || node.type}
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {isCommitModal ? `${evidenceData?.files_modified?.length || evidenceData?.files_count || 0} arquivos modificados` : `${evidenceData?.files_count || 0} arquivos mapeados`}
                </span>
              </div>
              <h2 className="text-base font-bold text-white font-mono mt-0.5 truncate max-w-2xl">
                {evidenceData?.title || node.name}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors border border-transparent hover:border-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content Split (Files List vs Code/Git Content) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Files Tree / List */}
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
                  className="w-full pl-8 pr-3 py-1.5 bg-dark-900 border border-white/10 rounded-lg text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-400"
                />
              </div>
            </div>

            {/* Files List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {isCommitModal ? (
                <>
                  <div
                    onClick={() => handleSelectCommitFile(null)}
                    className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                      selectedCommitFile === null
                        ? 'bg-purple-600/25 border-purple-500/50 text-white font-bold shadow-lg shadow-purple-500/10'
                        : 'bg-dark-900/60 border-white/5 hover:border-white/20 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GitCommit className="w-4 h-4 text-purple-400" />
                      <span>Diff Completo do Commit</span>
                    </div>
                    <span className="text-[10px] text-purple-300 font-mono">
                      {evidenceData?.files_modified?.length || 0} arquivos
                    </span>
                  </div>

                  <div className="pt-2 pb-1 px-1 text-[10px] font-mono uppercase text-slate-400 font-semibold tracking-wider">
                    Arquivos Modificados no Commit
                  </div>

                  {(evidenceData?.files_modified || [])
                    .filter((f) => f.relative_path.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((fm) => {
                      const isSelected = selectedCommitFile === fm.relative_path;
                      return (
                        <div
                          key={fm.relative_path}
                          onClick={() => handleSelectCommitFile(fm.relative_path)}
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-purple-600/20 border-purple-500/50 text-white font-semibold'
                              : 'bg-dark-900/60 border-white/5 hover:border-white/20 text-slate-300 hover:bg-white/5'
                          }`}
                        >
                          <span className="truncate text-[11px] font-mono" title={fm.relative_path}>
                            {fm.relative_path}
                          </span>
                          <span className="text-[9px] font-mono font-bold flex-shrink-0">
                            <span className="text-emerald-400">+{fm.lines_added}</span> / <span className="text-rose-400">-{fm.lines_deleted}</span>
                          </span>
                        </div>
                      );
                    })}
                </>
              ) : loadingEvidence ? (
                <div className="p-4 text-center text-xs font-mono text-slate-500 animate-pulse">
                  Carregando arquivos e evidências...
                </div>
              ) : filteredFiles.length === 0 ? (
                <div className="p-4 text-center text-xs font-mono text-slate-500">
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
                              • {fileItem.symbols_count} símbolos
                            </span>
                          )}
                          {fileItem.git_churn && (
                            <span className={`px-1.5 py-0.2 rounded font-bold uppercase text-[9px] ${
                              fileItem.git_churn.risk_level === 'critical' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                              fileItem.git_churn.risk_level === 'high' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' :
                              'bg-amber-500/20 text-amber-300'
                            }`}>
                              🔥 {fileItem.git_churn.risk_level}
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

          {/* Right Column: Code & File Content Inspector / Commit Diff */}
          <div className="flex-1 flex flex-col bg-dark-950/80 min-w-0">
            {isCommitModal ? (
              <>
                {/* Diff Header */}
                <div className="p-3 border-b border-white/10 flex items-center justify-between bg-dark-900/40">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-semibold text-purple-300 truncate">
                      {selectedCommitFile || 'Diff Unificado Completo'}
                    </span>
                    {evidenceData?.author && (
                      <span className="text-[10px] font-mono text-slate-400 truncate max-w-sm">
                        por <span className="text-slate-200">{evidenceData.author}</span> {evidenceData.committed_at ? `em ${evidenceData.committed_at}` : ''}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      if (commitDiff) {
                        navigator.clipboard.writeText(commitDiff);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado!' : 'Copiar Diff'}</span>
                  </button>
                </div>

                {/* Commit Message Box */}
                {evidenceData?.message && (
                  <div className="p-3 bg-purple-950/30 border-b border-purple-500/20 text-xs font-mono text-slate-200 flex items-start gap-2 shadow-inner">
                    <GitCommit className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{evidenceData.message}</span>
                  </div>
                )}

                {/* Diff Content */}
                <div className="flex-1 p-3 overflow-y-auto bg-dark-950/90 font-mono text-xs">
                  {loadingFileContent ? (
                    <div className="h-full flex items-center justify-center text-slate-500 animate-pulse font-mono text-xs">
                      Carregando diff do arquivo...
                    </div>
                  ) : (
                    renderDiffLines(commitDiff)
                  )}
                </div>
              </>
            ) : selectedFile ? (
              <>
                {/* Content Header */}
                <div className="p-3 border-b border-white/10 flex items-center justify-between bg-dark-900/40">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono font-semibold text-slate-200 truncate" title={selectedFile?.relative_path || ''}>
                      {selectedFile?.relative_path}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-400 border border-white/10 uppercase">
                      {selectedFile?.language || 'código'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* View Modes Tabs */}
                    <div className="flex items-center bg-dark-900 border border-white/10 rounded-lg p-0.5 text-xs font-mono">
                      <button
                        onClick={() => setViewMode('raw')}
                        className={`px-2.5 py-1 rounded text-[11px] ${
                          viewMode === 'raw' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Código
                      </button>

                      {selectedFile?.relative_path?.endsWith('.md') && (
                        <button
                          onClick={() => setViewMode('preview')}
                          className={`px-2.5 py-1 rounded text-[11px] ${
                            viewMode === 'preview' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Visualização
                        </button>
                      )}

                      <button
                        onClick={() => setViewMode('git')}
                        className={`px-2.5 py-1 rounded text-[11px] flex items-center gap-1.5 ${
                          viewMode === 'git' ? 'bg-orange-500/20 text-orange-300 font-bold border border-orange-500/30' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <History className="w-3 h-3 text-orange-400" />
                        <span>Histórico Git ({fileCommits.length})</span>
                      </button>
                    </div>

                    {viewMode !== 'git' && (
                      <button
                        onClick={handleCopy}
                        title="Copiar conteúdo"
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-mono text-slate-300 hover:text-white transition-colors"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Symbols Bar (if code file has symbols and not in git view) */}
                {viewMode !== 'git' && selectedFile.symbols && selectedFile.symbols.length > 0 && (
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
                  {viewMode === 'git' ? (
                    <div className="space-y-4">
                      {/* Churn Summary Banner */}
                      {selectedFile.git_churn && (
                        <div className="p-3.5 rounded-xl bg-orange-500/10 border border-orange-500/20 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Nível de Risco</span>
                            <span className={`font-bold uppercase text-xs ${
                              selectedFile.git_churn.risk_level === 'critical' ? 'text-rose-400' :
                              selectedFile.git_churn.risk_level === 'high' ? 'text-orange-400' : 'text-amber-400'
                            }`}>
                              🔥 {selectedFile.git_churn.risk_level} ({Math.round(selectedFile.git_churn.risk_score * 100)}%)
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Frequência</span>
                            <span className="text-white font-bold">{selectedFile.git_churn.commit_count} commits</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Linhas Alteradas</span>
                            <span className="text-emerald-400 font-bold">+{selectedFile.git_churn.lines_added}</span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className="text-rose-400 font-bold">-{selectedFile.git_churn.lines_deleted}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block uppercase">Último Autor</span>
                            <span className="text-slate-200 truncate block">{selectedFile.git_churn.last_author || 'N/A'}</span>
                          </div>
                        </div>
                      )}

                      {/* Temporal Coupling (Arquivos comitados juntos) */}
                      {selectedFile.temporal_coupling && selectedFile.temporal_coupling.length > 0 && (
                        <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
                          <span className="text-[10px] text-purple-300 font-semibold uppercase tracking-wider block mb-1.5">
                            ⚡ Acoplamento Temporal (Comitados Frequentemente Juntos)
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedFile.temporal_coupling.map((tc, tcIdx) => {
                              const otherFile = tc.file_a === selectedFile.relative_path ? tc.file_b : tc.file_a;
                              return (
                                <span key={tcIdx} className="px-2 py-1 rounded bg-black/40 border border-purple-500/30 text-purple-200 text-[11px]">
                                  {otherFile} <strong className="text-purple-400">({tc.co_commit_count}x)</strong>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Commits Timeline */}
                      <div>
                        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <GitCommit className="w-3.5 h-3.5 text-orange-400" />
                          Histórico de Commits que alteraram este arquivo
                        </h4>

                        {loadingCommits ? (
                          <div className="p-6 text-center text-slate-500 animate-pulse">
                            Carregando histórico do Git...
                          </div>
                        ) : fileCommits.length === 0 ? (
                          <div className="p-6 text-center text-slate-500 italic border border-white/5 rounded-xl">
                            Nenhum commit encontrado para este arquivo no histórico do repositório.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {fileCommits.map((c, cIdx) => (
                              <div
                                key={cIdx}
                                className="p-2.5 rounded-xl bg-dark-900/60 border border-white/10 hover:border-white/20 transition-colors flex items-start justify-between gap-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-bold text-[10px]">
                                      {c.commit_hash?.slice(0, 7)}
                                    </span>
                                    <span className="text-slate-300 font-semibold text-xs truncate">
                                      {c.author_name}
                                    </span>
                                    <span className="text-slate-500 text-[10px]">
                                      {c.committed_at?.slice(0, 19)}
                                    </span>
                                  </div>
                                  <p className="text-slate-300 font-sans text-xs leading-relaxed break-words">
                                    {c.message}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : loadingFileContent ? (
                    <div className="h-full flex items-center justify-center text-slate-500 animate-pulse">
                      Carregando conteúdo do arquivo...
                    </div>
                  ) : viewMode === 'preview' && selectedFile?.relative_path?.endsWith('.md') ? (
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
