import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { X, Flame, GitBranch, Zap, Info, ChevronDown, ChevronUp, Sparkles, Brain } from 'lucide-react';
import { fetchGitSubgraph } from '../services/api';
import { resolveColor } from '../utils/colorUtils';
import { TopologyLegend } from './TopologyLegend';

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
  0: 36, // Project
  1: 28, // Module
  2: 22, // Feature / Requirement
  3: 16  // Step / Task / Symbol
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
  databaseId = null,
  activeLens = 'structure',
  tensorHighlight = null,
  onClearActiveEntity = null,
  viewMode = '3d',
  onViewModeChange = null,
  riskFieldData = null,
  showCognitiveRisk = true,
  onToggleCognitiveRisk = null,
  cognitiveLens = 'all',
  onChangeCognitiveLens = null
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
  const [showPrisms, setShowPrisms] = useState(true);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [layerNotification, setLayerNotification] = useState(null);

  // 2D Territorial Prism Filter & Scaling Controls
  const [selectedRegionFilter, setSelectedRegionFilter] = useState('all');
  const [isTerritoriesCollapsed, setIsTerritoriesCollapsed] = useState(false);
  const [regionScales, setRegionScales] = useState({});
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [cornerBoxes, setCornerBoxes] = useState([]);
  const [dragFeedback, setDragFeedback] = useState(null);
  const activeDragRef = useRef(null);
  const cornerUpdateRafRef = useRef(null);
  const regionScalesRef = useRef({});
  const regionCentroidsRef = useRef({});

  // Dynamic available regions extracted directly from graphData
  const availableRegions = useMemo(() => {
    if (!graphData?.nodes) return [];
    const counts = {};
    const labels = {};
    const colors = {};

    (graphData.bounding_boxes || []).forEach((b) => {
      labels[b.id] = b.label;
      colors[b.id] = b.color;
    });

    graphData.nodes.forEach((n) => {
      const isCommit = n.type === 'commit' || n.id?.startsWith('commit:') || n.isCommit;
      if (isCommit) return;
      const reg = n.region || (n.id?.startsWith('comp:') ? 'backend' : 'general');
      counts[reg] = (counts[reg] || 0) + 1;
      if (!labels[reg] && n.region_label) labels[reg] = n.region_label;
      if (!colors[reg] && n.region_color) colors[reg] = n.region_color;
    });

    return Object.entries(counts).map(([id, count]) => ({
      id,
      label: labels[id] || (id.charAt(0).toUpperCase() + id.slice(1)),
      color: colors[id] || resolveColor(id),
      count
    }));
  }, [graphData]);

  const hasCustomScales = useMemo(() => {
    return Object.values(regionScales).some((scale) => Math.abs(scale - 1.0) > 0.01);
  }, [regionScales]);

  // Extract rendered bounding box corners for each territorial prism with full safety guards
  const updatePrismCorners = useCallback(() => {
    const cy = cyRef.current;
    if (!cy || !showPrisms) {
      setCornerBoxes([]);
      return;
    }

    try {
      if (typeof cy.destroyed === 'function' && cy.destroyed()) {
        setCornerBoxes([]);
        return;
      }

      const prismNodes = cy.nodes('[isRegionGroup = 1]');
      if (!prismNodes || prismNodes.length === 0) {
        setCornerBoxes([]);
        return;
      }

      const boxes = [];
      prismNodes.forEach((pNode) => {
        try {
          if (!pNode || typeof pNode.removed === 'function' && pNode.removed()) return;
          if (typeof pNode.inside === 'function' && !pNode.inside()) return;
          if (typeof pNode.visible === 'function' && !pNode.visible()) return;

          const rbb = pNode.renderedBoundingBox();
          if (!rbb || rbb.w <= 0 || rbb.h <= 0) return;

          const regId = pNode.id().replace('region_box_', '');
          const color = pNode.data('regionColor') || resolveColor(regId);
          const label = pNode.data('label') || regId.toUpperCase();
          const currentScale = regionScalesRef.current[regId] ?? 1.0;

          const cx = (rbb.x1 + rbb.x2) / 2;
          const cyScreen = (rbb.y1 + rbb.y2) / 2;

          // Inward offset de 8px para acompanhar organicamente o corner-radius de 20px do prisma
          const pad = 8;
          boxes.push({
            id: pNode.id(),
            regionId: regId,
            color,
            label,
            currentScale,
            center: { x: cx, y: cyScreen },
            corners: [
              { index: 0, x: rbb.x1 + pad, y: rbb.y1 + pad, cursor: 'nwse-resize', name: 'top-left' },
              { index: 1, x: rbb.x2 - pad, y: rbb.y1 + pad, cursor: 'nesw-resize', name: 'top-right' },
              { index: 2, x: rbb.x2 - pad, y: rbb.y2 - pad, cursor: 'nwse-resize', name: 'bottom-right' },
              { index: 3, x: rbb.x1 + pad, y: rbb.y2 - pad, cursor: 'nesw-resize', name: 'bottom-left' }
            ]
          });
        } catch (e) {
          // Nó em transição de render ou desmontagem, ignora com segurança
        }
      });

      setCornerBoxes(boxes);
    } catch (err) {
      // Instância Cytoscape em transição ou desmontagem
    }
  }, [showPrisms]);

  // Smooth continuous scaling handler for 2D Prisms (60fps in-place batch update)
  const handleContinuousScale = useCallback((regId, newScale) => {
    const clamped = Math.max(0.3, Math.min(3.0, parseFloat(newScale.toFixed(2))));
    regionScalesRef.current[regId] = clamped;
    setRegionScales((prev) => ({ ...prev, [regId]: clamped }));

    const cy = cyRef.current;
    if (!cy) return;

    const centroid = regionCentroidsRef.current[regId];
    if (!centroid) return;

    cy.batch(() => {
      cy.nodes().forEach((n) => {
        if (n.data('isRegionGroup') === 1 || n.isParent()) return;
        const nodeReg = n.data('regionId') || n.data('region') || (n.id().startsWith('comp:') ? 'backend' : null);
        if (nodeReg !== regId) return;

        const bx = n.data('baseX');
        const by = n.data('baseY');
        if (bx === undefined || by === undefined) return;

        n.position({
          x: centroid.x + (bx - centroid.x) * clamped,
          y: centroid.y + (by - centroid.y) * clamped
        });
      });
    });

    updatePrismCorners();
  }, [updatePrismCorners]);

  const handleResetScale = useCallback((regId) => {
    handleContinuousScale(regId, 1.0);
  }, [handleContinuousScale]);

  const handleResetAllScales = useCallback(() => {
    const cy = cyRef.current;
    regionScalesRef.current = {};
    setRegionScales({});

    if (cy) {
      cy.batch(() => {
        cy.nodes().forEach((n) => {
          if (n.data('isRegionGroup') === 1 || n.isParent()) return;
          const bx = n.data('baseX');
          const by = n.data('baseY');
          if (bx !== undefined && by !== undefined) {
            n.position({ x: bx, y: by });
          }
        });
      });
      updatePrismCorners();
    }
  }, [updatePrismCorners]);

  // Interactive Click & Drag from Prism Corner to Stretch / Shrink
  const handleCornerPointerDown = useCallback((e, box, corner) => {
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startScale = regionScalesRef.current[box.regionId] ?? 1.0;

    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mouseLocalX = startX - rect.left;
    const mouseLocalY = startY - rect.top;

    const initialDist = Math.hypot(mouseLocalX - box.center.x, mouseLocalY - box.center.y);
    if (initialDist < 10) return;

    activeDragRef.current = {
      regionId: box.regionId,
      label: box.label,
      startScale,
      center: box.center,
      initialDist
    };

    setDragFeedback({
      x: mouseLocalX,
      y: mouseLocalY,
      label: box.label,
      scale: startScale
    });

    const handlePointerMove = (moveEvt) => {
      if (!activeDragRef.current) return;
      const { regionId, label, startScale: initialScale, center, initialDist: baseDist } = activeDragRef.current;
      const cRect = container.getBoundingClientRect();
      const curX = moveEvt.clientX - cRect.left;
      const curY = moveEvt.clientY - cRect.top;

      const currentDist = Math.hypot(curX - center.x, curY - center.y);
      const ratio = currentDist / Math.max(baseDist, 10);
      const newScale = Math.max(0.3, Math.min(3.0, parseFloat((initialScale * ratio).toFixed(2))));

      handleContinuousScale(regionId, newScale);

      setDragFeedback({
        x: curX,
        y: curY,
        label: label,
        scale: newScale
      });
    };

    const handlePointerUp = () => {
      activeDragRef.current = null;
      setDragFeedback(null);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, [handleContinuousScale]);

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
        setSelectedRegionFilter('all');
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
    setCornerBoxes([]);
    if (cornerUpdateRafRef.current) {
      cancelAnimationFrame(cornerUpdateRafRef.current);
      cornerUpdateRafRef.current = null;
    }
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

    // Extract active regions to construct 2D Territorial Prisms (Compound Nodes)
    const regionsMap = new Map();
    if (showPrisms) {
      filteredNodes.forEach((node) => {
        const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
        if (isCommit) return;
        const reg = node.region || (node.id?.startsWith('comp:') ? 'backend' : null);
        if (reg && !regionsMap.has(reg)) {
          const box = graphData.bounding_boxes?.find((b) => b.id === reg);
          const color = box?.color || node.region_color || resolveColor(reg);
          const label = box?.label || node.region_label || (reg.charAt(0).toUpperCase() + reg.slice(1));
          regionsMap.set(reg, {
            id: `region_box_${reg}`,
            label: label,
            color: color
          });
        }
      });
    }

    const regionBoxElements = Array.from(regionsMap.values()).map((reg) => ({
      data: {
        id: reg.id,
        label: `📦 PRISMA • ${reg.label.toUpperCase()}`,
        isRegionGroup: 1,
        regionColor: reg.color,
        regionBg: reg.color,
        regionBorder: reg.color
      }
    }));

    const nodeElements = filteredNodes.map((node) => {
      const statusStyle = STATUS_NODE_STYLES[node.status] || STATUS_NODE_STYLES.pending;
      let size = NODE_LEVEL_SIZES[node.level] || 64;
      const isSearchMatch = searchQuery && node.name.toLowerCase().includes(searchQuery.toLowerCase());
      const isHotspot = node.id.includes('_hotspot_') || node.metadata?.risk_level === 'critical';
      const isStructural = node.type === 'structural_component';
      const isFile = node.type === 'file';
      const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
      const isAtomic = Boolean(node.is_atomic || node.scope_level === 'micro' || node.id?.startsWith('symbol:'));
      const isHighRisk = node.metadata?.risk_level === 'high';

      let bg = statusStyle.bg;
      let border = isSearchMatch ? '#fbbf24' : statusStyle.border;
      let glow = isSearchMatch ? '#fbbf24' : statusStyle.glow;
      let borderWidth = isSearchMatch ? 3 : 1.8;

      if (isCommit) {
        bg = '#2e1065';
        border = isSearchMatch ? '#fbbf24' : '#a855f7';
        glow = 'rgba(168, 85, 247, 0.85)';
        borderWidth = 2.2;
      } else if (isHotspot) {
        bg = '#dc2626';
        border = isSearchMatch ? '#fbbf24' : '#fda4af';
        glow = 'rgba(239, 68, 68, 0.9)';
        borderWidth = 2.5;
      } else if (isHighRisk) {
        border = isSearchMatch ? '#fbbf24' : '#fb923c';
        glow = 'rgba(251, 146, 60, 0.85)';
        borderWidth = 2.2;
      } else if (isAtomic) {
        // Multi-scale Atomic Symbol Coloring in 2D
        const st = (node.symbol_type || node.type || '').toLowerCase();
        if (['class', 'interface', 'trait'].includes(st)) {
          bg = '#064e3b';
          border = isSearchMatch ? '#fbbf24' : '#10b981';
          glow = 'rgba(16, 185, 129, 0.75)';
        } else if (['function', 'method'].includes(st)) {
          bg = '#0c4a6e';
          border = isSearchMatch ? '#fbbf24' : '#38bdf8';
          glow = 'rgba(56, 189, 248, 0.75)';
        } else if (['route', 'endpoint'].includes(st)) {
          bg = '#3b0764';
          border = isSearchMatch ? '#fbbf24' : '#c084fc';
          glow = 'rgba(192, 132, 252, 0.75)';
        } else if (['table', 'model', 'schema'].includes(st)) {
          bg = '#78350f';
          border = isSearchMatch ? '#fbbf24' : '#f59e0b';
          glow = 'rgba(245, 158, 11, 0.75)';
        } else if (['component', 'template'].includes(st)) {
          bg = '#831843';
          border = isSearchMatch ? '#fbbf24' : '#ec4899';
          glow = 'rgba(236, 72, 153, 0.75)';
        }
      } else if (isStructural) {
        bg = '#0f172a';
        border = isSearchMatch ? '#fbbf24' : '#38bdf8';
        glow = 'rgba(56, 189, 248, 0.5)';
        borderWidth = 3;
      }

      const isCognitiveNode = node.is_cognitive || node.type === 'architectural_concept' || node.type === 'business_rule';
      if (isCognitiveNode) {
        const isConcept = node.node_category === 'architectural_concept' || node.type === 'architectural_concept';
        bg = isConcept ? '#2e1065' : '#451a03';
        border = isSearchMatch ? '#fbbf24' : (isConcept ? '#c084fc' : '#f59e0b');
        glow = isConcept ? 'rgba(192, 132, 252, 0.8)' : 'rgba(245, 158, 11, 0.8)';
        borderWidth = 2.5;
        size = 26;
      }

      // Cognitive Risk Field & Gravitational Radiative Stains
      const lookupId = node.id || '';
      const rawId = lookupId.replace('comp:', '').replace('file:', '');
      const riskInfo = (showCognitiveRisk && riskFieldData?.nodes)
        ? (riskFieldData.nodes[lookupId] ||
           riskFieldData.nodes[`comp:${rawId}`] ||
           riskFieldData.nodes[`file:${rawId}`] ||
           riskFieldData.nodes[rawId] ||
           (node.file_path && (
             riskFieldData.nodes[node.file_path] ||
             riskFieldData.nodes[`file:${node.file_path}`]
           )))
        : null;

      if (riskInfo && riskInfo.total_risk >= 20) {
        border = isSearchMatch ? '#fbbf24' : (riskInfo.heat_color || '#ef4444');
        glow = `${riskInfo.heat_color || '#ef4444'}ee`;
        borderWidth = Math.max(borderWidth, 3.2 + (riskInfo.total_risk / 100) * 2.8);
      }

      const reg = node.region || (node.id?.startsWith('comp:') ? 'backend' : null);
      const parentId = (showPrisms && reg && regionsMap.has(reg) && !isCommit)
        ? `region_box_${reg}`
        : undefined;

      return {
        data: {
          id: node.id,
          parent: parentId,
          region: reg,
          regionId: reg,
          label: node.name || node.label,
          type: node.type,
          status: node.status,
          level: node.level,
          rawNode: node,
          bg: bg,
          border: border,
          borderWidth: borderWidth,
          textColor: isCommit ? '#ffffff' : statusStyle.text,
          size: isCommit ? 24 : (isStructural ? Math.max(size, 30) : isAtomic ? 16 : size),
          glow: glow,
          isStructural: isStructural ? 1 : 0,
          isCommit: isCommit ? 1 : 0,
          isCognitive: isCognitiveNode ? 1 : 0
        }
      };
    });

    const cyElements = [
      ...regionBoxElements,
      ...nodeElements,

      ...filteredEdges.map((edge, idx) => {
        const isTemporal = edge.type === 'comitado_junto';
        const isModifica = edge.type === 'modifica';
        const isBridge = edge.is_bridge || false;
        const isCognitive = edge.is_cognitive || false;
        const epistemicState = edge.epistemic_state || 'observed';

        let edgeColor = '#38bdf8';
        let edgeLabel = edge.label || '';

        if (isCognitive) {
          if (epistemicState === 'inferred') {
            edgeColor = '#f59e0b';
            edgeLabel = edge.label || `${edge.type} (hipótese IA)`;
          } else if (epistemicState === 'corroborated') {
            edgeColor = '#10b981';
            edgeLabel = edge.label || `${edge.type} (corroborada)`;
          } else if (epistemicState === 'contradicted') {
            edgeColor = '#ef4444';
            edgeLabel = edge.label || `${edge.type} (conflito)`;
          } else {
            edgeColor = '#c084fc';
            edgeLabel = edge.label || `${edge.type} (cognitiva)`;
          }
        } else if (isBridge) {
          edgeColor = '#a855f7';
          edgeLabel = `ponte (${edge.type})`;
        } else if (edge.type === 'depende_de') {
          edgeColor = '#f59e0b';
          edgeLabel = 'depende de';
        } else if (edge.type === 'bloqueia') {
          edgeColor = '#f43f5e';
          edgeLabel = 'bloqueia';
        } else if (isTemporal) {
          edgeColor = '#c084fc';
          edgeLabel = edge.label || 'comitado junto';
        } else if (isModifica) {
          edgeColor = '#c084fc';
          edgeLabel = edge.label || 'modifica';
        }

        return {
          data: {
            id: edge.id || `edge_${edge.source}_${edge.target}_${idx}`,
            source: edge.source,
            target: edge.target,
            edgeLabel: edgeLabel,
            edgeType: edge.type,
            edgeColor: edgeColor,
            isBridge: isBridge ? 1 : 0,
            isCognitive: isCognitive ? 1 : 0,
            epistemicState: epistemicState,
            rawEdge: edge
          }
        };
      })
    ];

    if (cyRef.current) {
      try {
        cyRef.current.destroy();
      } catch (e) {}
      cyRef.current = null;
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: cyElements,
      style: [
        {
          selector: 'node[!isRegionGroup]',
          style: {
            'background-color': 'data(bg)',
            'border-color': 'data(border)',
            'border-width': 'data(borderWidth)',
            'color': '#f8fafc',
            'label': 'data(label)',
            'shape': 'ellipse',
            'width': 'data(size)',
            'height': 'data(size)',
            'font-size': node => (node.data('level') === 0 ? '10px' : node.data('level') === 1 ? '9.5px' : '8.5px'),
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-halign': 'center',
            'text-margin-y': '4px',
            'text-wrap': 'ellipsis',
            'text-max-width': '100px',
            'font-family': 'Inter, sans-serif',
            'shadow-blur': 10,
            'shadow-color': 'data(glow)',
            'shadow-opacity': 0.7,
            'text-outline-color': '#000000',
            'text-outline-width': 2,
            'text-outline-opacity': 0.95,
            'opacity': 1.0,
            'z-index': 10,
            'transition-property': 'opacity, shadow-blur, border-width, border-color',
            'transition-duration': '0.2s'
          }
        },
        {
          selector: 'node[isRegionGroup = 1]',
          style: {
            'shape': 'round-rectangle',
            'corner-radius': '20px',
            'background-color': 'data(regionBg)',
            'background-opacity': 0.07,
            'border-color': 'data(regionBorder)',
            'border-width': 2.5,
            'border-style': 'dashed',
            'border-opacity': 0.75,
            'padding': '22px',
            'label': 'data(label)',
            'font-family': 'JetBrains Mono, Inter, sans-serif',
            'font-size': '12px',
            'font-weight': 700,
            'text-valign': 'top',
            'text-halign': 'center',
            'text-margin-y': -12,
            'color': 'data(regionColor)',
            'text-outline-color': '#030712',
            'text-outline-width': 3.5,
            'text-outline-opacity': 0.95,
            'shadow-blur': 22,
            'shadow-color': 'data(regionBorder)',
            'shadow-opacity': 0.35,
            'z-index': 1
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
            'width': 1.6,
            'line-color': 'data(edgeColor)',
            'target-arrow-color': 'data(edgeColor)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.85,
            'curve-style': 'bezier',
            'opacity': 0.85,
            'label': 'data(edgeLabel)',
            'font-size': '8px',
            'font-weight': 500,
            'color': '#cbd5e1',
            'text-outline-color': '#000000',
            'text-outline-width': 1.8,
            'text-background-color': '#050507',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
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
          selector: 'edge[isCognitive = 1]',
          style: {
            'line-style': 'dashed',
            'line-dash-pattern': [6, 4],
            'width': 2.0,
            'opacity': 0.95
          }
        },
        {
          selector: 'edge[isCognitive = 1][epistemicState = "corroborated"]',
          style: {
            'line-style': 'solid',
            'width': 2.8,
            'opacity': 1.0
          }
        },
        {
          selector: 'node[isCognitive = 1]',
          style: {
            'shape': 'diamond',
            'border-width': 2.5,
            'border-style': 'solid',
            'font-size': '9px'
          }
        },
        {
          selector: 'node[isCommit = 1], node[id ^= "commit:"]',
          style: {
            'shape': 'ellipse',
            'width': 24,
            'height': 24,
            'background-color': '#2e1065',
            'border-color': '#a855f7',
            'border-width': 2.2,
            'color': '#ffffff',
            'font-size': '8.5px',
            'font-weight': 700,
            'text-valign': 'bottom',
            'text-halign': 'center',
            'text-margin-y': '4px',
            'text-max-width': '80px',
            'shadow-blur': 10,
            'shadow-color': 'rgba(168, 85, 247, 0.85)',
            'shadow-opacity': 0.85,
            'text-outline-color': '#000000',
            'text-outline-width': 2,
            'text-outline-opacity': 0.95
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
            'border-width': 3.5,
            'border-color': '#ffffff',
            'shadow-blur': 18,
            'shadow-color': '#ffffff',
            'shadow-opacity': 1,
            'opacity': 1.0
          }
        },
        {
          selector: 'node.dimmed[!isRegionGroup]',
          style: {
            'opacity': 0.22,
            'shadow-opacity': 0.15
          }
        },
        {
          selector: 'node[isRegionGroup = 1].dimmed',
          style: {
            'border-opacity': 0.25,
            'background-opacity': 0.02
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
            'width': 2.8,
            'opacity': 1.0,
            'line-color': '#ffffff',
            'target-arrow-color': '#ffffff'
          }
        },
        {
          selector: 'node.tensor-spotlight-node',
          style: {
            'border-color': '#22d3ee',
            'border-width': 3,
            'shadow-blur': 16,
            'shadow-color': '#06b6d4',
            'shadow-opacity': 1.0,
            'opacity': 1.0,
            'z-index': 999
          }
        },
        {
          selector: 'edge.tensor-spotlight-edge',
          style: {
            'line-color': '#22d3ee',
            'target-arrow-color': '#22d3ee',
            'width': 2.8,
            'opacity': 1.0,
            'z-index': 998
          }
        },
        {
          selector: 'node.tensor-dimmed[!isRegionGroup]',
          style: {
            'opacity': 0.12,
            'shadow-opacity': 0.05
          }
        },
        {
          selector: 'edge.tensor-dimmed',
          style: {
            'opacity': 0.05
          }
        }
      ],
      layout: {
        name: 'cose',
        animate: false,
        fit: true,
        padding: 50,
        randomize: false,
        componentSpacing: 45,
        nodeOverlap: 20,
        idealEdgeLength: (edge) => (edge.data('isBridge') === 1 ? 140 : 45),
        edgeElasticity: (edge) => (edge.data('isBridge') === 1 ? 32 : 140),
        nestingFactor: 0.6,
        gravity: 80,
        gravityCompound: 2.0,
        gravityRangeCompound: 2.5,
        nodeRepulsion: (node) => (node.isParent() || node.data('isRegionGroup') === 1 ? 4000 : 500),
        numIter: 1000
      }
    });

    // 2D Territorial Prism Centroid and Base Position Initialization
    const initPrismPositions = () => {
      const cyNodes = cy.nodes();
      const centroids = {};
      const counts = {};

      cyNodes.forEach((n) => {
        if (n.data('isRegionGroup') === 1 || n.isParent()) return;
        const reg = n.data('regionId') || n.data('region') || (n.id().startsWith('comp:') ? 'backend' : 'general');
        const pos = n.position();
        if (!centroids[reg]) {
          centroids[reg] = { x: 0, y: 0 };
          counts[reg] = 0;
        }
        centroids[reg].x += pos.x;
        centroids[reg].y += pos.y;
        counts[reg]++;
      });

      Object.keys(centroids).forEach((reg) => {
        if (counts[reg] > 0) {
          centroids[reg].x /= counts[reg];
          centroids[reg].y /= counts[reg];
        }
      });
      regionCentroidsRef.current = centroids;

      cyNodes.forEach((n) => {
        if (n.data('isRegionGroup') === 1 || n.isParent()) return;
        const reg = n.data('regionId') || n.data('region') || (n.id().startsWith('comp:') ? 'backend' : 'general');
        const pos = n.position();
        n.data('baseX', pos.x);
        n.data('baseY', pos.y);
        n.data('regionId', reg);
      });

      // Re-apply custom scales if active
      const currentScales = regionScalesRef.current;
      cy.batch(() => {
        cyNodes.forEach((n) => {
          if (n.data('isRegionGroup') === 1 || n.isParent()) return;
          const reg = n.data('regionId');
          const scale = currentScales[reg];
          if (scale !== undefined && scale !== 1.0 && centroids[reg]) {
            const bx = n.data('baseX');
            const by = n.data('baseY');
            n.position({
              x: centroids[reg].x + (bx - centroids[reg].x) * scale,
              y: centroids[reg].y + (by - centroids[reg].y) * scale
            });
          }
        });
      });
    };

    const onCyRenderOrMove = () => {
      if (!cornerUpdateRafRef.current) {
        cornerUpdateRafRef.current = requestAnimationFrame(() => {
          cornerUpdateRafRef.current = null;
          updatePrismCorners();
        });
      }
    };

    cy.one('layoutstop', () => {
      initPrismPositions();
      updatePrismCorners();
    });
    initPrismPositions();

    cy.on('render pan zoom position', onCyRenderOrMove);

    // Highlight corner handles when hovering over a region prism
    cy.on('mouseover', 'node[isRegionGroup = 1]', (evt) => {
      const regId = evt.target.id().replace('region_box_', '');
      setHoveredRegion(regId);
    });
    cy.on('mouseout', 'node[isRegionGroup = 1]', () => {
      setHoveredRegion(null);
    });

    // Preserve manual node dragging relative to prism centroid
    cy.on('dragfree', 'node', (evt) => {
      const node = evt.target;
      if (node.isParent() || node.data('isRegionGroup') === 1) return;
      const regId = node.data('regionId') || node.data('region') || (node.id().startsWith('comp:') ? 'backend' : null);
      const centroid = regionCentroidsRef.current[regId];
      const curScale = regionScalesRef.current[regId] ?? 1.0;
      const curPos = node.position();

      if (centroid && curScale > 0) {
        const newBaseX = centroid.x + (curPos.x - centroid.x) / curScale;
        const newBaseY = centroid.y + (curPos.y - centroid.y) / curScale;
        node.data('baseX', newBaseX);
        node.data('baseY', newBaseY);
      } else {
        node.data('baseX', curPos.x);
        node.data('baseY', curPos.y);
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
      if (evt.target.isParent() || evt.target.data('isRegionGroup') === 1) return;
      handleNodeAdvance(evt.target);
    });

    cy.on('tap', 'node', (evt) => {
      const now = Date.now();
      const node = evt.target;
      if (node.isParent() || node.data('isRegionGroup') === 1) return;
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

    const resizeObserver = new ResizeObserver(() => {
      if (cyRef.current && typeof cyRef.current.destroyed === 'function' && !cyRef.current.destroyed()) {
        cyRef.current.resize();
        updatePrismCorners();
      }
    });
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      if (cornerUpdateRafRef.current) {
        cancelAnimationFrame(cornerUpdateRafRef.current);
      }
      if (cyRef.current) {
        cyRef.current.destroy();
      }
    };
  }, [graphData, filterStatus, filterLevel, searchQuery, showPrisms, updatePrismCorners]);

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

  // Dynamic Tensor Spotlight & Ghosting for Data Flow Lens
  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;
    const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);

    cy.batch(() => {
      cy.elements().removeClass('tensor-spotlight-node tensor-spotlight-edge tensor-dimmed');

      if (!isTensorActive) {
        return;
      }

      const participating = tensorHighlight.participatingNodeIds || new Set();
      const edgeIds = tensorHighlight.highlightedEdgeIds || new Set();

      cy.nodes().forEach((n) => {
        if (n.data('isRegionGroup') === 1 || n.isParent()) return;
        const nId = n.id();
        const raw = n.data('rawNode');
        const fPath = raw?.file_path || raw?.name || n.data('name');

        const isPart = participating.has(nId) ||
          (fPath && (participating.has(`file:${fPath}`) || participating.has(fPath)));

        if (isPart) {
          n.addClass('tensor-spotlight-node');
        } else {
          n.addClass('tensor-dimmed');
        }
      });

      cy.edges().forEach((e) => {
        const eId = e.id();
        const s = e.data('source');
        const t = e.data('target');

        const isPartEdge = edgeIds.has(eId) ||
          edgeIds.has(`${s}->${t}`) ||
          (participating.has(s) && participating.has(t));

        if (isPartEdge) {
          e.addClass('tensor-spotlight-edge');
        } else {
          e.addClass('tensor-dimmed');
        }
      });
    });
  }, [activeLens, tensorHighlight]);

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

  // Selection sync: Highlights clicked node & direct sub-graph or selected region filter, gently dims unrelated nodes (opacity: 0.22)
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
      } else if (selectedRegionFilter !== 'all') {
        cy.nodes().forEach((n) => {
          if (n.data('isCommit')) return;
          if (n.data('isRegionGroup') === 1) {
            const regId = n.id().replace('region_box_', '');
            if (regId !== selectedRegionFilter) n.addClass('dimmed');
            return;
          }
          const nodeReg = n.data('regionId') || n.data('region') || (n.id().startsWith('comp:') ? 'backend' : null);
          if (nodeReg !== selectedRegionFilter) {
            n.addClass('dimmed');
          }
        });
        cy.edges().forEach((e) => {
          const src = cy.getElementById(e.data('source'));
          const tgt = cy.getElementById(e.data('target'));
          if (src.hasClass('dimmed') || tgt.hasClass('dimmed')) {
            e.addClass('dimmed');
          }
        });
      }
    });
  }, [selectedNode, selectedRegionFilter]);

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
                const isCommitCrumb = crumb.id?.startsWith('commit:');
                const cleanLabel = crumb.label?.replace(/^[🏠📁🌿]\s*/, '') || (idx === 0 ? 'Macro' : crumb.label);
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
                      {cleanLabel}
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
        {/* Switch to 3D Tensor Perspective */}
        {onViewModeChange && (
          <button
            onClick={() => onViewModeChange('3d')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/50 shadow-sm shadow-purple-900/40 transition-all cursor-pointer"
            title="Alternar para a perspectiva espacial 3D (Three.js WebGL)"
          >
            <span>3D Tensor</span>
          </button>
        )}

        {/* Topologia Base */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 select-none cursor-default"
          title="Camada de Topologia Estrutural (Sempre ativa)"
        >
          <span>Topologia</span>
        </div>

        {/* 2D Prisms Segregation Toggle */}
        <button
          onClick={() => setShowPrisms(prev => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            showPrisms
              ? 'bg-blue-500/30 text-blue-200 border-blue-500/50 shadow-sm shadow-blue-500/30'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
          }`}
          title="Ativar/Desativar segregação dos nós em Prismas Regionais 2D"
        >
          <span>Prismas 2D</span>
        </button>

        {/* Manchas Cognitivas de Criticidade Toggle */}
        <button
          onClick={() => {
            if (onToggleCognitiveRisk) onToggleCognitiveRisk();
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            showCognitiveRisk
              ? 'bg-rose-500/30 text-rose-200 border-rose-500/50 shadow-sm shadow-rose-950/40'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
          }`}
          title="Ativar/Desativar campo de risco e manchas gravitacionais de calor cognitivo"
        >
          <Brain className="w-3.5 h-3.5 text-rose-400" />
          <span>Manchas Cognitivas</span>
        </button>

        {/* Lentes Cognitivas (Geral / Resiliência / Governança / Opacidade) */}
        {showCognitiveRisk && onChangeCognitiveLens && (
          <div className="flex items-center gap-1 pl-1 border-l border-white/10">
            {[
              { id: 'all', label: 'Geral', title: 'Equilíbrio Total (AST + Git + Mente + Gaps)' },
              { id: 'resilience', label: 'Resiliência', title: 'Falhas, Anti-patterns e Efeitos Colaterais' },
              { id: 'governance', label: 'Governança', title: 'Regras de Negócio e Acoplamento' },
              { id: 'opacity', label: 'Opacidade', title: 'Zonas Cegas e Lacunas de Conhecimento' }
            ].map((lens) => (
              <button
                key={lens.id}
                onClick={() => onChangeCognitiveLens(lens.id)}
                title={lens.title}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all cursor-pointer ${
                  cognitiveLens === lens.id
                    ? 'bg-rose-600/30 text-rose-200 border border-rose-500/40 font-semibold shadow-inner'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                }`}
              >
                {lens.label}
              </button>
            ))}
          </div>
        )}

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

      {/* Guia de Cores, Níveis & Símbolos no Prisma (2D Corner Legend) */}
      <TopologyLegend
        currentScope={currentScope}
        graphData={graphData}
        showHeatmap={showHeatmap}
        position="top-right"
      />

      {/* Active Tensor Spotlight HUD Banner */}
      {activeLens === 'data_flow' && tensorHighlight?.activeEntity && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-dark-950/95 border border-cyan-500/60 text-cyan-200 font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fade-in">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-300 animate-pulse" />
            <span>Spotlight Ativo: <strong className="text-white">{tensorHighlight.activeEntity}</strong></span>
            <span className="text-[10px] text-cyan-400 bg-cyan-500/20 px-2 py-0.5 rounded-full border border-cyan-500/30">
              {tensorHighlight.participatingNodeIds?.size || 0} nós iluminados
            </span>
          </div>
          {onClearActiveEntity && (
            <button
              onClick={onClearActiveEntity}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors cursor-pointer text-[10px] font-bold uppercase"
              title="Desativar modo spotlight e voltar à visão normal"
            >
              Desativar
            </button>
          )}
        </div>
      )}

      {/* Layer Notification Toast */}
      {layerNotification && (
        <div className="absolute top-16 right-4 z-30 max-w-sm p-3 rounded-xl bg-dark-950/95 border border-amber-500/40 text-amber-200 text-xs font-mono shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in">
          <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{layerNotification}</span>
        </div>
      )}

      {/* Territorial Legend & Region Filters with Continuous Prism Scaling (Bottom Left) */}
      {!isTerritoriesCollapsed ? (
        <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-dark-950/90 border border-white/15 backdrop-blur-md font-mono text-xs shadow-2xl max-w-[calc(100%-240px)] animate-fade-in">
          {/* Collapse Button */}
          <button
            onClick={() => setIsTerritoriesCollapsed(true)}
            title="Minimizar barra de territórios"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors mr-0.5 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setSelectedRegionFilter('all')}
            className={`px-2.5 py-1 rounded-lg transition-all text-[11px] font-semibold cursor-pointer ${
              selectedRegionFilter === 'all'
                ? 'bg-white/20 text-white border border-white/30 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Ver todos os territórios"
          >
            Todos ({graphData?.nodes?.length || 0})
          </button>

          {availableRegions.map((region) => {
            const isSelected = selectedRegionFilter === region.id;
            const currentScale = regionScales[region.id] ?? 1.0;
            return (
              <div
                key={region.id}
                onMouseEnter={() => setHoveredRegion(region.id)}
                onMouseLeave={() => setHoveredRegion(null)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-xl transition-all text-[11px] font-semibold border ${
                  isSelected
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white border-transparent hover:bg-white/5'
                }`}
                style={{
                  borderColor: isSelected ? region.color : undefined
                }}
              >
                <button
                  onClick={() => setSelectedRegionFilter(isSelected ? 'all' : region.id)}
                  className="flex items-center gap-1.5 cursor-pointer"
                  title={`Filtrar/Focar território ${region.label}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block shadow-sm"
                    style={{
                      backgroundColor: region.color,
                      boxShadow: `0 0 8px ${region.color}80`
                    }}
                  />
                  <span>{region.label}</span>
                  <span className="text-[10px] opacity-75 font-normal">({region.count})</span>
                </button>

                {/* Smooth Continuous Prism Scaling Scrubber & Indicator */}
                {showPrisms && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 bg-black/60 rounded-xl px-2 py-0.5 border border-white/10 ml-1 shadow-inner"
                  >
                    <input
                      type="range"
                      min="0.3"
                      max="2.5"
                      step="0.02"
                      value={currentScale}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        handleContinuousScale(region.id, val);
                      }}
                      className="w-14 h-1 bg-white/20 accent-cyan-400 rounded-lg cursor-pointer transition-all hover:accent-cyan-300"
                      title="Deslize continuamente para esticar ou diminuir o prisma"
                    />
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetScale(region.id);
                      }}
                      title="Clique para resetar para 1.00x"
                      className={`text-[9px] font-mono px-1 py-0.5 rounded cursor-pointer hover:bg-white/15 transition-colors ${
                        currentScale !== 1.0 ? 'text-amber-300 font-bold bg-amber-500/15 border border-amber-500/30' : 'text-slate-400'
                      }`}
                    >
                      {currentScale.toFixed(2)}x
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {hasCustomScales && (
            <button
              onClick={handleResetAllScales}
              title="Resetar escala de todas as caixas territoriais para 1.0x"
              className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition-all text-[10px] font-semibold cursor-pointer"
            >
              ↺ Resetar Escalas
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={() => setIsTerritoriesCollapsed(false)}
          title="Expandir barra de territórios e controle de prismas"
          className="absolute bottom-4 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-dark-950/90 border border-white/15 text-slate-300 hover:text-white backdrop-blur-md font-mono text-xs shadow-2xl hover:bg-dark-900 transition-all cursor-pointer group animate-fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
          <span className="text-[11px] font-semibold">Territórios & Prismas</span>
          <span className="text-[10px] text-slate-400 font-mono">({availableRegions.length})</span>
          {hasCustomScales && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Escalas customizadas ativas" />
          )}
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors ml-0.5" />
        </button>
      )}

      {/* 2D Territorial Prism Corner Handles (Ultra-Suaves, Minimalistas & Discretas) */}
      {showPrisms && cornerBoxes.map((box) => {
        const isHovered = hoveredRegion === box.regionId || activeDragRef.current?.regionId === box.regionId;
        return (
          <React.Fragment key={box.id}>
            {box.corners.map((corner) => (
              <div
                key={`${box.id}_corner_${corner.index}`}
                onPointerDown={(e) => handleCornerPointerDown(e, box, corner)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleResetScale(box.regionId);
                }}
                onMouseEnter={() => setHoveredRegion(box.regionId)}
                onMouseLeave={() => setHoveredRegion(null)}
                style={{
                  left: `${corner.x}px`,
                  top: `${corner.y}px`,
                  transform: 'translate(-50%, -50%)',
                  cursor: corner.cursor
                }}
                className="absolute z-20 w-6 h-6 flex items-center justify-center select-none group pointer-events-auto cursor-pointer"
                title={`Arraste o canto para esticar/diminuir o prisma • Duplo-clique para resetar`}
              >
                {/* Micro-Pastilha Suave de 6px (Discreta, Minimalista e Fluida) */}
                <div
                  style={{
                    backgroundColor: isHovered ? box.color : `${box.color}40`,
                    borderColor: isHovered ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)',
                    boxShadow: isHovered ? `0 0 8px ${box.color}` : 'none'
                  }}
                  className={`w-1.5 h-1.5 rounded-full border transition-all duration-200 ease-out ${
                    isHovered
                      ? 'opacity-100 scale-125'
                      : 'opacity-20 group-hover:opacity-100 group-hover:scale-135'
                  } active:scale-150 active:opacity-100`}
                />
              </div>
            ))}
          </React.Fragment>
        );
      })}

      {/* Real-time Floating Stretch/Shrink Feedback HUD */}
      {dragFeedback && (
        <div
          style={{
            left: `${dragFeedback.x + 18}px`,
            top: `${dragFeedback.y - 28}px`,
            transform: 'translate(0, -50%)',
            pointerEvents: 'none'
          }}
          className="absolute z-30 px-2.5 py-1 rounded-xl bg-dark-950/95 border border-cyan-400/60 text-white font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
          <span className="font-semibold text-cyan-200">{dragFeedback.label}</span>
          <span className="font-bold text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30 text-[10px]">
            {dragFeedback.scale.toFixed(2)}x
          </span>
        </div>
      )}

      {/* Cytoscape DOM Canvas */}
      <div ref={containerRef} className="w-full h-full relative z-10 cursor-grab active:cursor-grabbing" />
    </div>
  );
};
