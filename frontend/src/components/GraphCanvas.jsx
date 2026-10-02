import React, { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { X } from 'lucide-react';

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
        // Camada 1: Visão Geral (Macro) -> Raiz do Projeto (Level 0) e Módulos Conceitual do LLM (Level 1)
        if (node.level > 1) return false;
      } else if (activeVisualLayer === 2) {
        // Camada 2: Arquitetura & Entidades -> Módulos (1) e Camadas/Entidades (2)
        if (node.level > 2) return false;
      } else if (activeVisualLayer === 3) {
        // Camada 3: Componentes -> Módulos (1), Camadas (2) e Arquivos Componentes (3)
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
        let shape = 'ellipse';

        if (node.type === 'Project' || node.level === 0) {
          bg = '#0369a1';
          border = isSearchMatch ? '#fbbf24' : '#38bdf8';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(56, 189, 248, 0.95)';
          shape = 'ellipse';
        } else if (node.type === 'Module' || meta.kind === 'cognitive_module') {
          bg = '#4338ca';
          border = isSearchMatch ? '#fbbf24' : '#818cf8';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(129, 140, 248, 0.9)';
          shape = 'ellipse';
        } else if (node.type === 'Entity' || meta.kind === 'ast_entity') {
          bg = '#be185d';
          border = isSearchMatch ? '#fbbf24' : '#f472b6';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(244, 114, 182, 0.9)';
          shape = 'ellipse';
        } else if (node.type === 'Requirement' || meta.kind === 'cognitive_rule') {
          bg = '#047857';
          border = isSearchMatch ? '#fbbf24' : '#34d399';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(52, 211, 153, 0.9)';
          shape = 'ellipse';
        } else if (node.type === 'Input' || meta.kind === 'ecosystem_input') {
          bg = '#0e7490';
          border = isSearchMatch ? '#fbbf24' : '#22d3ee';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(34, 211, 238, 0.85)';
          shape = 'ellipse';
        } else if (node.type === 'Processing' || meta.kind === 'ecosystem_processing') {
          bg = '#b45309';
          border = isSearchMatch ? '#fbbf24' : '#fbbf24';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(251, 191, 36, 0.85)';
          shape = 'ellipse';
        } else if (node.type === 'Output' || meta.kind === 'ecosystem_output') {
          bg = '#c2410c';
          border = isSearchMatch ? '#fbbf24' : '#fb923c';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(251, 146, 60, 0.85)';
          shape = 'ellipse';
        } else if (node.level === 1) {
          bg = '#1e1b4b';
          border = isSearchMatch ? '#fbbf24' : '#818cf8';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(129, 140, 248, 0.75)';
          shape = 'ellipse';
        } else if (node.level === 2) {
          bg = '#064e3b';
          border = isSearchMatch ? '#fbbf24' : '#2dd4bf';
          glow = isSearchMatch ? '#fbbf24' : 'rgba(45, 212, 191, 0.8)';
          shape = 'ellipse';
        }

        let displayName = node.name;
        if ((node.type === 'Project' || node.level === 0) && !node.name.includes('🌐')) {
          displayName = `🌐 ${node.name}`;
        } else if (node.type === 'Module' && !node.name.includes('📦')) {
          displayName = `📦 ${node.name}`;
        } else if (node.type === 'Entity' && !node.name.includes('✦')) {
          displayName = `✦ ${node.name}`;
        } else if (node.type === 'Requirement' && !node.name.includes('📜')) {
          displayName = `📜 ${node.name}`;
        } else if ((node.type === 'Input' || meta.kind === 'ecosystem_input') && !node.name.includes('📥')) {
          displayName = `📥 ${node.name}`;
        } else if ((node.type === 'Processing' || meta.kind === 'ecosystem_processing') && !node.name.includes('⚡')) {
          displayName = `⚡ ${node.name}`;
        } else if ((node.type === 'Output' || meta.kind === 'ecosystem_output') && !node.name.includes('📤')) {
          displayName = `📤 ${node.name}`;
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
            borderWidth: isSearchMatch ? 5 : (node.level <= 1 ? 4 : 2.5),
            textColor: '#ffffff',
            size: node.level === 0 ? 105 : node.level === 1 ? 78 : size,
            shape: shape,
            glow: glow
          }
        };
      }),

      ...filteredEdges.map((edge, idx) => {
        let edgeColor = '#38bdf8';
        let lineStyle = 'solid';

        if (edge.type === 'HAS_MODULE') {
          edgeColor = '#818cf8';
        } else if (edge.type === 'CONTAINS_ENTITY') {
          edgeColor = '#f472b6';
        } else if (edge.type === 'GOVERNED_BY') {
          edgeColor = '#34d399';
        } else if (edge.label === 'fontes de entrada' || edge.type === 'fontes_de_entrada') {
          edgeColor = '#34d399';
          lineStyle = 'dashed';
        } else if (edge.label === 'processamento central' || edge.type === 'processamento_central') {
          edgeColor = '#c084fc';
          lineStyle = 'solid';
        } else if (edge.label === 'entregáveis' || edge.type === 'entregaveis') {
          edgeColor = '#fb923c';
          lineStyle = 'dashed';
        } else {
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
          }
        }

        return {
          data: {
            id: `edge_${edge.source}_${edge.target}_${idx}`,
            source: edge.source,
            target: edge.target,
            edgeLabel: edge.label || edge.type || 'relates_to',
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
            'shape': 'data(shape)',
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

      {/* Neo4j Node Types Legend Overlay */}
      <div className="absolute bottom-4 left-4 z-20 hidden md:flex items-center gap-3 p-2.5 rounded-xl bg-dark-900/90 border border-white/15 text-[10px] font-mono text-slate-300 backdrop-blur-md shadow-2xl">
        <span className="text-slate-400 font-bold uppercase tracking-wider">Neo4j Nodes:</span>
        <div className="flex items-center gap-1.5 text-sky-300 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
          <span>:Project</span>
        </div>
        <div className="flex items-center gap-1.5 text-indigo-300 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
          <span>:Module</span>
        </div>
        <div className="flex items-center gap-1.5 text-pink-300 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
          <span>:Entity</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>:Rule</span>
        </div>
        <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>:Tech</span>
        </div>
      </div>

      {/* Cytoscape Canvas DOM */}
      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />
    </div>
  );
};

