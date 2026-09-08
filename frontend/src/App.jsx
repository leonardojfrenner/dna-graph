import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { GraphCanvas } from './components/GraphCanvas';
import { DetailsPanel } from './components/DetailsPanel';
import { ProcessingModal } from './components/ProcessingModal';
import {
  checkHealth,
  fetchDatabases,
  fetchDatabaseGraph,
  processDatabase,
  fetchNodeDetails,
  updateNodeStatus
} from './services/api';
import { AlertCircle } from 'lucide-react';

export default function App() {
  const [databases, setDatabases] = useState([]);
  const [selectedDbId, setSelectedDbId] = useState(null);
  const [graphData, setGraphData] = useState(null);
  
  // Single Source of Truth for Navigation State (Immutable String ID)
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeDetails, setNodeDetails] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [llmModel, setLlmModel] = useState('');
  const [zoomResetTrigger, setZoomResetTrigger] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);

  // Derive active selected node directly from graphData and selectedNodeId (100% reference stability)
  const selectedNode = useMemo(() => {
    if (!graphData || !graphData.nodes || !selectedNodeId) return null;
    return graphData.nodes.find((n) => n.id === selectedNodeId) || null;
  }, [graphData, selectedNodeId]);

  // Health check & Initial DB list
  const loadInitialData = useCallback(async () => {
    try {
      const health = await checkHealth();
      setApiConnected(health.status === 'ok');
      setLlmModel(health.model || '');

      const dbs = await fetchDatabases();
      setDatabases(dbs);

      if (dbs.length > 0 && !selectedDbId) {
        setSelectedDbId(dbs[0].id);
      }
    } catch (err) {
      setApiConnected(false);
      setErrorMessage('Não foi possível conectar à API FastAPI. Verifique se o servidor backend está em execução.');
    }
  }, [selectedDbId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load active database graph
  const loadGraph = useCallback(async (dbId) => {
    if (!dbId) return;
    setErrorMessage(null);
    try {
      const graph = await fetchDatabaseGraph(dbId);
      setGraphData(graph);
      setSelectedNodeId(null);
      setNodeDetails(null);
    } catch (err) {
      setErrorMessage(`Erro ao carregar o grafo da base ${dbId}.`);
    }
  }, []);

  useEffect(() => {
    if (selectedDbId) {
      loadGraph(selectedDbId);
    }
  }, [selectedDbId, loadGraph]);

  // Reset all filters to default overview
  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterLevel('all');
    setSelectedNodeId(null);
    setNodeDetails(null);
  }, []);

  // Handle Reprocess
  const handleReprocess = async (dbId = selectedDbId) => {
    if (!dbId) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const updatedGraph = await processDatabase(dbId, true);
      setGraphData(updatedGraph);
      setSelectedNodeId(null);
      setNodeDetails(null);

      // Refresh DB list
      const dbs = await fetchDatabases();
      setDatabases(dbs);
    } catch (err) {
      setErrorMessage(`Erro ao processar a base com GraphRAG: ${err.message || 'Verifique as configurações'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Node selection by string ID (Deterministic)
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

  // Handle Status Update via immutable Node ID
  const handleStatusChange = async (nodeId, newStatus) => {
    if (!selectedDbId || !nodeId) return;
    try {
      const updatedGraph = await updateNodeStatus(selectedDbId, nodeId, newStatus);
      setGraphData(updatedGraph);

      // Refresh DB list metrics
      const dbs = await fetchDatabases();
      setDatabases(dbs);
    } catch (err) {
      setErrorMessage(`Erro ao atualizar o status do elemento.`);
    }
  };

  const currentDb = databases.find((d) => d.id === selectedDbId);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-dark-950 text-slate-100 font-sans">
      {/* Sidebar (Collapsible) */}
      {!isSidebarCollapsed && (
        <Sidebar
          databases={databases}
          selectedDb={currentDb}
          onSelectDb={(id) => setSelectedDbId(id)}
          onReprocessDb={(id) => handleReprocess(id)}
          isProcessing={isProcessing}
          onToggleSidebar={() => setIsSidebarCollapsed(true)}
        />
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden min-w-0">
        {/* Header */}
        <Header
          currentDb={currentDb}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterStatus={filterStatus}
          onFilterStatusChange={setFilterStatus}
          filterLevel={filterLevel}
          onFilterLevelChange={setFilterLevel}
          onResetZoom={() => {
            setZoomResetTrigger((prev) => prev + 1);
            handleResetAllFilters();
          }}
          onReprocess={() => handleReprocess()}
          isProcessing={isProcessing}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {/* Error Toast */}
        {errorMessage && (
          <div className="absolute top-20 left-6 right-6 z-30 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 font-mono text-xs flex items-center justify-between shadow-xl">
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

        {/* Canvas & Details Panel Container */}
        <div className="flex-1 flex h-full relative overflow-hidden min-w-0">
          {/* Neo4j Style Interactive Graph Canvas */}
          <main className="flex-1 h-full relative min-w-0">
            <GraphCanvas
              graphData={graphData}
              selectedNode={selectedNode}
              onSelectNode={handleSelectNode}
              onResetAllFilters={handleResetAllFilters}
              searchQuery={searchQuery}
              filterStatus={filterStatus}
              filterLevel={filterLevel}
              zoomResetTrigger={zoomResetTrigger}
            />
          </main>

          {/* Details Drawer (Always fixed w-80, min-w-[320px], flex-shrink-0) */}
          <DetailsPanel
            selectedNode={selectedNode}
            nodeDetails={nodeDetails}
            graphStats={graphData?.stats}
            onClose={() => handleSelectNode(null)}
            onStatusChange={handleStatusChange}
            onSelectNode={handleSelectNode}
          />
        </div>
      </div>

      {/* Processing Modal */}
      <ProcessingModal isOpen={isProcessing} baseName={currentDb?.title} />
    </div>
  );
}
