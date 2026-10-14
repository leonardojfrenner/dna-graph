import React, { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { X } from 'lucide-react';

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
  zoomResetTrigger
}) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const selectCallbackRef = useRef(onSelectNode);
  const toggleExpandRef = useRef(onToggleExpandNode);
  const enterScopeRef = useRef(onEnterScope);
  const investigateImpactRef = useRef(onInvestigateImpact);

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
        const isHighRisk = node.metadata?.risk_level === 'high';

        let bg = statusStyle.bg;
        let border = isSearchMatch ? '#fbbf24' : statusStyle.border;
        let glow = isSearchMatch ? '#fbbf24' : statusStyle.glow;
        let borderWidth = isSearchMatch ? 4 : 2.5;

        if (isStructural) {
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
            textColor: statusStyle.text,
            size: isStructural ? Math.max(size, 82) : size,
            glow: glow,
            isStructural: isStructural ? 1 : 0
          }
        };
      }),

      ...filteredEdges.map((edge, idx) => {
        const isTemporal = edge.type === 'comitado_junto';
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
      } else if (raw.type === 'file' || raw.id?.startsWith('file:')) {
        // Se for arquivo, avançar investigando impacto (Blast Radius)
        if (investigateImpactRef.current) {
          investigateImpactRef.current(raw.id);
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
  }, [graphData, filterStatus, filterLevel, searchQuery]);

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
          <div className="flex items-center gap-2 p-1.5 px-3 rounded-xl bg-dark-950/90 border border-cyan-500/40 text-white font-mono text-xs shadow-2xl backdrop-blur-md">
            <button
              onClick={onGoBackScope}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-500/40 font-semibold text-[11px] transition-all cursor-pointer active:scale-95"
              title="Subir um nível na hierarquia"
            >
              ← Voltar
            </button>
            <div className="h-4 w-px bg-white/20 mx-1" />
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto max-w-[450px]">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.id || idx}>
                    {idx > 0 && <span className="text-slate-500">/</span>}
                    <button
                      onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(crumb)}
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer truncate max-w-[120px] ${
                        isLast
                          ? 'text-cyan-300 font-bold bg-cyan-500/20 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {idx === 0 ? '🏠 Macro' : `📁 ${crumb.label}`}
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

      {/* Cytoscape DOM Canvas */}
      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />
    </div>
  );
};
