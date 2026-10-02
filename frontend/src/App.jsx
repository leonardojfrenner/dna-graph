import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { GraphCanvas } from './components/GraphCanvas';
import { DetailsPanel } from './components/DetailsPanel';
import { ProcessingModal } from './components/ProcessingModal';
import { ScanModal } from './components/ScanModal';
import { TextGraphModal } from './components/TextGraphModal';
import { CognitiveContextModal } from './components/CognitiveContextModal';
import {
  checkHealth,
  fetchDatabases,
  fetchDatabaseGraph,
  processDatabase,
  fetchNodeDetails,
  updateNodeStatus,
  clearProjectData
} from './services/api';
import { AlertCircle } from 'lucide-react';

import { CognitiveOverviewCanvas } from './components/CognitiveOverviewCanvas';

export default function App() {
  const [databases, setDatabases] = useState([]);
  const [selectedDbId, setSelectedDbId] = useState(null);
  const [graphData, setGraphData] = useState(null);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeDetails, setNodeDetails] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [activeVisualLayer, setActiveVisualLayer] = useState(1);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isTextModalOpen, setIsTextModalOpen] = useState(false);
  const [isCognitiveModalOpen, setIsCognitiveModalOpen] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [llmModel, setLlmModel] = useState('');
  const [zoomResetTrigger, setZoomResetTrigger] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);

  const selectedNode = useMemo(() => {
    if (!graphData || !graphData.nodes || !selectedNodeId) return null;
    return graphData.nodes.find((n) => n.id === selectedNodeId) || null;
  }, [graphData, selectedNodeId]);

  const loadInitialData = useCallback(async () => {
    try {
      const health = await checkHealth();
      setApiConnected(health.status === 'ok');
      setLlmModel(health.model || '');

      const dbs = await fetchDatabases();
      setDatabases(dbs);

      if (dbs.length > 0 && !selectedDbId) {
        // Default to ecommerce-system sample or first available project
        const defaultDb = dbs.find(d => d.id === 'ecommerce-system') || dbs[0];
        setSelectedDbId(defaultDb.id);
      }
    } catch (err) {
      setApiConnected(false);
      setErrorMessage('Não foi possível conectar à API FastAPI. Verifique se o servidor backend está em execução.');
    }
  }, [selectedDbId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const loadGraph = useCallback(async (dbId) => {
    if (!dbId) return;
    setErrorMessage(null);
    try {
      const graph = await fetchDatabaseGraph(dbId);
      setGraphData(graph);
      setSelectedNodeId(null);
      setNodeDetails(null);
    } catch (err) {
      setErrorMessage(`Erro ao carregar o grafo do projeto ${dbId}.`);
    }
  }, []);

  useEffect(() => {
    if (selectedDbId) {
      loadGraph(selectedDbId);
    }
  }, [selectedDbId, loadGraph]);

  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterLevel('all');
    setActiveVisualLayer(1);
    setSelectedNodeId(null);
    setNodeDetails(null);
  }, []);

  const handleReprocess = async (dbId = selectedDbId) => {
    if (!dbId) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const updatedGraph = await processDatabase(dbId, true);
      setGraphData(updatedGraph);
      setSelectedNodeId(null);
      setNodeDetails(null);

      const dbs = await fetchDatabases();
      setDatabases(dbs);
    } catch (err) {
      setErrorMessage(`Erro ao re-indexar projeto com Tree-sitter: ${err.message || 'Verifique o diretório'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClearDb = async (dbId = selectedDbId) => {
    if (!dbId) return;
    const targetDb = databases.find(d => d.id === dbId);
    const dbTitle = targetDb?.title || dbId;

    const confirmWipe = window.confirm(
      `Deseja realmente excluir e remover o projeto "${dbTitle}" do menu lateral?\n\nTodos os dados indexados e o conhecimento do repositório serão apagados e ele sairá da lista.`
    );

    if (!confirmWipe) return;

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      await clearProjectData(dbId);

      const dbs = await fetchDatabases();
      setDatabases(dbs);

      if (selectedDbId === dbId) {
        const remainingDbs = dbs.filter(d => d.id !== dbId);
        const nextDbId = remainingDbs.length > 0 ? remainingDbs[0].id : null;
        setSelectedDbId(nextId => nextDbId);
        if (nextDbId) {
          await loadGraph(nextDbId);
        } else {
          setGraphData(null);
        }
      }
      setSelectedNodeId(null);
      setNodeDetails(null);
      setIsCognitiveModalOpen(false);
    } catch (err) {
      setErrorMessage(`Erro ao excluir projeto ${dbTitle}: ${err.message || 'Falha no servidor'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSelectNode = async (node) => {
    const targetId = typeof node === 'string' ? node : node?.id || null;
    setSelectedNodeId(targetId);

    if (!targetId || !selectedDbId) {
      setNodeDetails(null);
      return;
    }

    try {
      const details = await fetchNodeDetails(selectedDbId, targetId);
      setNodeDetails(details);
    } catch (err) {
      setNodeDetails(null);
    }
  };

  const handleStatusChange = async (nodeId, newStatus) => {
    if (!selectedDbId || !nodeId) return;
    try {
      const updatedGraph = await updateNodeStatus(selectedDbId, nodeId, newStatus);
      setGraphData(updatedGraph);

      const dbs = await fetchDatabases();
      setDatabases(dbs);
    } catch (err) {
      setErrorMessage(`Erro ao atualizar o status do elemento.`);
    }
  };

  const handleScanComplete = async (newProjectId) => {
    const dbs = await fetchDatabases();
    setDatabases(dbs);
    if (newProjectId) {
      setSelectedDbId(newProjectId);
    }
  };

  const currentDb = databases.find((d) => d.id === selectedDbId);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-dark-950 text-slate-100 font-sans">
      {!isSidebarCollapsed && (
        <Sidebar
          databases={databases}
          selectedDb={currentDb}
          onSelectDb={(id) => setSelectedDbId(id)}
          onReprocessDb={(id) => handleReprocess(id)}
          onClearDb={(id) => handleClearDb(id)}
          onOpenScanModal={() => setIsScanModalOpen(true)}
          isProcessing={isProcessing}
          onToggleSidebar={() => setIsSidebarCollapsed(true)}
        />
      )}

      <div className="flex-1 flex flex-col h-full relative overflow-hidden min-w-0">
        <Header
          currentDb={currentDb}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterStatus={filterStatus}
          onFilterStatusChange={setFilterStatus}
          filterLevel={filterLevel}
          onFilterLevelChange={setFilterLevel}
          activeVisualLayer={activeVisualLayer}
          onSelectVisualLayer={setActiveVisualLayer}
          onResetZoom={() => {
            setZoomResetTrigger((prev) => prev + 1);
            handleResetAllFilters();
          }}
          onReprocess={() => handleReprocess()}
          onClearDb={() => handleClearDb()}
          onOpenScanModal={() => setIsScanModalOpen(true)}
          onOpenTextModal={() => setIsTextModalOpen(true)}
          onOpenCognitiveModal={() => setIsCognitiveModalOpen(true)}
          isProcessing={isProcessing}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {errorMessage && (
          <div className="absolute top-24 left-6 right-6 z-30 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-mono text-xs flex items-center justify-between shadow-xl">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-400 hover:text-white underline ml-4 font-bold"
            >
              Fechar
            </button>
          </div>
        )}

        <div className="flex-1 flex h-full relative overflow-hidden min-w-0">
          <main className="flex-1 h-full relative min-w-0">
            {activeVisualLayer === 1 ? (
              <CognitiveOverviewCanvas
                currentDb={currentDb}
                onSelectVisualLayer={setActiveVisualLayer}
                onSelectNode={handleSelectNode}
                graphData={graphData}
                selectedNode={selectedNode}
                onResetAllFilters={handleResetAllFilters}
                searchQuery={searchQuery}
                filterStatus={filterStatus}
                filterLevel={filterLevel}
                zoomResetTrigger={zoomResetTrigger}
              />
            ) : (
              <GraphCanvas
                graphData={graphData}
                selectedNode={selectedNode}
                onSelectNode={handleSelectNode}
                onResetAllFilters={handleResetAllFilters}
                searchQuery={searchQuery}
                filterStatus={filterStatus}
                filterLevel={filterLevel}
                activeVisualLayer={activeVisualLayer}
                zoomResetTrigger={zoomResetTrigger}
              />
            )}
          </main>


          <DetailsPanel
            selectedNode={selectedNode}
            nodeDetails={nodeDetails}
            graphStats={graphData?.stats}
            selectedDbId={selectedDbId}
            onClose={() => handleSelectNode(null)}
            onStatusChange={handleStatusChange}
            onSelectNode={handleSelectNode}
          />
        </div>
      </div>

      <ProcessingModal isOpen={isProcessing} baseName={currentDb?.title} />
      <ScanModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        onScanComplete={handleScanComplete}
      />
      <TextGraphModal
        isOpen={isTextModalOpen}
        onClose={() => setIsTextModalOpen(false)}
        graphData={graphData}
        currentDb={currentDb}
      />
      <CognitiveContextModal
        isOpen={isCognitiveModalOpen}
        onClose={() => setIsCognitiveModalOpen(false)}
        selectedDbId={selectedDbId}
        projectTitle={currentDb?.title}
      />
    </div>
  );
}
