import React, { useState, useEffect, useRef, useCallback } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { X, Flame, GitBranch, Zap, Info } from 'lucide-react';
import { fetchGitSubgraph } from '../services/api';

if (!cytoscape.prototype._dagreRegistered) {
  cytoscape.use(dagre);
  cytoscape.prototype._dagreRegistered = true;
}

// Vibrant High-Contrast Development Status Palette (Green, Amber, Blue, Red)
const STATUS_NODE_STYLES = {
  completed: { bg: '#059669', border: '#34d399', text: '#ffffff', glow: 'rgba(52, 211, 153, 0.75)' },
  in_progress: { bg: '#d97706', border: '#fbbf24', text: '#ffffff', glow: 'rgba(251, 191, 36, 0.75)' },
  pending: { bg: '#3b82f6', border: '#93c5fd', text: '#ffffff', glow: 'rgba(147, 197, 253, 0.75)' },
  blocked: { bg: '#dc2626', border: '#fca5a5', text: '#ffffff', glow: 'rgba(252, 165, 165, 0.75)' }
};

const NODE_LEVEL_SIZES = {
  0: 92, // Project
  1: 78, // Module
  2: 66, // Feature / Requirement
  3: 54  // Step / Task
};

export const GraphCanvas = ({
  graphData,
  selectedNode,
  onSelectNode,
  onToggleExpandNode,
  onEnterScope,
  onInvestigateImpact,
  currentScope = null,
  breadcrumbs = [],
  onNavigateBreadcrumb,
  onGoBackScope,
  onResetAllFilters,
  searchQuery,
  filterStatus,
  filterLevel,
  zoomResetTrigger,
  databaseId = null
}) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const selectCallbackRef = useRef(onSelectNode);
  const toggleExpandRef = useRef(onToggleExpandNode);
  const enterScopeRef = useRef(onEnterScope);
  const investigateImpactRef = useRef(onInvestigateImpact);

  // Layer Visibility Controls
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showCommits, setShowCommits] = useState(false);
  const [showCoCommits, setShowCoCommits] = useState(false);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [layerNotification, setLayerNotification] = useState(null);

  useEffect(() => {
    selectCallbackRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    toggleExpandRef.current = onToggleExpandNode;
  }, [onToggleExpandNode]);

  useEffect(() => {
    enterScopeRef.current = onEnterScope;
  }, [onEnterScope]);

  useEffect(() => {
    investigateImpactRef.current = onInvestigateImpact;
  }, [onInvestigateImpact]);

  // Global ESC key listener to clear selection & restore default overview with 100% bright status colors
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (onResetAllFilters) onResetAllFilters();
        if (selectCallbackRef.current) selectCallbackRef.current(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onResetAllFilters]);

  // Initialize Cytoscape and layout ONLY when graph data or filter parameters change
  useEffect(() => {
    if (!containerRef.current || !graphData || !graphData.nodes) return;
    setShowCommits(false);
    setShowCoCommits(false);

    // Filter nodes according to level & status
    const filteredNodes = graphData.nodes.filter((node) => {
      if (filterStatus !== 'all' && node.status !== filterStatus) return false;
      if (filterLevel === 'macro' && node.level > 1) return false;
      if (filterLevel === 'micro' && node.level <= 1) return false;
      return true;
    });

    const nodeIds = new Set(filteredNodes.map((n) => n.id));

    // Filter edges
    const filteredEdges = graphData.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
    );

    const cyElements = [
      ...filteredNodes.map((node) => {
        const statusStyle = STATUS_NODE_STYLES[node.status] || STATUS_NODE_STYLES.pending;
        const size = NODE_LEVEL_SIZES[node.level] || 64;
        const isSearchMatch = searchQuery && node.name.toLowerCase().includes(searchQuery.toLowerCase());
        const isHotspot = node.id.includes('_hotspot_') || node.metadata?.risk_level === 'critical';
        const isStructural = node.type === 'structural_component';
        const isFile = node.type === 'file';
        const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
        const isHighRisk = node.metadata?.risk_level === 'high';

        let bg = statusStyle.bg;
        let border = isSearchMatch ? '#fbbf24' : statusStyle.border;
        let glow = isSearchMatch ? '#fbbf24' : statusStyle.glow;
        let borderWidth = isSearchMatch ? 4 : 2.5;

        if (isCommit) {
          bg = '#2e1065';
          border = isSearchMatch ? '#fbbf24' : '#a855f7';
          glow = 'rgba(168, 85, 247, 0.85)';
          borderWidth = 3;
        } else if (isStructural) {
          bg = '#0f172a';
          border = isSearchMatch ? '#fbbf24' : '#38bdf8';
          glow = 'rgba(56, 189, 248, 0.5)';
          borderWidth = 3;
        } else if (isHotspot) {
          bg = '#dc2626';
          border = isSearchMatch ? '#fbbf24' : '#fda4af';
          glow = 'rgba(239, 68, 68, 0.9)';
          borderWidth = 3.5;
        } else if (isHighRisk) {
          border = isSearchMatch ? '#fbbf24' : '#fb923c';
          glow = 'rgba(251, 146, 60, 0.85)';
          borderWidth = 3;
        }

        return {
          data: {
            id: node.id,
            label: node.name || node.label,
            type: node.type,
            status: node.status,
            level: node.level,
            rawNode: node,
            bg: bg,
            border: border,
            borderWidth: borderWidth,
            textColor: isCommit ? '#ffffff' : statusStyle.text,
            size: isCommit ? 60 : (isStructural ? Math.max(size, 82) : size),
            glow: glow,
            isStructural: isStructural ? 1 : 0,
            isCommit: isCommit ? 1 : 0
          }
        };
      }),

      ...filteredEdges.map((edge, idx) => {
        const isTemporal = edge.type === 'comitado_junto';
        const isModifica = edge.type === 'modifica';
        const isBridge = edge.is_bridge || false;
        const edgeColor =
          isBridge
            ? '#a855f7'
            : edge.type === 'depende_de'
            ? '#f59e0b'
            : edge.type === 'bloqueia'
            ? '#f43f5e'
            : isTemporal
            ? '#c084fc'
            : isModifica
            ? '#c084fc'
            : '#38bdf8';

        const edgeLabel =
          isBridge
            ? `ponte (${edge.type})`
            : edge.type === 'depende_de'
            ? 'depende de'
            : edge.type === 'bloqueia'
            ? 'bloqueia'
            : isTemporal
            ? (edge.label || 'comitado junto')
            : isModifica
            ? (edge.label || 'modifica')
            : (edge.label || '');

        return {
          data: {
            id: edge.id || `edge_${edge.source}_${edge.target}_${idx}`,
            source: edge.source,
            target: edge.target,
            edgeLabel: edgeLabel,
            edgeType: edge.type,
            edgeColor: edgeColor,
            isBridge: isBridge ? 1 : 0
          }
        };
      })
    ];

    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: cyElements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(bg)',
            'border-color': 'data(border)',
            'border-width': 'data(borderWidth)',
            'color': 'data(textColor)',
            'label': 'data(label)',
            'shape': 'ellipse',
            'width': 'data(size)',
            'height': 'data(size)',
            'font-size': node => (node.data('level') === 0 ? '11px' : node.data('level') === 1 ? '10px' : '9px'),
            'font-weight': 500,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-wrap': 'wrap',
            'text-max-width': node => `${node.data('size') - 12}px`,
            'font-family': 'Inter, sans-serif',
            'shadow-blur': 18,
            'shadow-color': 'data(glow)',
            'shadow-opacity': 0.7,
            'text-outline-color': '#000000',
            'text-outline-width': 1.5,
            'text-outline-opacity': 0.85,
            'opacity': 1.0,
            'transition-property': 'opacity, shadow-blur, border-width, border-color',
            'transition-duration': '0.2s'
          }
        },
        {
          selector: 'node[isStructural = 1]',
          style: {
            'shape': 'ellipse',
            'border-width': 3.5,
            'border-style': 'solid',
            'text-max-width': '78px'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2.5,
            'line-color': 'data(edgeColor)',
            'target-arrow-color': 'data(edgeColor)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 1.1,
            'curve-style': 'bezier',
            'opacity': 0.85,
            'label': 'data(edgeLabel)',
            'font-size': '8.5px',
            'font-weight': 500,
            'color': '#cbd5e1',
            'text-outline-color': '#000000',
            'text-outline-width': 2,
            'text-background-color': '#050507',
            'text-background-opacity': 0.85,
            'text-background-padding': '3px',
            'text-background-shape': 'round-rectangle',
            'text-rotation': 'autorotate',
            'transition-property': 'opacity, width, line-color',
            'transition-duration': '0.2s'
          }
        },
        {
          selector: 'edge[isBridge = 1]',
          style: {
            'line-style': 'dashed',
            'line-dash-pattern': [5, 3],
            'width': 2.2,
            'opacity': 0.95
          }
        },
        {
          selector: 'edge[edgeType = "comitado_junto"]',
          style: {
            'line-style': 'dashed',
            'line-dash-pattern': [6, 4],
            'width': 2.5,
            'opacity': 0.9,
            'target-arrow-shape': 'none'
          }
        },
        {
          selector: 'node[isCommit = 1], node[id ^= "commit:"]',
          style: {
            'shape': 'ellipse',
            'width': 44,
            'height': 44,
            'background-color': '#2e1065',
            'border-color': '#a855f7',
            'border-width': 3,
            'color': '#ffffff',
            'font-size': '10px',
            'font-weight': 700,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-max-width': '38px',
            'shadow-blur': 18,
            'shadow-color': 'rgba(168, 85, 247, 0.85)',
            'shadow-opacity': 0.85,
            'text-outline-color': '#000000',
            'text-outline-width': 1.5,
            'text-outline-opacity': 0.85
          }
        },
        {
          selector: 'edge[edgeType = "modifica"]',
          style: {
            'width': 2.2,
            'line-style': 'dashed',
            'line-dash-pattern': [5, 3],
            'line-color': '#c084fc',
            'target-arrow-color': '#c084fc',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 1.0,
            'curve-style': 'bezier',
            'opacity': 0.9,
            'label': 'data(edgeLabel)',
            'font-size': '8.5px',
            'font-weight': 600,
            'color': '#e9d5ff',
            'text-background-color': '#1e1b4b',
            'text-background-opacity': 0.9,
            'text-background-padding': '2px',
            'text-background-shape': 'round-rectangle',
            'text-rotation': 'autorotate'
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 5,
            'border-color': '#ffffff',
            'shadow-blur': 30,
            'shadow-color': '#ffffff',
            'shadow-opacity': 1,
            'opacity': 1.0
          }
        },
        {
          selector: 'node.dimmed',
          style: {
            'opacity': 0.25,
            'shadow-opacity': 0.15
          }
        },
        {
          selector: 'edge.dimmed',
          style: {
            'opacity': 0.12
          }
        },
        {
          selector: 'edge.highlighted-edge',
          style: {
            'width': 4,
            'opacity': 1.0,
            'line-color': '#ffffff',
            'target-arrow-color': '#ffffff'
          }
        }
      ],
      layout: filteredEdges.length > 0 ? {
        name: 'cose',
        animate: false,
        fit: true,
        padding: 50,
        randomize: false,
        componentSpacing: 100,
        nodeOverlap: 20,
        idealEdgeLength: 110,
        edgeElasticity: 100,
        nestingFactor: 5,
        gravity: 80,
        numIter: 1000
      } : {
        name: 'concentric',
        animate: false,
        fit: true,
        padding: 60,
        concentric: (node) => (node.data('isStructural') ? 2 : 1),
        levelWidth: () => 1,
        minNodeSpacing: 60,
        spacingFactor: 1.4
      }
    });

    const handleNodeAdvance = (targetNode) => {
      const raw = targetNode.data('rawNode');
      if (!raw) return;

      if (raw.type === 'structural_component' || raw.id?.startsWith('comp:')) {
        // Se for componente/diretório, descer na topologia
        if (enterScopeRef.current) {
          enterScopeRef.current(raw.id);
        }
      } else if (raw.type === 'commit' || raw.id?.startsWith('commit:')) {
        // Se for commit, descer no subgrafo exclusivo do commit por duplo-clique!
        if (enterScopeRef.current) {
          enterScopeRef.current(raw.id);
        }
      } else if (raw.type === 'file' || raw.id?.startsWith('file:')) {
        // Se for arquivo, mergulha no escopo atômico Micro (funções, métodos, rotas, tabelas)
        if (enterScopeRef.current) {
          enterScopeRef.current(raw.id);
        }
      }
    };

    let lastTapTime = 0;
    let lastTapNodeId = null;

    // Listener nativo Cytoscape de double-tap
    cy.on('dbltap', 'node', (evt) => {
      handleNodeAdvance(evt.target);
    });

    cy.on('tap', 'node', (evt) => {
      const now = Date.now();
      const node = evt.target;
      const raw = node.data('rawNode');
      const nodeId = node.id();

      // Duplo-clique por temporizador para garantir em qualquer mouse/navegador
      if (lastTapNodeId === nodeId && (now - lastTapTime < 500)) {
        lastTapTime = 0;
        lastTapNodeId = null;
        handleNodeAdvance(node);
        return;
      }

      lastTapTime = now;
      lastTapNodeId = nodeId;

      // Clique simples -> seleção de inspeção
      if (selectCallbackRef.current) {
        selectCallbackRef.current(raw);
      }
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        if (selectCallbackRef.current) {
          selectCallbackRef.current(null);
        }
      }
    });

    cyRef.current = cy;
    if (typeof window !== 'undefined') {
      window.__CYTOSCAPE_INSTANCE__ = cy;
    }

    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
      }
    };
    setShowCommits(false);
    setShowCoCommits(false);
  }, [graphData, filterStatus, filterLevel, searchQuery]);

  // Dynamic Heatmap halo sync
  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;
    cy.batch(() => {
      cy.nodes().forEach(node => {
        if (node.data('isCommit')) return;
        const raw = node.data('rawNode');
        const isHotspot = raw?.id?.includes('_hotspot_') || raw?.metadata?.risk_level === 'critical';
        const isHighRisk = raw?.metadata?.risk_level === 'high';
        const isStructural = raw?.type === 'structural_component';

        if (showHeatmap && (isHotspot || isHighRisk)) {
          node.style({
            'border-color': isHotspot ? '#fda4af' : '#fb923c',
            'border-width': isHotspot ? 3.5 : 3,
            'shadow-blur': 22,
            'shadow-color': isHotspot ? 'rgba(239, 68, 68, 0.9)' : 'rgba(251, 146, 60, 0.85)',
            'shadow-opacity': 0.85
          });
        } else if (!isStructural) {
          const statusStyle = STATUS_NODE_STYLES[raw?.status] || STATUS_NODE_STYLES.pending;
          node.style({
            'border-color': statusStyle.border,
            'border-width': 2.5,
            'shadow-blur': 18,
            'shadow-color': statusStyle.glow,
            'shadow-opacity': 0.7
          });
        }
      });
    });
  }, [showHeatmap]);

  // Non-destructive Orbital Git Commits Toggle
  const toggleCommitsLayer = async () => {
    if (!cyRef.current) return;
    const cy = cyRef.current;

    if (showCommits) {
      // Remove commit nodes and modifica edges cleanly
      cy.batch(() => {
        cy.remove('node[isCommit = 1], node[id ^= "commit:"]');
        cy.remove('edge[edgeType = "modifica"]');
      });
      setShowCommits(false);
      return;
    }

    const visibleFileNodes = cy.nodes().filter(n => {
      const type = n.data('type');
      const id = n.id();
      return type === 'file' || id.startsWith('file:');
    });

    if (visibleFileNodes.length === 0) {
      setLayerNotification('Nenhum arquivo individual visível no escopo atual. Dê duplo-clique em um componente para navegar em seus arquivos.');
      setTimeout(() => setLayerNotification(null), 4000);
      return;
    }

    const visiblePaths = visibleFileNodes.map(n => n.id());
    setLoadingCommits(true);
    try {
      const subgraph = await fetchGitSubgraph(databaseId, visiblePaths, 3, 15);
      if (!subgraph.commits || subgraph.commits.length === 0) {
        setLayerNotification('Nenhum commit histórico encontrado para os arquivos visíveis.');
        setTimeout(() => setLayerNotification(null), 3500);
        setShowCommits(false);
        return;
      }

      cy.batch(() => {
        cy.remove('node[isCommit = 1], node[id ^= "commit:"]');
        cy.remove('edge[edgeType = "modifica"]');

        const filePositions = {};
        visibleFileNodes.forEach(n => {
          filePositions[n.id()] = n.position();
        });

        const edgesByCommit = {};
        subgraph.edges.forEach(e => {
          if (!edgesByCommit[e.source]) edgesByCommit[e.source] = [];
          edgesByCommit[e.source].push(e);
        });

        subgraph.commits.forEach((c, idx) => {
          const cId = c.id || `commit:${c.commit_hash}`;
          const commitEdges = edgesByCommit[cId] || [];

          let posX = 0, posY = 0;
          let validTargets = 0;
          commitEdges.forEach(e => {
            if (filePositions[e.target]) {
              posX += filePositions[e.target].x;
              posY += filePositions[e.target].y;
              validTargets++;
            }
          });

          if (validTargets > 0) {
            posX /= validTargets;
            posY /= validTargets;
          } else {
            const center = cy.extent();
            posX = (center.x1 + center.x2) / 2;
            posY = (center.y1 + center.y2) / 2;
          }

          const angle = (idx * (2 * Math.PI / Math.max(subgraph.commits.length, 5))) - (Math.PI / 2);
          const orbitRadius = validTargets === 1 ? 95 : 65;
          const finalX = posX + orbitRadius * Math.cos(angle);
          const finalY = posY + orbitRadius * Math.sin(angle);

          cy.add({
            group: 'nodes',
            data: {
              id: cId,
              label: c.short_hash || c.label || c.commit_hash?.slice(0, 8),
              name: `Commit ${c.short_hash || c.commit_hash?.slice(0, 8)}`,
              type: 'commit',
              status: 'completed',
              isCommit: 1,
              size: 44,
              textColor: '#ffffff',
              bg: '#2e1065',
              border: '#a855f7',
              borderWidth: 3,
              glow: 'rgba(168, 85, 247, 0.85)',
              rawNode: {
                id: cId,
                name: c.message || `Commit ${c.short_hash || c.commit_hash?.slice(0, 8)}`,
                label: c.short_hash || c.label,
                type: 'commit',
                metadata: {
                  commit_hash: c.commit_hash,
                  short_hash: c.short_hash,
                  author_name: c.author_name,
                  author_email: c.author_email,
                  committed_at: c.committed_at,
                  message: c.message,
                  files_changed_count: c.files_changed_count
                }
              }
            },
            position: { x: finalX, y: finalY }
          });
        });

        subgraph.edges.forEach((edge, eIdx) => {
          if (cy.getElementById(edge.source).length > 0 && cy.getElementById(edge.target).length > 0) {
            cy.add({
              group: 'edges',
              data: {
                id: edge.id || `modifica_${edge.source}_${edge.target}_${eIdx}`,
                source: edge.source,
                target: edge.target,
                edgeLabel: edge.label || '',
                edgeType: 'modifica',
                edgeColor: '#c084fc',
                lines_added: edge.lines_added,
                lines_deleted: edge.lines_deleted
              }
            });
          }
        });
      });

      setShowCommits(true);
    } catch (err) {
      console.error('Erro ao carregar subgrafo Git:', err);
      setLayerNotification('Erro ao carregar commits históricos do Git.');
      setTimeout(() => setLayerNotification(null), 3500);
    } finally {
      setLoadingCommits(false);
    }
  };

  // Co-commits Toggle
  const toggleCoCommitsLayer = async () => {
    if (!cyRef.current) return;
    const cy = cyRef.current;

    if (showCoCommits) {
      cy.batch(() => {
        cy.remove('edge[edgeType = "comitado_junto"]');
      });
      setShowCoCommits(false);
      return;
    }

    const visibleFileNodes = cy.nodes().filter(n => {
      const type = n.data('type');
      const id = n.id();
      return type === 'file' || id.startsWith('file:');
    });

    if (visibleFileNodes.length < 2) {
      setLayerNotification('Necessário pelo menos 2 arquivos visíveis para calcular co-commits.');
      setTimeout(() => setLayerNotification(null), 3000);
      return;
    }

    const visiblePaths = visibleFileNodes.map(n => n.id());
    try {
      const subgraph = await fetchGitSubgraph(databaseId, visiblePaths, 3, 20);
      const coEdges = subgraph.co_commit_edges || [];
      if (coEdges.length === 0) {
        setLayerNotification('Nenhum acoplamento temporal (co-commits) detectado entre estes arquivos.');
        setTimeout(() => setLayerNotification(null), 3000);
        setShowCoCommits(false);
        return;
      }

      cy.batch(() => {
        coEdges.forEach((edge, idx) => {
          if (cy.getElementById(edge.source).length > 0 && cy.getElementById(edge.target).length > 0) {
            cy.add({
              group: 'edges',
              data: {
                id: edge.id || `cocommit_${edge.source}_${edge.target}_${idx}`,
                source: edge.source,
                target: edge.target,
                edgeLabel: edge.label || 'comitado junto',
                edgeType: 'comitado_junto',
                edgeColor: '#818cf8',
                co_commit_count: edge.co_commit_count
              }
            });
          }
        });
      });
      setShowCoCommits(true);
    } catch (err) {
      console.error('Erro ao buscar co-commits:', err);
    }
  };

  // Handle Zoom Reset Trigger
  useEffect(() => {
    if (cyRef.current) {
      cyRef.current.animate({
        fit: { eles: cyRef.current.elements(), padding: 40 }
      }, { duration: 300 });
    }
  }, [zoomResetTrigger]);

  // Handle container resize when left sidebar collapses/expands
  useEffect(() => {
    if (cyRef.current) {
      setTimeout(() => {
        if (cyRef.current) cyRef.current.resize();
      }, 350);
    }
  }, [graphData]);

  // Selection sync: Highlights clicked node & direct sub-graph, gently dims unrelated nodes (opacity: 0.25)
  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;

    cy.batch(() => {
      cy.nodes().unselect();
      cy.elements().removeClass('dimmed highlighted-edge');

      if (selectedNode) {
        const cyNode = cy.getElementById(selectedNode.id);
        if (cyNode.length > 0) {
          cyNode.select();
          const connectedEdges = cyNode.connectedEdges();
          const connectedNodes = connectedEdges.connectedNodes();
          const subGraph = cyNode.union(connectedNodes).union(connectedEdges);
          
          cy.elements().difference(subGraph).addClass('dimmed');
          connectedEdges.addClass('highlighted-edge');
        }
      }
    });
  }, [selectedNode]);

  return (
    <div className="w-full h-full relative bg-black overflow-hidden">
      {/* Starlink Space Grid Dots */}
      <div className="absolute inset-0 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:32px_32px] opacity-40 pointer-events-none" />

      {/* Top Floating Controls: Scope Breadcrumbs & Reset Selection */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-2rem)]">
        {/* Scope Navigation / Breadcrumbs Bar */}
        {currentScope && (
          <div className={`flex items-center gap-2 p-1.5 px-3 rounded-xl bg-dark-950/90 text-white font-mono text-xs shadow-2xl backdrop-blur-md transition-all ${
            currentScope.startsWith('commit:') ? 'border border-purple-500/50 shadow-purple-950/50' : 'border border-cyan-500/40 shadow-cyan-950/50'
          }`}>
            <button
              onClick={onGoBackScope}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px] transition-all cursor-pointer active:scale-95 ${
                currentScope.startsWith('commit:')
                  ? 'bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/40'
                  : 'bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-500/40'
              }`}
              title="Subir um nível na hierarquia"
            >
              ← Voltar
            </button>
            <div className="h-4 w-px bg-white/20 mx-1" />
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto max-w-[450px]">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                const isCommitCrumb = crumb.id?.startsWith('commit:') || crumb.label?.startsWith('🌿');
                const labelText = idx === 0 ? '🏠 Macro' : (isCommitCrumb ? (crumb.label.startsWith('🌿') ? crumb.label : `🌿 ${crumb.label}`) : `📁 ${crumb.label}`);
                return (
                  <React.Fragment key={crumb.id || idx}>
                    {idx > 0 && <span className="text-slate-500">/</span>}
                    <button
                      onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(crumb)}
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer truncate max-w-[130px] ${
                        isLast
                          ? (isCommitCrumb
                              ? 'text-purple-300 font-bold bg-purple-500/20 border border-purple-500/40'
                              : 'text-cyan-300 font-bold bg-cyan-500/20 border border-cyan-500/30')
                          : 'text-slate-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {labelText}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Action Button to Reset Selection & Restore Default View */}
        {selectedNode && (
          <button
            onClick={() => {
              if (onResetAllFilters) onResetAllFilters();
              onSelectNode(null);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dark-950/90 border border-white/25 text-white text-xs font-mono font-medium shadow-2xl hover:bg-white/15 hover:border-white/40 transition-all silver-border-glow backdrop-blur-md cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-300" />
            <span>Desmarcar Nó <span className="text-[10px] text-slate-400 font-mono">(ESC)</span></span>
          </button>
        )}
      </div>

      {/* Floating Layer Dimensions Controls (Top-Right) */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-xl bg-dark-950/90 border border-white/15 text-white font-mono text-xs shadow-2xl backdrop-blur-md">
        {/* Topologia Base */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 select-none cursor-default"
          title="Camada de Topologia Estrutural (Sempre ativa)"
        >
          <span>🏢 Topologia</span>
        </div>

        {/* Churn Heatmap Toggle */}
        <button
          onClick={() => setShowHeatmap(prev => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            showHeatmap
              ? 'bg-orange-500/30 text-orange-200 border-orange-500/50 shadow-sm shadow-orange-500/30'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
          }`}
          title="Ativar/Desativar anéis térmicos de Churn"
        >
          <Flame className="w-3.5 h-3.5" />
          <span>Calor Churn</span>
        </button>

        {/* Commits Orbitais Toggle */}
        <button
          onClick={toggleCommitsLayer}
          disabled={loadingCommits}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            showCommits
              ? 'bg-purple-600/40 text-purple-200 border-purple-500/60 shadow-sm shadow-purple-500/30'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
          }`}
          title="Exibir nós orbitais de commits históricos conectados aos arquivos visíveis"
        >
          <GitBranch className="w-3.5 h-3.5" />
          <span>Commits</span>
          {loadingCommits && <span className="animate-spin text-[10px]">⏳</span>}
        </button>

        {/* Co-commits Toggle */}
        <button
          onClick={toggleCoCommitsLayer}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            showCoCommits
              ? 'bg-indigo-600/40 text-indigo-200 border-indigo-500/60 shadow-sm shadow-indigo-500/30'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
          }`}
          title="Exibir arestas de arquivos frequentemente comitados juntos"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Co-commits</span>
        </button>
      </div>

      {/* Layer Notification Toast */}
      {layerNotification && (
        <div className="absolute top-16 right-4 z-30 max-w-sm p-3 rounded-xl bg-dark-950/95 border border-amber-500/40 text-amber-200 text-xs font-mono shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in">
          <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{layerNotification}</span>
        </div>
      )}

      {/* Cytoscape DOM Canvas */}
      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />
    </div>
  );
};
