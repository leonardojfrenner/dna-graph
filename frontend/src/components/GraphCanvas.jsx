import React, { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { X, Flame, ShieldAlert, Zap } from 'lucide-react';

if (!cytoscape.prototype._dagreRegistered) {
  cytoscape.use(dagre);
  cytoscape.prototype._dagreRegistered = true;
}

const RISK_COLOR_MAP = {
  Critical: { bg: '#881337', border: '#f43f5e', text: '#ffffff', glow: 'rgba(244, 63, 94, 0.9)', badge: '🔥' },
  High: { bg: '#7c2d12', border: '#fb923c', text: '#ffffff', glow: 'rgba(251, 146, 60, 0.8)', badge: '⚠️' },
  Medium: { bg: '#1e3a8a', border: '#60a5fa', text: '#ffffff', glow: 'rgba(96, 165, 250, 0.75)', badge: '⚡' },
  Low: { bg: '#064e3b', border: '#34d399', text: '#ffffff', glow: 'rgba(52, 211, 153, 0.75)', badge: '✓' }
};

const NODE_LEVEL_SIZES = {
  0: 115, // Project Root
  1: 90,  // High-Level Module / Domain
  2: 70,  // Architectural Layer / Primary Entity
  3: 54,  // Component File
  4: 38   // AST Symbol / Function
};

export const GraphCanvas = ({
  graphData,
  selectedNode,
  onSelectNode,
  onResetAllFilters,
  searchQuery,
  filterStatus,
  filterLevel,
  activeVisualLayer = 1,
  zoomResetTrigger
}) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const selectCallbackRef = useRef(onSelectNode);

  useEffect(() => {
    selectCallbackRef.current = onSelectNode;
  }, [onSelectNode]);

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

  useEffect(() => {
    if (!containerRef.current || !graphData || !graphData.nodes) return;

    const filteredNodes = graphData.nodes.filter((node) => {
      if (filterStatus !== 'all' && node.status !== filterStatus) return false;

      // Progressive Visual Layer filtering
      if (activeVisualLayer === 1) {
        // Camada 1: Visão Geral (Macro) -> Root (0) e Módulos de Alto Nível (1)
        if (node.level > 1) return false;
      } else if (activeVisualLayer === 2) {
        // Camada 2: Arquitetura & Entidades -> Root (0), Módulos (1) e Camadas/Entidades (2)
        if (node.level > 2) return false;
      } else if (activeVisualLayer === 3) {
        // Camada 3: Componentes -> Root (0), Módulos (1), Camadas (2) e Arquivos Componentes (3)
        if (node.level > 3) return false;
      }
      // Camada 4: Grafo Detalhado (AST) -> Todos os níveis (0, 1, 2, 3, 4)

      if (filterLevel === 'macro' && node.level > 1) return false;
      if (filterLevel === 'micro' && node.level <= 1) return false;
      return true;
    });

    const nodeIds = new Set(filteredNodes.map((n) => n.id));

    const filteredEdges = graphData.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
    );

    const cyElements = [
      ...filteredNodes.map((node) => {
        const meta = node.metadata || {};
        const riskLvl = meta.risk_level || 'Low';
        const complexity = meta.complexity || 20;

        const riskStyle = RISK_COLOR_MAP[riskLvl] || RISK_COLOR_MAP.Low;
        const size = NODE_LEVEL_SIZES[node.level] || 64;
        const isSearchMatch = searchQuery && node.name.toLowerCase().includes(searchQuery.toLowerCase());

        let bg = riskStyle.bg;
        let border = isSearchMatch ? '#fbbf24' : riskStyle.border;
        let glow = isSearchMatch ? '#fbbf24' : riskStyle.glow;

        if (node.level === 0) {
          bg = '#0f172a';
          border = isSearchMatch ? '#fbbf24' : '#38bdf8';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(56, 189, 248, 0.9)';
        } else if (node.level === 1) {
          bg = '#1e1b4b';
          border = isSearchMatch ? '#fbbf24' : '#c084fc';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(192, 132, 252, 0.85)';
        } else if (node.level === 2) {
          bg = '#064e3b';
          border = isSearchMatch ? '#fbbf24' : '#2dd4bf';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(45, 212, 191, 0.8)';
        } else if (node.level === 3) {
          bg = '#1e3a8a';
          border = isSearchMatch ? '#fbbf24' : '#60a5fa';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(96, 165, 250, 0.75)';
        }

        let displayName = node.name;
        if (node.level >= 4 && complexity > 30) {
          displayName = `${riskStyle.badge} ${node.name} [${complexity}]`;
        }

        return {
          data: {
            id: node.id,
            label: displayName,
            type: node.type,
            status: node.status,
            level: node.level,
            complexity: complexity,
            risk_level: riskLvl,
            rawNode: node,
            bg: bg,
            border: border,
            borderWidth: isSearchMatch ? 4 : (node.level <= 1 ? 3.5 : 2.5),
            textColor: '#ffffff',
            size: size,
            glow: glow
          }
        };
      }),

      ...filteredEdges.map((edge, idx) => {
        let edgeColor = '#38bdf8';
        let lineStyle = 'solid';

        const layer = edge.source_layer || 'ast';
        if (layer === 'git') {
          edgeColor = '#fb923c';
          lineStyle = 'dashed';
        } else if (layer === 'markdown') {
          edgeColor = '#a855f7';
          lineStyle = 'dashed';
        } else if (layer === 'inferred') {
          edgeColor = '#94a3b8';
          lineStyle = 'dotted';
        } else {
          if (edge.type === 'depende_de' || edge.type === 'calls') {
            edgeColor = '#f59e0b';
          } else if (edge.type === 'bloqueia') {
            edgeColor = '#f43f5e';
          } else if (edge.type === 'contains' || edge.type === 'possui') {
            edgeColor = '#64748b';
          }
        }

        return {
          data: {
            id: `edge_${edge.source}_${edge.target}_${idx}`,
            source: edge.source,
            target: edge.target,
            edgeLabel: edge.label || (edge.type === 'depende_de' ? 'chama' : edge.type === 'contains' ? 'declara' : ''),
            edgeType: edge.type,
            edgeColor: edgeColor,
            lineStyle: lineStyle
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
            'font-weight': 600,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-wrap': 'wrap',
            'text-max-width': node => `${node.data('size') - 10}px`,
            'font-family': 'JetBrains Mono, Inter, sans-serif',
            'shadow-blur': node => (node.data('risk_level') === 'Critical' ? 26 : 14),
            'shadow-color': 'data(glow)',
            'shadow-opacity': 0.85,
            'text-outline-color': '#000000',
            'text-outline-width': 1.8,
            'opacity': 1.0,
            'transition-property': 'opacity, shadow-blur, border-width, border-color',
            'transition-duration': '0.25s'
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2.5,
            'line-color': 'data(edgeColor)',
            'line-style': 'data(lineStyle)',
            'target-arrow-color': 'data(edgeColor)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 1.1,
            'curve-style': 'bezier',
            'opacity': 0.8,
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
            'text-rotation': 'autorotate'
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 6,
            'border-color': '#38bdf8',
            'shadow-blur': 45,
            'shadow-color': '#38bdf8',
            'shadow-opacity': 1,
            'opacity': 1.0
          }
        },
        {
          selector: 'node.dimmed',
          style: {
            'opacity': 0.1,
            'shadow-opacity': 0.05
          }
        },
        {
          selector: 'edge.dimmed',
          style: {
            'opacity': 0.05
          }
        },
        {
          selector: 'edge.highlighted-edge',
          style: {
            'width': 4.5,
            'opacity': 1.0,
            'line-color': '#38bdf8',
            'target-arrow-color': '#38bdf8'
          }
        }
      ],
      layout: {
        name: 'cose',
        animate: false,
        fit: true,
        padding: 50,
        randomize: false,
        componentSpacing: 110,
        nodeOverlap: 25,
        idealEdgeLength: 120,
        edgeElasticity: 100,
        nestingFactor: 5,
        gravity: 80,
        numIter: 1000
      }
    });

    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      const raw = node.data('rawNode');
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

    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
      }
    };
  }, [graphData, filterStatus, filterLevel, activeVisualLayer, searchQuery]);

  useEffect(() => {
    if (cyRef.current) {
      cyRef.current.animate({
        fit: { eles: cyRef.current.elements(), padding: 40 }
      }, { duration: 300 });
    }
  }, [zoomResetTrigger]);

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

          // Centralizar e aplicar zoom suave no componente focado
          cy.animate({
            fit: { eles: subGraph, padding: 80 }
          }, { duration: 400 });
        }
      }
    });
  }, [selectedNode]);

  return (
    <div className="w-full h-full relative bg-dark-950 overflow-hidden font-sans">
      {/* Background space grid */}
      <div className="absolute inset-0 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:32px_32px] opacity-40 pointer-events-none" />

      {/* Focus Mode active indicator banner */}
      {selectedNode && (
        <div className="absolute top-4 left-4 z-20 flex items-center gap-3">
          <button
            onClick={() => {
              if (onResetAllFilters) onResetAllFilters();
              onSelectNode(null);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-950/90 border border-blue-500/40 text-blue-200 text-xs font-mono font-medium shadow-2xl hover:bg-blue-900/80 transition-all backdrop-blur-md cursor-pointer"
          >
            <X className="w-4 h-4 text-blue-400" />
            <span>MODO FOCO ATIVO: <strong className="text-white uppercase font-bold">{selectedNode.name}</strong></span>
            <span className="text-[10px] text-blue-300 font-mono ml-2">(Sair ESC)</span>
          </button>
        </div>
      )}

      {/* Legend Badge Overlay */}
      <div className="absolute bottom-4 left-4 z-20 hidden md:flex items-center gap-3 p-2.5 rounded-xl bg-dark-900/90 border border-white/10 text-[10px] font-mono text-slate-300 backdrop-blur-md shadow-xl">
        <span className="text-slate-400 font-semibold uppercase tracking-wider">Complexidade:</span>
        <div className="flex items-center gap-1.5 text-rose-400">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span>🔥 Crítica (75-99)</span>
        </div>
        <div className="flex items-center gap-1.5 text-amber-400">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span>⚠️ Alta (50-74)</span>
        </div>
        <div className="flex items-center gap-1.5 text-blue-400">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>⚡ Média (30-49)</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>✓ Baixa (10-29)</span>
        </div>
      </div>

      {/* Cytoscape Canvas DOM */}
      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />
    </div>
  );
};

