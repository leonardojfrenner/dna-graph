import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { GraphCanvas } from './components/GraphCanvas';
import { Tensor3DCanvas } from './components/Tensor3DCanvas';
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
  fetchGitSummary,
  expandTopologyNode,
  collapseTopologyNode,
  fetchTopologyImpact,
  fetchComponentScope,
  fetchTensorEntities,
  fetchTensorFlow
} from './services/api';
import { AlertCircle, PanelRightOpen } from 'lucide-react';

export default function App() {
  const [databases, setDatabases] = useState([]);
  const [selectedDbId, setSelectedDbId] = useState(null);
  const [graphData, setGraphData] = useState(null);
  const [gitSummary, setGitSummary] = useState(null);
  const [currentProjectPath, setCurrentProjectPath] = useState('');
  const [viewMode, setViewMode] = useState('3d'); // '3d' by default | '2d'

  // Question-Driven Lens State ('structure' | 'data_flow' | 'git' | 'risk')
  const [activeLens, setActiveLens] = useState('structure');
  const [availableEntities, setAvailableEntities] = useState([]);
  const [activeEntity, setActiveEntity] = useState(null);
  const [tensorFlowEvents, setTensorFlowEvents] = useState([]);
  const [isLoadingTensorFlow, setIsLoadingTensorFlow] = useState(false);
  
  // Topological Continuity State (Expanded Nodes & Impact View)
  const [expandedNodeIds, setExpandedNodeIds] = useState(new Set());
  const [isImpactView, setIsImpactView] = useState(false);
  const [backupGraphData, setBackupGraphData] = useState(null);
  const [currentScope, setCurrentScope] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  
  // Single Source of Truth for Navigation State (Immutable String ID)
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeDetails, setNodeDetails] = useState(null);
  const [inspectingNode, setInspectingNode] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isDetailsPanelCollapsed, setIsDetailsPanelCollapsed] = useState(false);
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
      fetchTensorEntities(selectedDbId)
        .then((res) => setAvailableEntities(res.entities || []))
        .catch(() => setAvailableEntities([]));
    }
  }, [selectedDbId, loadGraph]);

  // Handle Data Flow Entity Selection (Activates Spotlight Mode)
  const handleSelectEntity = async (entityName) => {
    if (!entityName) return;
    setActiveLens('data_flow');
    setActiveEntity(entityName);
    setIsLoadingTensorFlow(true);
    setIsDetailsPanelCollapsed(false); // Open panel to view timeline

    try {
      const flow = await fetchTensorFlow(selectedDbId, entityName);
      setTensorFlowEvents(flow.events || []);
    } catch (err) {
      setErrorMessage(`Erro ao fatiar fluxo do tensor para '${entityName}'.`);
      setTensorFlowEvents([]);
    } finally {
      setIsLoadingTensorFlow(false);
    }
  };

  // Clear Tensor Spotlight
  const handleClearActiveEntity = () => {
    setActiveEntity(null);
    setTensorFlowEvents([]);
  };

  // Omnibox Smart Search Handler
  const handleSearchChange = (query) => {
    setSearchQuery(query);
    if (!query) return;

    if (query.toLowerCase().startsWith('fluxo:')) {
      const entity = query.slice(6).trim();
      if (entity && entity !== activeEntity) {
        handleSelectEntity(entity);
      }
    } else if (query.toLowerCase().startsWith('impacto:')) {
      const symb = query.slice(8).trim();
      if (symb) {
        const found = graphData?.nodes?.find(n => n.name.toLowerCase() === symb.toLowerCase() || n.id.toLowerCase() === symb.toLowerCase());
        if (found) {
          handleInvestigateImpact(found.id);
        }
      }
    }
  };

  // Derive Tensor Spotlight Highlight Set
  const tensorHighlight = useMemo(() => {
    if (activeLens !== 'data_flow' || !activeEntity) return null;

    const participatingNodeIds = new Set();
    const highlightedEdgeIds = new Set();

    (tensorFlowEvents || []).forEach((evt) => {
      if (evt.source_file) {
        participatingNodeIds.add(`file:${evt.source_file}`);
        participatingNodeIds.add(evt.source_file);
      }
      if (evt.target_file) {
        participatingNodeIds.add(`file:${evt.target_file}`);
        participatingNodeIds.add(evt.target_file);
      }
      if (evt.source_symbol) {
        participatingNodeIds.add(evt.source_symbol);
      }
      if (evt.target_symbol) {
        participatingNodeIds.add(evt.target_symbol);
      }

      if (evt.source_file && evt.target_file) {
        highlightedEdgeIds.add(`file:${evt.source_file}->file:${evt.target_file}`);
        highlightedEdgeIds.add(`${evt.source_file}->${evt.target_file}`);
      }
    });

    return {
      activeEntity,
      participatingNodeIds,
      highlightedEdgeIds,
      flowEvents: tensorFlowEvents
    };
  }, [activeLens, activeEntity, tensorFlowEvents]);

  // Reset all filters to default overview
  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterLevel('all');
    setSelectedNodeId(null);
    setNodeDetails(null);
    setActiveEntity(null);
    setTensorFlowEvents([]);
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

    if (targetId) {
      setIsDetailsPanelCollapsed(false); // Auto-reopen panel when user clicks an active node
    }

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

  // Handle Topological Continuous Expansion / Collapse
  const handleToggleExpandNode = async (node) => {
    if (!node || !node.id) return;
    if (expandedNodeIds.has(node.id)) {
      await handleCollapseNode(node.id);
    } else {
      await handleExpandNode(node.id);
    }
  };

  const handleExpandNode = async (nodeId) => {
    if (!selectedDbId || !graphData) return;
    try {
      const visibleNodeIds = graphData.nodes.map(n => n.id);
      const res = await expandTopologyNode(selectedDbId, nodeId, visibleNodeIds);

      if (res.new_nodes && res.new_nodes.length > 0) {
        setGraphData(prev => {
          if (!prev) return prev;
          const existingNodeIds = new Set(prev.nodes.map(n => n.id));
          const addedNodes = res.new_nodes.filter(n => !existingNodeIds.has(n.id));

          const removeEdgeIds = new Set(res.edges_to_remove || []);
          const remainingEdges = prev.edges.filter(e => {
            const eid = e.id || `macro:${e.source}->${e.target}`;
            return !removeEdgeIds.has(eid) && !removeEdgeIds.has(`macro:${e.source}->${e.target}`);
          });

          const existingEdgeIds = new Set(remainingEdges.map(e => e.id || `${e.source}->${e.target}`));
          const addedEdges = (res.new_edges || []).filter(e => !existingEdgeIds.has(e.id || `${e.source}->${e.target}`));

          return {
            ...prev,
            nodes: [...prev.nodes, ...addedNodes],
            edges: [...remainingEdges, ...addedEdges]
          };
        });

        setExpandedNodeIds(prev => new Set([...prev, nodeId]));
      }
    } catch (err) {
      setErrorMessage(`Erro ao expandir elemento topológico: ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleCollapseNode = async (nodeId) => {
    if (!selectedDbId || !graphData) return;
    try {
      const visibleNodeIds = graphData.nodes.map(n => n.id);
      const res = await collapseTopologyNode(selectedDbId, nodeId, visibleNodeIds);

      let nodesToRemove = new Set();
      setGraphData(prev => {
        if (!prev) return prev;

        const getDescendantIds = (parentId, nodes) => {
          const direct = nodes.filter(n => n.parent === parentId).map(n => n.id);
          let all = [...direct];
          for (const cid of direct) {
            all = [...all, ...getDescendantIds(cid, nodes)];
          }
          return all;
        };

        nodesToRemove = new Set(getDescendantIds(nodeId, prev.nodes));
        const remainingNodes = prev.nodes.filter(n => !nodesToRemove.has(n.id));

        const remainingEdges = prev.edges.filter(e => !nodesToRemove.has(e.source) && !nodesToRemove.has(e.target));

        const restoredEdges = res.edges_to_restore || [];
        const edgeMap = new Map();
        remainingEdges.forEach(e => edgeMap.set(e.id || `${e.source}->${e.target}`, e));
        restoredEdges.forEach(e => edgeMap.set(e.id || `${e.source}->${e.target}`, e));

        return {
          ...prev,
          nodes: remainingNodes,
          edges: Array.from(edgeMap.values())
        };
      });

      setExpandedNodeIds(prev => {
        const next = new Set(prev);
        next.delete(nodeId);
        nodesToRemove.forEach(id => next.delete(id));
        return next;
      });
    } catch (err) {
      setErrorMessage(`Erro ao recolher elemento topológico: ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleInvestigateImpact = async (nodeId) => {
    if (!selectedDbId) return;
    setIsProcessing(true);
    try {
      if (!isImpactView) {
        setBackupGraphData(graphData);
      }
      const impactData = await fetchTopologyImpact(selectedDbId, nodeId, 'both', 1);
      if (impactData && impactData.nodes) {
        setGraphData({
          database_id: selectedDbId,
          nodes: impactData.nodes,
          edges: impactData.edges,
          bounding_boxes: impactData.bounding_boxes || [],
          stats: {
            nodes_count: impactData.nodes.length,
            relationships_count: impactData.edges.length,
            completed: impactData.nodes.length,
            in_progress: 0,
            pending: 0,
            blocked: 0,
            completion_percentage: 100,
            regions: impactData.stats?.regions || {},
            regions_list: impactData.stats?.regions_list || []
          }
        });
        setIsImpactView(true);
      }
    } catch (err) {
      setErrorMessage(`Erro ao calcular impacto (Blast Radius): ${err.message || 'Verifique o backend'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEnterScope = async (componentId, parentScope = currentScope) => {
    if (!selectedDbId || !componentId) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const scopeData = await fetchComponentScope(selectedDbId, componentId, parentScope);
      setGraphData({
        database_id: selectedDbId,
        nodes: scopeData.nodes,
        edges: scopeData.edges,
        bounding_boxes: scopeData.bounding_boxes || [],
        stats: {
          nodes_count: scopeData.nodes.length,
          relationships_count: scopeData.edges.length,
          completed: scopeData.nodes.length,
          in_progress: 0,
          pending: 0,
          blocked: 0,
          completion_percentage: 100,
          regions: scopeData.stats?.regions || {},
          regions_list: scopeData.stats?.regions_list || []
        }
      });
      setCurrentScope(componentId);
      setBreadcrumbs(scopeData.breadcrumbs || []);
      setSelectedNodeId(componentId);

      try {
        const details = await fetchNodeDetails(selectedDbId, componentId);
        setNodeDetails(details);
      } catch (err) {
        const found = scopeData.nodes.find(n => n.id === componentId);
        setNodeDetails(found ? { node: found } : null);
      }
    } catch (err) {
      setErrorMessage(`Erro ao entrar no escopo: ${err.message || 'Verifique o backend'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNavigateBreadcrumb = async (item) => {
    if (!selectedDbId) return;
    if (item.id === 'macro') {
      handleRestoreMacroView();
    } else {
      await handleEnterScope(item.id, null);
    }
  };

  const handleGoBackScope = async () => {
    if (!breadcrumbs || breadcrumbs.length <= 1) {
      handleRestoreMacroView();
      return;
    }
    const parentItem = breadcrumbs[breadcrumbs.length - 2];
    await handleNavigateBreadcrumb(parentItem);
  };

  const handleRestoreMacroView = () => {
    if (backupGraphData) {
      setGraphData(backupGraphData);
      setBackupGraphData(null);
    } else if (selectedDbId) {
      loadGraph(selectedDbId);
    }
    setIsImpactView(false);
    setExpandedNodeIds(new Set());
    setCurrentScope(null);
    setBreadcrumbs([]);
    setSelectedNodeId(null);
    setNodeDetails(null);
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
          onSearchChange={handleSearchChange}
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
          isDetailsPanelCollapsed={isDetailsPanelCollapsed}
          onToggleDetailsPanel={() => setIsDetailsPanelCollapsed((prev) => !prev)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          activeLens={activeLens}
          onActiveLensChange={setActiveLens}
          availableEntities={availableEntities}
          onSelectEntity={handleSelectEntity}
          activeEntity={activeEntity}
          onClearActiveEntity={handleClearActiveEntity}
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
          {/* Interactive Graph Canvas (2D Tático Cytoscape vs 3D WebGL Spatial Tensor) */}
          <main className="flex-1 h-full relative min-w-0 transition-all duration-300">
            {viewMode === '2d' ? (
              <GraphCanvas
                graphData={graphData}
                selectedNode={selectedNode}
                onSelectNode={handleSelectNode}
                onToggleExpandNode={handleToggleExpandNode}
                onEnterScope={handleEnterScope}
                onInvestigateImpact={handleInvestigateImpact}
                currentScope={currentScope}
                breadcrumbs={breadcrumbs}
                onNavigateBreadcrumb={handleNavigateBreadcrumb}
                onGoBackScope={handleGoBackScope}
                onResetAllFilters={handleResetAllFilters}
                searchQuery={searchQuery}
                filterStatus={filterStatus}
                filterLevel={filterLevel}
                zoomResetTrigger={zoomResetTrigger}
                databaseId={selectedDbId}
                activeLens={activeLens}
                tensorHighlight={tensorHighlight}
                onClearActiveEntity={handleClearActiveEntity}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />
            ) : (
              <Tensor3DCanvas
                graphData={graphData}
                selectedNode={selectedNode}
                onSelectNode={handleSelectNode}
                onToggleExpandNode={handleToggleExpandNode}
                onEnterScope={handleEnterScope}
                onInvestigateImpact={handleInvestigateImpact}
                currentScope={currentScope}
                breadcrumbs={breadcrumbs}
                onNavigateBreadcrumb={handleNavigateBreadcrumb}
                onGoBackScope={handleGoBackScope}
                onResetAllFilters={handleResetAllFilters}
                searchQuery={searchQuery}
                filterStatus={filterStatus}
                filterLevel={filterLevel}
                zoomResetTrigger={zoomResetTrigger}
                databaseId={selectedDbId}
                activeLens={activeLens}
                tensorHighlight={tensorHighlight}
                onClearActiveEntity={handleClearActiveEntity}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />
            )}

            {/* Floating Re-open Button when Details Panel is Collapsed */}
            {isDetailsPanelCollapsed && (
              <button
                onClick={() => setIsDetailsPanelCollapsed(false)}
                title="Expandir Painel de Detalhes & Visão Geral"
                className="absolute top-16 right-4 z-20 flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-950/90 border border-white/15 text-slate-300 hover:text-white backdrop-blur-md font-mono text-xs shadow-2xl hover:bg-dark-900 transition-all cursor-pointer group animate-fade-in"
              >
                <PanelRightOpen className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-semibold tracking-wider uppercase">
                  {selectedNode ? (selectedNode.name || 'Detalhes') : 'Visão Geral'}
                </span>
              </button>
            )}
          </main>

          {/* Details Drawer (Always fixed w-80, min-w-[320px], flex-shrink-0) */}
          {!isDetailsPanelCollapsed && (
            <DetailsPanel
              selectedNode={selectedNode}
              nodeDetails={nodeDetails}
              graphStats={graphData?.stats}
              gitSummary={gitSummary}
              isExpanded={selectedNode ? expandedNodeIds.has(selectedNode.id) : false}
              isImpactView={isImpactView}
              currentScope={currentScope}
              onEnterScope={(id) => handleEnterScope(id)}
              onGoBackScope={handleGoBackScope}
              onExpandNode={(node) => handleExpandNode(node.id)}
              onCollapseNode={(node) => handleCollapseNode(node.id)}
              onInvestigateImpact={(node) => handleInvestigateImpact(node.id)}
              onRestoreMacroView={handleRestoreMacroView}
              onClose={() => handleSelectNode(null)}
              onStatusChange={handleStatusChange}
              onSelectNode={handleSelectNode}
              onInspectNode={(node) => setInspectingNode(node)}
              onToggleCollapse={() => setIsDetailsPanelCollapsed(true)}
              activeLens={activeLens}
              availableEntities={availableEntities}
              activeEntity={activeEntity}
              flowEvents={tensorFlowEvents}
              isLoadingFlow={isLoadingTensorFlow}
              onSelectEntity={handleSelectEntity}
              onClearActiveEntity={handleClearActiveEntity}
              activeDatabaseId={selectedDbId}
            />
          )}
        </div>
      </div>

      {/* Processing Modal */}
      <ProcessingModal isOpen={isProcessing} baseName={currentDb?.title} />

      {/* Node Evidence Inspection Modal */}
      <NodeInspectionModal
        isOpen={!!inspectingNode}
        onClose={() => setInspectingNode(null)}
        node={inspectingNode}
        databaseId={selectedDbId}
      />
    </div>
  );
}
