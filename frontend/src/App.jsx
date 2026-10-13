import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { GraphCanvas } from './components/GraphCanvas';
import { DetailsPanel } from './components/DetailsPanel';
import { ProcessingModal } from './components/ProcessingModal';
import { NodeInspectionModal } from './components/NodeInspectionModal';
import {
  checkHealth,
  fetchDatabases,
  fetchDatabaseGraph,
  processDatabase,
  fetchNodeDetails,
  updateNodeStatus,
  fetchCurrentProject,
  linkProject,
  deleteDatabase,
  scanAndIndexProject,
  fetchGitSummary
} from './services/api';
import { AlertCircle } from 'lucide-react';

export default function App() {
  const [databases, setDatabases] = useState([]);
  const [selectedDbId, setSelectedDbId] = useState(null);
  const [graphData, setGraphData] = useState(null);
  const [gitSummary, setGitSummary] = useState(null);
  const [currentProjectPath, setCurrentProjectPath] = useState('');
  
  // Single Source of Truth for Navigation State (Immutable String ID)
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeDetails, setNodeDetails] = useState(null);
  const [inspectingNode, setInspectingNode] = useState(null);
  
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

  // Health check & Initial Project / DB list
  const loadInitialData = useCallback(async () => {
    try {
      const health = await checkHealth();
      setApiConnected(health.status === 'ok');
      setLlmModel(health.model || '');

      const proj = await fetchCurrentProject();
      setCurrentProjectPath(proj.project_path || '');
      setDatabases(proj.databases || []);

      if (proj.databases && proj.databases.length > 0 && !selectedDbId) {
        setSelectedDbId(proj.databases[0].id);
      }
    } catch (err) {
      setApiConnected(false);
      setErrorMessage('Não foi possível conectar à API FastAPI. Verifique se o servidor backend está em execução.');
    }
  }, [selectedDbId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle Project Link
  const handleLinkProject = async (newPath) => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await linkProject(newPath);
      setCurrentProjectPath(res.project_path);
      setDatabases(res.databases);
      if (res.databases && res.databases.length > 0) {
        setSelectedDbId(res.databases[0].id);
      } else {
        setSelectedDbId(null);
        setGraphData(null);
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.detail || `Erro ao vincular caminho '${newPath}'.`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Delete / Clear DB Cache from DNA Graph
  const handleDeleteDb = async (dbId) => {
    setErrorMessage(null);
    try {
      const updatedDbs = await deleteDatabase(dbId);
      setDatabases(updatedDbs);
      if (selectedDbId === dbId) {
        if (updatedDbs.length > 0) {
          setSelectedDbId(updatedDbs[0].id);
        } else {
          setSelectedDbId(null);
          setGraphData(null);
        }
      }
    } catch (err) {
      setErrorMessage(`Erro ao excluir '${dbId}' do DNA Graph.`);
    }
  };

  // Load active database graph
  const loadGraph = useCallback(async (dbId) => {
    if (!dbId) return;
    setErrorMessage(null);
    try {
      const graph = await fetchDatabaseGraph(dbId);
      setGraphData(graph);
      setSelectedNodeId(null);
      setNodeDetails(null);
      fetchGitSummary().then(setGitSummary).catch(() => {});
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
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
      fetchGitSummary().then(setGitSummary).catch(() => {});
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
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
    } catch (err) {
      setErrorMessage(`Erro ao atualizar o status do elemento.`);
    }
  };

  // Handle AST Scan & Overview Agent
  const handleScanAndIndex = async () => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await scanAndIndexProject();
      if (res.graph) {
        setGraphData(res.graph);
      }
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
      if (proj.databases && proj.databases.length > 0) {
        setSelectedDbId(proj.databases[0].id);
      }
    } catch (err) {
      setErrorMessage(`Erro ao escanear AST e gerar Cérebro: ${err.message || 'Verifique o backend'}`);
    } finally {
      setIsProcessing(false);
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
          onDeleteDb={handleDeleteDb}
          currentProjectPath={currentProjectPath}
          onLinkProject={handleLinkProject}
          onScanAndIndex={handleScanAndIndex}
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
            gitSummary={gitSummary}
            onClose={() => handleSelectNode(null)}
            onStatusChange={handleStatusChange}
            onSelectNode={handleSelectNode}
            onInspectNode={(node) => setInspectingNode(node)}
          />
        </div>
      </div>

      {/* Processing Modal */}
      <ProcessingModal isOpen={isProcessing} baseName={currentDb?.title} />

      {/* Node Evidence Inspection Modal */}
      <NodeInspectionModal
        isOpen={!!inspectingNode}
        onClose={() => setInspectingNode(null)}
        node={inspectingNode}
      />
    </div>
  );
}
