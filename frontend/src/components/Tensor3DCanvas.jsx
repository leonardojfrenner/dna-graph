import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import ForceGraph3D from '3d-force-graph';
import * as THREE from 'three';
import {
  Compass,
  RotateCw,
  Sparkles,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
  Folder,
  FileCode,
  GitCommit,
  GitBranch,
  Flame,
  Zap,
  Info,
  Database,
  Server,
  Monitor,
  Move,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { fetchGitSubgraph } from '../services/api';
import { TopologyLegend } from './TopologyLegend';

/**
 * Deterministically generates a vibrant, aesthetically pleasing HSL color from any string.
 */
export const stringToColor = (str) => {
  if (!str) return '#10b981';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 78%, 62%)`;
};

const KNOWN_REGION_PALETTE = {
  frontend: '#38bdf8', // Cyan
  backend: '#10b981',  // Emerald
  database: '#f59e0b', // Amber
  infra: '#94a3b8',    // Slate
  qa: '#ec4899',       // Pink
  tests: '#ec4899',
  cross_region: '#a855f7' // Violet
};

export const resolveColor = (key, customColor = null) => {
  if (customColor) return customColor;
  if (!key) return '#10b981';
  const lower = String(key).toLowerCase();
  return KNOWN_REGION_PALETTE[lower] || stringToColor(key);
};

export const Tensor3DCanvas = ({
  graphData,
  selectedNode,
  onSelectNode,
  onToggleExpandNode,
  onEnterScope,
  onInvestigateImpact,
  currentScope,
  breadcrumbs = [],
  onNavigateBreadcrumb,
  onGoBackScope,
  onResetAllFilters,
  searchQuery = '',
  filterStatus = 'all',
  filterLevel = 'all',
  zoomResetTrigger = 0,
  databaseId,
  activeLens = 'structure',
  tensorHighlight = null,
  onClearActiveEntity = null,
  viewMode = '3d',
  onViewModeChange = null
}) => {
  const containerRef = useRef(null);
  const graphInstanceRef = useRef(null);
  const boxesGroupRef = useRef(null);
  const cornerHandlesRef = useRef([]);
  const headerSpritesRef = useRef([]);
  const levelSpritesRef = useRef([]);
  const hoveredHandleRef = useRef(null);
  const isDraggingHandleRef = useRef(false);
  const dragHandleStateRef = useRef(null);
  const isDraggingNodeRef = useRef(false);
  const selectCallbackRef = useRef(onSelectNode);
  const enterScopeRef = useRef(onEnterScope);
  const investigateImpactRef = useRef(onInvestigateImpact);
  const flowTubesGroupRef = useRef(null);
  const containerNodesRef = useRef([]);

  // Layer Visibility Controls
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showCommits, setShowCommits] = useState(false);
  const [showCoCommits, setShowCoCommits] = useState(false);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [layerNotification, setLayerNotification] = useState(null);
  const [cornerHint, setCornerHint] = useState(null);
  const [commitsData, setCommitsData] = useState({ commits: [], edges: [], co_commit_edges: [] });

  // 3D Controls & Physics
  const [autoRotate, setAutoRotate] = useState(true);
  const [showParticles, setShowParticles] = useState(true);
  const [focusedRegion, setFocusedRegion] = useState(null);
  const [isTerritoriesCollapsed, setIsTerritoriesCollapsed] = useState(false);
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [regionScales, setRegionScales] = useState({});

  // Performance & Decoupling Refs (Prevents disruptive canvas recreation on selection or toggles)
  const regionScalesRef = useRef(regionScales);
  const showHeatmapRef = useRef(showHeatmap);
  const showParticlesRef = useRef(showParticles);
  const activeLensRef = useRef(activeLens);
  const tensorHighlightRef = useRef(tensorHighlight);
  const currentScopeRef = useRef(currentScope);
  const selectedNodeRef = useRef(selectedNode);

  // 3D Selection Mesh Cursor & Click Timing Refs
  const selectionGroupRef = useRef(null);
  const selectionSpriteRef = useRef(null);
  const lastClickTimeRef = useRef(0);
  const lastClickedNodeIdRef = useRef(null);
  const singleClickTimerRef = useRef(null);

  useEffect(() => {
    regionScalesRef.current = regionScales;
  }, [regionScales]);

  useEffect(() => {
    showHeatmapRef.current = showHeatmap;
    if (graphInstanceRef.current) {
      graphInstanceRef.current.refresh();
    }
  }, [showHeatmap]);

  useEffect(() => {
    showParticlesRef.current = showParticles;
    if (graphInstanceRef.current) {
      graphInstanceRef.current.refresh();
    }
  }, [showParticles]);

  useEffect(() => {
    activeLensRef.current = activeLens;
    tensorHighlightRef.current = tensorHighlight;
    if (graphInstanceRef.current) {
      graphInstanceRef.current.refresh();
    }
  }, [activeLens, tensorHighlight]);

  useEffect(() => {
    currentScopeRef.current = currentScope;
  }, [currentScope]);

  useEffect(() => {
    selectedNodeRef.current = selectedNode;
  }, [selectedNode]);

  const handleAdjustScale = useCallback((regId, delta) => {
    setRegionScales((prev) => {
      const curr = prev[regId] ?? 1.0;
      const next = Math.max(0.4, Math.min(3.5, parseFloat((curr + delta).toFixed(2))));
      return { ...prev, [regId]: next };
    });
  }, []);

  const handleResetScale = useCallback((regId) => {
    setRegionScales((prev) => {
      const copy = { ...prev };
      delete copy[regId];
      return copy;
    });
  }, []);

  const handleResetAllScales = useCallback(() => {
    setRegionScales({});
  }, []);

  const hasCustomScales = Object.keys(regionScales).length > 0;

  useEffect(() => {
    selectCallbackRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    enterScopeRef.current = onEnterScope;
  }, [onEnterScope]);

  useEffect(() => {
    investigateImpactRef.current = onInvestigateImpact;
  }, [onInvestigateImpact]);

  // Reset commits layer and focus when switching database or major scope
  useEffect(() => {
    setShowCommits(false);
    setShowCoCommits(false);
    setCommitsData({ commits: [], edges: [], co_commit_edges: [] });
    setFocusedRegion(null);
  }, [databaseId, currentScope]);

  // CAMERA NAVIGATION & FOCUS SYSTEM (Separated from graph structure & rendering)
  // 1. Focus Smoothly on Node (Preserves user orientation, locks OrbitControls target on node)
  const focusOnNode = useCallback((node, duration = 800) => {
    if (!graphInstanceRef.current || !node) return;
    const graph = graphInstanceRef.current;
    const camera = graph.camera();
    const controls = graph.controls();
    if (!camera || !controls) return;

    const nodePos = new THREE.Vector3(node.x ?? 0, node.y ?? 0, node.z ?? 0);
    const curTarget = controls.target || new THREE.Vector3(0, 0, 0);
    const curCamPos = camera.position;

    // Unit vector preserving user's orbital viewing orientation
    const dir = new THREE.Vector3().subVectors(curCamPos, curTarget);
    if (dir.length() < 1) {
      dir.set(1.1, 0.75, 1.2);
    }
    dir.normalize();

    // Subtle isometric elevation so node connections and context are clear
    if (dir.y < 0.25) {
      dir.y = 0.25;
      dir.normalize();
    }

    const distance = 110;
    const targetCamPos = {
      x: nodePos.x + dir.x * distance,
      y: nodePos.y + dir.y * distance,
      z: nodePos.z + dir.z * distance
    };

    graph.cameraPosition(
      targetCamPos,
      { x: nodePos.x, y: nodePos.y, z: nodePos.z },
      duration
    );
  }, []);

  // 2. Focus on Prism / Region (Calculates bounding box centroid & dimensions, adjusts distance naturally)
  const focusOnPrism = useCallback((regionId, duration = 900) => {
    if (!graphInstanceRef.current || !regionId) return;
    const graph = graphInstanceRef.current;
    const camera = graph.camera();
    const controls = graph.controls();
    if (!camera || !controls) return;

    const rawBoxes = graphData?.bounding_boxes || [];
    const box = rawBoxes.find((b) => b.id === regionId);
    const currentScale = regionScalesRef.current[regionId] ?? 1.0;

    let C = box?.centroid || { x: 0, y: 0, z: 0 };
    let W = (box?.dimensions?.width || 380) * currentScale;
    let H = (box?.dimensions?.height || 360) * currentScale;
    let D = (box?.dimensions?.depth || 320) * currentScale;

    // Fallback: derive bounding box from nodes of this region if box info is incomplete
    if (!box || !box.dimensions) {
      const nodes = graph.graphData()?.nodes || [];
      const regNodes = nodes.filter((n) => n.region === regionId);
      if (regNodes.length > 0) {
        const xs = regNodes.map((n) => n.x ?? 0);
        const ys = regNodes.map((n) => n.y ?? 0);
        const zs = regNodes.map((n) => n.z ?? 0);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const minZ = Math.min(...zs), maxZ = Math.max(...zs);
        C = { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: (minZ + maxZ) / 2 };
        W = Math.max(220, (maxX - minX) * 1.3);
        H = Math.max(200, (maxY - minY) * 1.3);
        D = Math.max(220, (maxZ - minZ) * 1.3);
      }
    }

    // Framing distance proportional to prism volume & FOV
    const maxDim = Math.max(W, H, D);
    const frameDistance = Math.max(380, maxDim * 1.38);

    const curTarget = controls.target || new THREE.Vector3(0, 0, 0);
    const curCamPos = camera.position;

    const dir = new THREE.Vector3().subVectors(curCamPos, curTarget);
    if (dir.length() < 1) {
      dir.set(1.1, 0.75, 1.2);
    }
    dir.normalize();

    // Elevate view to appreciate prism strata and 3D depth
    if (dir.y < 0.32) {
      dir.y = 0.32;
      dir.normalize();
    }

    const targetCamPos = {
      x: C.x + dir.x * frameDistance,
      y: C.y + dir.y * frameDistance,
      z: C.z + dir.z * frameDistance
    };

    graph.cameraPosition(
      targetCamPos,
      { x: C.x, y: C.y, z: C.z },
      duration
    );
  }, [graphData]);

  // 3. Return to Macro Overview (Enquadramento Geral da Topologia, controls.target = 0,0,0)
  const focusOnMacro = useCallback((duration = 900) => {
    if (!graphInstanceRef.current) return;
    const graph = graphInstanceRef.current;
    const camera = graph.camera();
    const controls = graph.controls();

    const lookAt = { x: 0, y: 0, z: 0 };
    const curCamPos = camera ? camera.position : new THREE.Vector3(340, 220, 360);
    const curTarget = controls ? controls.target : new THREE.Vector3(0, 0, 0);

    const dir = new THREE.Vector3().subVectors(curCamPos, curTarget);
    if (dir.length() < 1) {
      dir.set(1.1, 0.75, 1.2);
    }
    dir.normalize();
    if (dir.y < 0.35) {
      dir.y = 0.35;
      dir.normalize();
    }

    const macroDist = 580;
    const targetCamPos = {
      x: dir.x * macroDist,
      y: dir.y * macroDist,
      z: dir.z * macroDist
    };

    graph.cameraPosition(targetCamPos, lookAt, duration);
    setTimeout(() => {
      if (graphInstanceRef.current) {
        graphInstanceRef.current.zoomToFit(600, 35);
      }
    }, duration + 50);
  }, []);

  // Territory Selection / Click Handler
  const handleTerritoryClick = useCallback((regId) => {
    if (focusedRegion === regId) {
      setFocusedRegion(null);
      focusOnMacro();
    } else {
      setFocusedRegion(regId);
      focusOnPrism(regId);
    }
  }, [focusedRegion, focusOnMacro, focusOnPrism]);

  const handleResetToMacro = useCallback(() => {
    setFocusedRegion(null);
    focusOnMacro();
  }, [focusOnMacro]);

  // Dynamic Zoom-dependent Scale & Opacity LOD for Headers and Container Internal Strata
  const updateSpritesLOD = useCallback(() => {
    if (!graphInstanceRef.current) return;
    const camera = graphInstanceRef.current.camera();
    if (!camera) return;

    const camPos = camera.position;

    // 1. Territory Header Sprites LOD
    const headers = headerSpritesRef.current || [];
    headers.forEach((sprite) => {
      if (!sprite || !sprite.userData) return;
      const { baseWidth, baseHeight, centroid, baseYOffset, isGhost } = sprite.userData;

      const dist = camPos.distanceTo(sprite.position);
      const zoomFactor = Math.max(0.75, Math.min(2.4, Math.pow(dist / 700, 0.65)));

      sprite.scale.set(
        baseWidth * zoomFactor,
        baseHeight * zoomFactor,
        1
      );

      if (centroid && baseYOffset) {
        sprite.position.y = centroid.y + baseYOffset + (zoomFactor - 1) * 3;
      }

      if (sprite.material) {
        const distAlpha = Math.max(0.45, Math.min(1.0, 1.4 - (dist / 1400)));
        sprite.material.opacity = (isGhost ? 0.35 : 0.92) * distAlpha;
      }
    });

    // 2. Container Nodes Proximity LOD (Expands shell and inner constellation on zoom or selection)
    const containerNodes = containerNodesRef.current || [];
    const selId = typeof selectedNodeRef.current === 'string' ? selectedNodeRef.current : selectedNodeRef.current?.id;

    containerNodes.forEach((nodeGroup) => {
      if (!nodeGroup || !nodeGroup.userData) return;
      const { shellMesh, shellWire, innerConstellation, nodeRef } = nodeGroup.userData;
      if (!nodeRef || nodeRef.x === undefined) return;

      const nodeWorldPos = new THREE.Vector3(nodeRef.x, nodeRef.y, nodeRef.z);
      const dist = camPos.distanceTo(nodeWorldPos);
      const isSelected = selId && (selId === nodeRef.id || selId === nodeGroup.userData.nodeId);

      // Proximity threshold: when camera is within 390 units OR node is selected
      const isNear = dist < 390 || isSelected;

      if (isNear) {
        // Smoothly expand shell to reveal inner constellation clearly
        const proximityFactor = isSelected ? 1.35 : Math.min(1.30, Math.max(1.0, 1.0 + ((390 - dist) / 390) * 0.30));
        if (shellMesh) shellMesh.scale.set(proximityFactor, proximityFactor, proximityFactor);
        if (shellWire) shellWire.scale.set(proximityFactor, proximityFactor, proximityFactor);

        // Expand inner constellation outward slightly
        if (innerConstellation) {
          const innerScale = isSelected ? 1.25 : Math.min(1.20, Math.max(1.0, 1.0 + ((390 - dist) / 390) * 0.20));
          innerConstellation.scale.set(innerScale, innerScale, innerScale);
        }
      } else {
        // Distant Macro Panorama: compact shell, clean scene
        if (shellMesh) shellMesh.scale.set(1.0, 1.0, 1.0);
        if (shellWire) shellWire.scale.set(1.0, 1.0, 1.0);
        if (innerConstellation) innerConstellation.scale.set(1.0, 1.0, 1.0);
      }
    });
  }, []);

  // Billboard Sprite para o Topo do Prisma (Título + Subtítulo Arquitetural da Região)
  const createHeaderSprite = (box, isGhost = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 640;
    canvas.height = 140;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const title = (box.label || 'Módulo').trim();
    const roleDescription = (box.role_description || '').trim();
    const color = box.color || '#38bdf8';

    // Title (glow + typography)
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = isGhost ? 4 : 14;
    ctx.font = `600 36px Inter, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = isGhost ? 'rgba(148, 163, 184, 0.65)' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, roleDescription ? 48 : 70);
    ctx.restore();

    if (!isGhost) {
      ctx.save();
      ctx.font = `600 36px Inter, "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, canvas.width / 2, roleDescription ? 48 : 70);
      ctx.restore();
    }

    // Role Subtitle: identifies the architectural function of the prism
    if (roleDescription && !isGhost) {
      ctx.save();
      ctx.font = `400 20px Inter, "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(roleDescription, canvas.width / 2, 98);
      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: isGhost ? 0.35 : 0.92
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.renderOrder = 999;
    return sprite;
  };

  // Helper to create 2D text billboard sprite
  const createTextSprite = (text, color = '#ffffff', fontSize = 16, subText = null) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 340;
    canvas.height = 84;

    // Background pill
    ctx.fillStyle = 'rgba(5, 5, 8, 0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 14);
    ctx.fill();
    ctx.stroke();

    // Primary text
    ctx.font = `bold ${fontSize}px "JetBrains Mono", Inter, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cleanText = text.length > 24 ? text.slice(0, 22) + '...' : text;
    ctx.fillText(cleanText, canvas.width / 2, subText ? 34 : 42);

    if (subText) {
      ctx.font = `11px "JetBrains Mono", sans-serif`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(subText, canvas.width / 2, 56);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(22, 5.5, 1);
    return sprite;
  };

  // Helper to resolve node 3D sphere object (100% referentially stable; selection handled by 3D cursor mesh)
  const createNodeObject = useCallback((node) => {
    const group = new THREE.Group();

    const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
    const isFocalCommit = isCommit && (node.id === currentScopeRef.current || currentScopeRef.current?.startsWith('commit:'));
    const isStructural = node.type === 'structural_component';
    const isAtomic = Boolean(node.is_atomic || node.scope_level === 'micro');
    const isBridge = Boolean(node.is_bridge);
    const isHotspot = showHeatmapRef.current && (node.id.includes('_hotspot_') || node.metadata?.risk_level === 'critical');
    const isHighRisk = showHeatmapRef.current && (node.metadata?.risk_level === 'high');

    // Spotlight Check for Data Flow Lens
    const isTensorActive = activeLensRef.current === 'data_flow' && Boolean(tensorHighlightRef.current?.activeEntity);
    const isInTensorFlow = isTensorActive && (
      tensorHighlightRef.current.participatingNodeIds?.has(node.id) ||
      (node.file_path && tensorHighlightRef.current.participatingNodeIds?.has(`file:${node.file_path}`)) ||
      (node.id.startsWith('file:') && tensorHighlightRef.current.participatingNodeIds?.has(node.id.replace('file:', '')))
    );

    // Spotlight Check: Dim nodes outside active data flow lens
    const shouldGhostTensor = isTensorActive && !isInTensorFlow;

    // Real Hierarchical Depth derived from repository structure
    const hasDescendants = Boolean(
      node.hierarchy?.has_descendants ||
      node.is_container ||
      (node.metrics?.files_count > 0) ||
      (node.metrics?.subdirs_count > 0) ||
      isStructural
    );
    const depthLevels = node.hierarchy?.depth_levels || (node.metrics?.files_count > 0 ? (node.metrics?.subdirs_count > 0 ? 3 : 2) : 1);
    const totalFiles = node.hierarchy?.total_files || node.metrics?.files_count || 0;
    const subdirsCount = node.hierarchy?.subdirs_count || 0;

    let baseColor = node.region_color || resolveColor(node.region || node.type);

    if (node.is_unclassified) {
      baseColor = '#64748b'; // Neutral Slate for entities without safe architectural classification
    } else if (isTensorActive && isInTensorFlow) {
      baseColor = '#22d3ee'; // Vibrant Neon Cyan Spotlight
    } else if (isCommit) {
      baseColor = '#a855f7';
    } else if (isHotspot) {
      baseColor = '#ef4444';
    } else if (isHighRisk) {
      baseColor = '#f97316';
    } else if (isAtomic) {
      const st = (node.symbol_type || node.type || '').toLowerCase();
      if (['class', 'interface', 'trait'].includes(st)) baseColor = '#10b981';
      else if (['function', 'method'].includes(st)) baseColor = '#38bdf8';
      else if (['route', 'endpoint'].includes(st)) baseColor = '#c084fc';
      else if (['table', 'model', 'schema'].includes(st)) baseColor = '#f59e0b';
      else if (['component', 'template'].includes(st)) baseColor = '#ec4899';
    } else if (isBridge) {
      baseColor = '#94a3b8';
    } else if (node.color) {
      baseColor = node.color;
    }

    const radius = isFocalCommit
      ? 4.5
      : hasDescendants
      ? 4.4
      : isStructural
      ? 3.8
      : (isTensorActive && isInTensorFlow)
      ? 3.4
      : isCommit
      ? 3.2
      : isAtomic
      ? 2.0
      : isBridge
      ? 2.2
      : 2.4;

    const nodeOpacity = shouldGhostTensor ? 0.08 : 1.0;
    const nodeEmissive = shouldGhostTensor
      ? 0.04
      : (isTensorActive && isInTensorFlow)
      ? 1.85
      : isFocalCommit
      ? 1.25
      : isHotspot
      ? 0.95
      : isCommit
      ? 0.85
      : isAtomic
      ? 0.6
      : 0.45;

    // Node Visual Representation
    if (hasDescendants) {
      // 1. Translucent X-Ray Glass Shell (Matryoshka Dome)
      const shellGeo = new THREE.SphereGeometry(radius, 24, 24);
      const shellMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.22,
        roughness: 0.15,
        metalness: 0.2,
        transparent: true,
        opacity: shouldGhostTensor ? 0.06 : 0.24,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const shellMesh = new THREE.Mesh(shellGeo, shellMat);
      group.add(shellMesh);

      const shellWireGeo = new THREE.SphereGeometry(radius * 1.01, 14, 14);
      const shellWireMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        wireframe: true,
        transparent: true,
        opacity: shouldGhostTensor ? 0.03 : 0.20
      });
      const shellWire = new THREE.Mesh(shellWireGeo, shellWireMat);
      group.add(shellWire);

      // 2. Central Glowing Core
      const coreGeo = new THREE.SphereGeometry(1.2, 16, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: shouldGhostTensor ? 0.1 : 0.95,
        roughness: 0.25,
        metalness: 0.4
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      group.add(coreMesh);

      // 3. Inner Micro-Constellation (Internal Sublayers & Orbiting Data Micro-Nodes)
      const innerConstellation = new THREE.Group();

      const subdirsSample = node.hierarchy?.subdirs_sample || [];
      const filesSample = node.hierarchy?.files_sample || [];

      let itemsCount = 4;
      if (subdirsSample.length > 0) {
        itemsCount = Math.min(6, Math.max(3, subdirsSample.length));
      } else if (filesSample.length > 0) {
        itemsCount = Math.min(6, Math.max(3, filesSample.length));
      } else if (totalFiles > 0) {
        itemsCount = Math.min(6, Math.max(3, Math.ceil(totalFiles / 4)));
      }

      const orbitalRadius = 2.45;

      for (let idx = 0; idx < itemsCount; idx++) {
        const theta = (idx / itemsCount) * Math.PI * 2 + (idx % 2 === 0 ? 0 : 0.45);
        const phi = (Math.PI / 2) + ((idx % 3) - 1) * 0.42;

        const ix = orbitalRadius * Math.sin(phi) * Math.cos(theta);
        const iy = orbitalRadius * Math.cos(phi);
        const iz = orbitalRadius * Math.sin(phi) * Math.sin(theta);

        // Micro-node sphere
        const mGeo = new THREE.SphereGeometry(0.52, 10, 10);
        const isSubdir = subdirsSample.length > 0 ? idx < subdirsSample.length : idx % 2 === 0;
        const mColor = isSubdir ? '#38bdf8' : (baseColor || '#10b981');
        const mMat = new THREE.MeshStandardMaterial({
          color: mColor,
          emissive: mColor,
          emissiveIntensity: shouldGhostTensor ? 0.15 : 1.35,
          roughness: 0.2
        });
        const microSphere = new THREE.Mesh(mGeo, mMat);
        microSphere.position.set(ix, iy, iz);
        innerConstellation.add(microSphere);

        // Fiber laser line from central core to micro-node
        const fiberGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(ix, iy, iz)
        ]);
        const fiberMat = new THREE.LineBasicMaterial({
          color: mColor,
          transparent: true,
          opacity: shouldGhostTensor ? 0.05 : 0.42
        });
        const fiberLine = new THREE.Line(fiberGeo, fiberMat);
        innerConstellation.add(fiberLine);
      }

      group.add(innerConstellation);

      // Level 1 Stratum: Horizontal Wafer Ring
      const ring1Geo = new THREE.RingGeometry(radius + 0.6, radius + 1.3, 32);
      const ring1Mat = new THREE.MeshBasicMaterial({
        color: baseColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: shouldGhostTensor ? 0.05 : 0.75
      });
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.rotation.x = Math.PI / 2;
      group.add(ring1);

      // Level 2 Stratum: Gyroscopic Angled Ring
      if (depthLevels >= 2 || subdirsCount > 0) {
        const ring2Geo = new THREE.RingGeometry(radius + 1.5, radius + 2.1, 32);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: shouldGhostTensor ? 0.04 : 0.55
        });
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.rotation.x = Math.PI / 2.8;
        ring2.rotation.y = Math.PI / 5;
        group.add(ring2);
      }

      // Individual deterministic orbital animation speeds based on node id
      let hash = 0;
      const idStr = String(node.id || '');
      for (let i = 0; i < idStr.length; i++) hash = ((hash << 5) - hash) + idStr.charCodeAt(i);
      const speedY = 0.009 + (Math.abs(hash) % 7) * 0.0012;
      const speedX = 0.004 + (Math.abs(hash >> 2) % 5) * 0.0008;
      const speedZ = ((hash % 2 === 0 ? 1 : -1)) * (0.002 + (Math.abs(hash >> 3) % 4) * 0.0006);

      // Register in containerNodesRef for proximity LOD & 60 FPS orbital motion
      group.userData = {
        isContainerNode: true,
        nodeId: node.id,
        nodeRef: node,
        shellMesh,
        shellWire,
        innerConstellation,
        baseRadius: radius,
        speedY,
        speedX,
        speedZ
      };
      containerNodesRef.current = containerNodesRef.current.filter((g) => g?.userData?.nodeId !== node.id);
      containerNodesRef.current.push(group);
    } else {
      // Solid Core Sphere for Leaf Entities (files, atomic functions/classes, commits)
      const sphereGeo = new THREE.SphereGeometry(radius, 24, 24);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: nodeEmissive,
        roughness: 0.22,
        metalness: (isTensorActive && isInTensorFlow) ? 0.5 : isCommit ? 0.6 : isAtomic ? 0.4 : 0.3,
        transparent: nodeOpacity < 1.0,
        opacity: nodeOpacity
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      group.add(sphere);

      // If Ghosted by Spotlight, return minimalist node
      if (shouldGhostTensor) {
        return group;
      }

      // Rings for Leaf Entities
      if (isTensorActive && isInTensorFlow) {
        const ringGeo = new THREE.RingGeometry(radius + 0.8, radius + 1.6, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      } else if (isCommit) {
        const ring1Geo = new THREE.RingGeometry(radius + 0.9, radius + 1.8, 32);
        const ring1Mat = new THREE.MeshBasicMaterial({
          color: '#c084fc',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95
        });
        const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
        ring1.rotation.x = Math.PI / 2;
        group.add(ring1);

        const ring2Geo = new THREE.RingGeometry(radius + 2.0, radius + 2.9, 32);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: '#e9d5ff',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isFocalCommit ? 0.9 : 0.75
        });
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.rotation.x = Math.PI / 3.2;
        ring2.rotation.y = Math.PI / 5;
        group.add(ring2);
      } else if (isHotspot) {
        const ringGeo = new THREE.RingGeometry(radius + 0.6, radius + 1.2, 28);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#fca5a5',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      } else if (isBridge) {
        const ringGeo = new THREE.RingGeometry(radius + 0.5, radius + 1.0, 28);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      }

      // Outer Glow Aura for leaf nodes
      const auraGeo = new THREE.SphereGeometry(radius * 1.25, 14, 14);
      const auraMat = new THREE.MeshBasicMaterial({
        color: (isTensorActive && isInTensorFlow) ? '#22d3ee' : isCommit ? '#c084fc' : baseColor,
        transparent: true,
        opacity: (isTensorActive && isInTensorFlow)
          ? 0.45
          : isFocalCommit
          ? 0.4
          : isHotspot
          ? 0.35
          : isCommit
          ? 0.25
          : isAtomic
          ? 0.15
          : 0.12,
        wireframe: true
      });
      const aura = new THREE.Mesh(auraGeo, auraMat);
      group.add(aura);
    }

    // Label Sprite - Rendered for focal, container, structural, and hotspot entities
    const labelText = node.label || node.name || node.id;

    if (isTensorActive && isInTensorFlow) {
      const sprite = createTextSprite(
        labelText,
        '#22d3ee',
        14,
        `DADO: ${tensorHighlightRef.current.activeEntity}`
      );
      sprite.position.set(0, -radius - 3.5, 0);
      group.add(sprite);
    } else if (isFocalCommit) {
      const shortH = node.metadata?.short_hash || labelText;
      const author = node.metadata?.author_name || '';
      const date = node.metadata?.committed_at ? node.metadata.committed_at.split(' ')[0] : '';
      const filesCount = node.metadata?.files_changed_count || '';
      const rawMsg = node.metadata?.message || '';
      const cleanMsg = rawMsg.length > 28 ? rawMsg.slice(0, 26) + '...' : rawMsg;
      const subline = [author, date, filesCount ? `${filesCount} arqs` : ''].filter(Boolean).join(' • ');

      const sprite = createTextSprite(
        `COMMIT ${shortH}`,
        '#c084fc',
        15,
        cleanMsg ? `${cleanMsg} (${subline})` : subline
      );
      sprite.scale.set(30, 7.5, 1);
      sprite.position.set(0, -radius - 4.5, 0);
      group.add(sprite);
    } else if (hasDescendants || isStructural) {
      const subLabel = totalFiles > 0
        ? `${node.region_label || 'Módulo'} • ${totalFiles} arqs${subdirsCount > 0 ? ` • ${subdirsCount} subpastas` : ''}`
        : (node.region_label || 'Módulo');
      const sprite = createTextSprite(labelText, baseColor, 15, subLabel);
      sprite.position.set(0, -radius - 3.8, 0);
      group.add(sprite);
    } else if (isHotspot) {
      const sprite = createTextSprite(labelText, '#ef4444', 13, 'HOTSPOT CRÍTICO');
      sprite.position.set(0, -radius - 3.5, 0);
      group.add(sprite);
    }

    return group;
  }, []);

  // Toggle Commits Layer
  const toggleCommitsLayer = async () => {
    if (showCommits) {
      setShowCommits(false);
      return;
    }

    if (!graphData?.nodes || graphData.nodes.length === 0) return;

    const visiblePaths = graphData.nodes.map((n) => n.id);
    setLoadingCommits(true);
    try {
      const subgraph = await fetchGitSubgraph(databaseId, visiblePaths, 3, 15);
      if (!subgraph.commits || subgraph.commits.length === 0) {
        setLayerNotification('Nenhum commit histórico encontrado para os elementos visíveis.');
        setTimeout(() => setLayerNotification(null), 3500);
        setShowCommits(false);
        return;
      }
      setCommitsData(subgraph);
      setShowCommits(true);
    } catch (err) {
      setLayerNotification('Erro ao carregar commits históricos.');
      setTimeout(() => setLayerNotification(null), 3500);
      setShowCommits(false);
    } finally {
      setLoadingCommits(false);
    }
  };

  // Toggle Co-Commits Layer
  const toggleCoCommitsLayer = async () => {
    if (showCoCommits) {
      setShowCoCommits(false);
      return;
    }
    if (!commitsData.commits || commitsData.commits.length === 0) {
      const visiblePaths = graphData.nodes.map((n) => n.id);
      setLoadingCommits(true);
      try {
        const subgraph = await fetchGitSubgraph(databaseId, visiblePaths, 3, 15);
        setCommitsData(subgraph);
        setShowCoCommits(true);
      } catch (err) {
        setLayerNotification('Erro ao carregar acoplamento temporal.');
        setTimeout(() => setLayerNotification(null), 3500);
      } finally {
        setLoadingCommits(false);
      }
    } else {
      setShowCoCommits(true);
    }
  };

  // Rebuild Bounding Boxes & Interactive Corner Handles in Three.js Scene
  const renderBoundingBoxesInScene = useCallback((overrideScales = null) => {
    const graph = graphInstanceRef.current;
    if (!graph) return;
    const scene = graph.scene();
    if (!scene) return;

    if (boxesGroupRef.current) {
      boxesGroupRef.current.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      scene.remove(boxesGroupRef.current);
      boxesGroupRef.current.clear();
    }

    const boxesGroup = new THREE.Group();
    boxesGroupRef.current = boxesGroup;
    cornerHandlesRef.current = [];
    headerSpritesRef.current = [];
    levelSpritesRef.current = [];

    const rawBoxes = graphData?.bounding_boxes || [];
    const currentScales = overrideScales || regionScalesRef.current;

    rawBoxes.forEach((box) => {
      const isGhost = Boolean(box.is_ghost);
      const isFocused = focusedRegion === box.id;
      const hasFocus = Boolean(focusedRegion);
      const regScale = isGhost ? 1.0 : (currentScales[box.id] ?? 1.0);
      const C = box.centroid || { x: 0, y: 0, z: 0 };
      const W = (box.dimensions?.width || 380) * regScale;
      const H = (box.dimensions?.height || 360) * regScale;
      const D = (box.dimensions?.depth || 320) * regScale;
      const boxColor = box.color || resolveColor(box.id);
      const hw = W / 2;
      const hh = H / 2;
      const hd = D / 2;

      const territoryGroup = new THREE.Group();

      // 1. Sleek Translucent Glass Prism Volume (BackSide gives depth without occluding inner nodes)
      const boxGeo = new THREE.BoxGeometry(W, H, D);
      const glassMat = new THREE.MeshBasicMaterial({
        color: boxColor,
        transparent: true,
        opacity: isFocused ? 0.055 : (hasFocus ? 0.01 : (isGhost ? 0.005 : 0.025)),
        depthWrite: false,
        side: THREE.BackSide
      });
      const glassVolume = new THREE.Mesh(boxGeo, glassMat);
      glassVolume.position.set(C.x, C.y, C.z);
      territoryGroup.add(glassVolume);

      // 2. Refined Wireframe Edge Outline with Soft Luminescence
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      const boxLineMat = new THREE.LineBasicMaterial({
        color: isFocused ? '#38bdf8' : boxColor,
        transparent: true,
        opacity: isFocused ? 0.75 : (hasFocus ? 0.08 : (isGhost ? 0.04 : 0.22))
      });
      const boxWireframe = new THREE.LineSegments(edgesGeo, boxLineMat);
      boxWireframe.position.set(C.x, C.y, C.z);
      territoryGroup.add(boxWireframe);

      // 2.1. Structural Vertical Corner Pillars (Architectural Data Skyscraper Columns)
      if (!isGhost) {
        const pillarCorners = [
          [-hw, -hd],
          [hw, -hd],
          [hw, hd],
          [-hw, hd]
        ];
        const pillarMat = new THREE.LineBasicMaterial({
          color: isFocused ? '#38bdf8' : boxColor,
          transparent: true,
          opacity: isFocused ? 0.85 : (hasFocus ? 0.12 : 0.38)
        });

        pillarCorners.forEach(([cx, cz]) => {
          const pillarGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(C.x + cx, C.y - hh, C.z + cz),
            new THREE.Vector3(C.x + cx, C.y + hh, C.z + cz)
          ]);
          const pillarLine = new THREE.Line(pillarGeo, pillarMat);
          territoryGroup.add(pillarLine);
        });
      }

      // 3. Top Header Label (com título e papel arquitetural da região)
      const headerSprite = createHeaderSprite(box, isGhost);

      const baseWidth = Math.max(100, Math.min(180, W * 0.40));
      const baseHeight = baseWidth * (140 / 640);
      const baseYOffset = hh + (baseHeight / 2) + 2;

      headerSprite.userData = {
        isHeaderSprite: true,
        regionId: box.id,
        isGhost,
        baseWidth,
        baseHeight,
        baseYOffset,
        centroid: C
      };

      headerSprite.scale.set(baseWidth, baseHeight, 1);
      headerSprite.position.set(C.x, C.y + baseYOffset, C.z);
      territoryGroup.add(headerSprite);
      headerSpritesRef.current.push(headerSprite);

      // 4. Ground Foundation Blueprint Grid at base of prism (spatial grounding without slicing the volume)
      if (!isGhost) {
        const baseY = C.y - hh;

        // Baseplate blueprint grid
        const gridHelper = new THREE.GridHelper(Math.max(W, D), 8, boxColor, boxColor);
        gridHelper.position.set(C.x, baseY, C.z);
        if (gridHelper.material) {
          gridHelper.material.transparent = true;
          gridHelper.material.opacity = isFocused ? 0.22 : (hasFocus ? 0.05 : 0.12);
          gridHelper.material.depthWrite = false;
        }
        territoryGroup.add(gridHelper);

        // Ground perimeter outline
        const pts = [
          new THREE.Vector3(C.x - hw, baseY, C.z - hd),
          new THREE.Vector3(C.x + hw, baseY, C.z - hd),
          new THREE.Vector3(C.x + hw, baseY, C.z + hd),
          new THREE.Vector3(C.x - hw, baseY, C.z + hd),
          new THREE.Vector3(C.x - hw, baseY, C.z - hd)
        ];
        const baseGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const baseMat = new THREE.LineBasicMaterial({
          color: isFocused ? '#38bdf8' : boxColor,
          transparent: true,
          opacity: isFocused ? 0.6 : (hasFocus ? 0.1 : 0.25)
        });
        territoryGroup.add(new THREE.Line(baseGeo, baseMat));

        // Corner structural joints at base and top
        const jointGeo = new THREE.SphereGeometry(1.6, 8, 8);
        const jointMat = new THREE.MeshBasicMaterial({
          color: isFocused ? '#38bdf8' : boxColor,
          transparent: true,
          opacity: isFocused ? 0.75 : 0.35
        });
        [
          [-hw, -hd],
          [hw, -hd],
          [hw, hd],
          [-hw, hd]
        ].forEach(([cx, cz]) => {
          const bJoint = new THREE.Mesh(jointGeo, jointMat);
          bJoint.position.set(C.x + cx, baseY, C.z + cz);
          territoryGroup.add(bJoint);

          const tJoint = new THREE.Mesh(jointGeo, jointMat);
          tJoint.position.set(C.x + cx, C.y + hh, C.z + cz);
          territoryGroup.add(tJoint);
        });
      }

      boxesGroup.add(territoryGroup);
    });

    scene.add(boxesGroup);
    updateSpritesLOD();
  }, [graphData, focusedRegion, updateSpritesLOD]);

  // Render Volumetric 3D Data Flow Tubes (TubeGeometry)
  const renderFlowTubesInScene = useCallback(() => {
    const graph = graphInstanceRef.current;
    if (!graph) return;
    const scene = graph.scene();
    if (!scene) return;

    // Dispose and clean previous flow tubes
    if (flowTubesGroupRef.current) {
      flowTubesGroupRef.current.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      scene.remove(flowTubesGroupRef.current);
      flowTubesGroupRef.current.clear();
    }

    if (activeLens !== 'data_flow' || !tensorHighlight?.activeEntity) {
      return;
    }

    const flowEvents = tensorHighlight.flowEvents || [];
    if (flowEvents.length === 0) return;

    const currentGraphData = graph.graphData();
    const nodes = currentGraphData.nodes || [];
    if (nodes.length === 0) return;

    const nodeMap = new Map();
    nodes.forEach((n) => {
      nodeMap.set(n.id, n);
      if (n.id.startsWith('file:')) {
        nodeMap.set(n.id.replace('file:', ''), n);
      } else {
        nodeMap.set(`file:${n.id}`, n);
      }
      if (n.file_path) {
        nodeMap.set(n.file_path, n);
        nodeMap.set(`file:${n.file_path}`, n);
      }
      if (n.name) {
        nodeMap.set(n.name, n);
      }
    });

    const tubesGroup = new THREE.Group();
    flowTubesGroupRef.current = tubesGroup;

    const tubeMaterial = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.75,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });

    flowEvents.forEach((evt, idx) => {
      const srcId = evt.source_file || evt.source_symbol;
      const tgtId = evt.target_file || evt.target_symbol;
      if (!srcId || !tgtId) return;

      const srcNode = nodeMap.get(srcId) || nodeMap.get(`file:${srcId}`);
      const tgtNode = nodeMap.get(tgtId) || nodeMap.get(`file:${tgtId}`);

      if (!srcNode || !tgtNode || srcNode === tgtNode) return;
      if (srcNode.x === undefined || tgtNode.x === undefined) return;

      const p1 = new THREE.Vector3(srcNode.x, srcNode.y, srcNode.z);
      const p2 = new THREE.Vector3(tgtNode.x, tgtNode.y, tgtNode.z);
      const dist = p1.distanceTo(p2);
      if (dist < 4) return;

      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      const arcElevation = Math.min(28, Math.max(8, dist * 0.12));
      mid.y += arcElevation;

      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const segments = Math.max(16, Math.min(36, Math.floor(dist / 12)));
      const tubeRadius = 1.0;
      const tubeGeo = new THREE.TubeGeometry(curve, segments, tubeRadius, 8, false);

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMaterial);
      tubeMesh.name = `flow_tube_${idx}`;
      tubesGroup.add(tubeMesh);

      const outerTubeGeo = new THREE.TubeGeometry(curve, segments, tubeRadius * 1.5, 8, false);
      const outerMesh = new THREE.Mesh(outerTubeGeo, glowMaterial);
      tubesGroup.add(outerMesh);
    });

    scene.add(tubesGroup);
  }, [activeLens, tensorHighlight]);

  // Smooth continuous scaling handler (no reloads, 60fps in-place update)
  const handleContinuousScale = useCallback((regId, newScale) => {
    const clamped = Math.max(0.4, Math.min(3.5, parseFloat(newScale.toFixed(2))));
    regionScalesRef.current[regId] = clamped;
    setRegionScales((prev) => ({ ...prev, [regId]: clamped }));
    renderBoundingBoxesInScene(regionScalesRef.current);
    if (graphInstanceRef.current && graphInstanceRef.current.d3AlphaTarget) {
      graphInstanceRef.current.d3AlphaTarget(0.04).restart();
    }
  }, [renderBoundingBoxesInScene]);

  const handleScaleCommit = useCallback(() => {
    if (graphInstanceRef.current && graphInstanceRef.current.d3AlphaTarget) {
      graphInstanceRef.current.d3AlphaTarget(0);
    }
  }, []);

  // Main 3D Force Graph Initialization
  useEffect(() => {
    if (!containerRef.current || !graphData || !graphData.nodes) return;

    // Filter base nodes (All regions preserved in spatial context; camera frames focused prism)
    const filteredNodes = graphData.nodes.filter((node) => {
      if (filterStatus !== 'all' && node.status !== filterStatus) return false;
      if (filterLevel === 'macro' && node.level > 1) return false;
      if (filterLevel === 'micro' && node.level <= 1) return false;
      if (searchQuery && !node.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });

    const nodeIds = new Set(filteredNodes.map((n) => n.id));

    // Base links
    const filteredEdges = graphData.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
    );

    const rawBoxes = graphData?.bounding_boxes || [];
    const boxMap = new Map();
    rawBoxes.forEach((b) => {
      boxMap.set(b.id, b);
    });

    // Format base nodes with coordinates safely placed INSIDE the regional box (or at the apex for commit mothership)
    const nodes3D = filteredNodes.map((n) => {
      const isCommit = n.type === 'commit' || n.id?.startsWith('commit:') || nodeIds.has(n.id) && (n.isCommit || n.type === 'commit');
      const reg = n.region || 'backend';
      const bInfo = boxMap.get(reg);
      const centroid = n.region_centroid || bInfo?.centroid || { x: 0, y: 0, z: 0 };
      const regScale = regionScales[reg] ?? 1.0;
      const level = n.level ?? (n.type === 'structural_component' ? 0 : 1);

      // Mothership Apex: Commit node floats prominently centered above the modified boxes
      if (isCommit) {
        return {
          ...n,
          regScale: 1.0,
          targetY: centroid.y,
          x: centroid.x,
          y: centroid.y,
          z: centroid.z
        };
      }

      // If backend already computed deterministic 3D positions (x, y, z):
      if (n.x !== undefined && n.y !== undefined && n.z !== undefined) {
        const scaledX = centroid.x + (n.x - centroid.x) * regScale;
        const scaledY = centroid.y + (n.y - centroid.y) * regScale;
        const scaledZ = centroid.z + (n.z - centroid.z) * regScale;
        return {
          ...n,
          regScale,
          targetY: scaledY,
          x: scaledX,
          y: scaledY,
          z: scaledZ
        };
      }

      // Fallback: deterministic spiral offset if x, y, z were missing (no Math.random())
      const levelYOffset = level === 0 ? 110 : level === 1 ? 0 : -110;
      const targetY = centroid.y + (levelYOffset * regScale);

      let hash = 0;
      for (let i = 0; i < (n.id || '').length; i++) {
        hash = (hash * 31 + n.id.charCodeAt(i)) & 0xffffffff;
      }
      const angle = (Math.abs(hash) % 360) * (Math.PI / 180);
      const radius = 60 + (Math.abs(hash >> 8) % 80);

      return {
        ...n,
        regScale,
        targetY,
        x: centroid.x + Math.cos(angle) * radius * regScale,
        y: targetY,
        z: centroid.z + Math.sin(angle) * radius * regScale
      };
    });

    const baseNodesMap = new Map(nodes3D.map((n) => [n.id, n]));

    // Inject Orbital Commit Nodes if layer is enabled
    if (showCommits && commitsData.commits && commitsData.commits.length > 0) {
      commitsData.commits.forEach((c, idx) => {
        const cId = c.id || `commit:${c.commit_hash}`;
        if (baseNodesMap.has(cId)) return;

        const shortHash = c.short_hash || c.commit_hash?.slice(0, 8);
        const commitEdges = (commitsData.edges || []).filter((e) => e.source === cId);

        let avgX = 0, avgY = 0, avgZ = 0, count = 0;
        commitEdges.forEach((e) => {
          const targetNode = baseNodesMap.get(e.target);
          if (targetNode) {
            avgX += targetNode.x || 0;
            avgY += targetNode.y || 0;
            avgZ += targetNode.z || 0;
            count++;
          }
        });

        if (count > 0) {
          avgX /= count;
          avgY /= count;
          avgZ /= count;
        } else {
          avgZ = 200;
        }

        const angle = (idx * (2 * Math.PI / Math.max(commitsData.commits.length, 5))) - (Math.PI / 2);
        const orbitRadius = count === 1 ? 130 : 100;
        const posX = avgX + orbitRadius * Math.cos(angle);
        const posY = avgY + Math.sin(angle) * 35;
        const posZ = avgZ + 120 + orbitRadius * Math.sin(angle) * 0.4;

        const commitNodeObj = {
          id: cId,
          name: `Commit ${shortHash}`,
          label: shortHash,
          type: 'commit',
          isCommit: 1,
          level: 0,
          status: 'completed',
          region: 'cross_region',
          region_label: 'Temporal (Commit)',
          region_color: '#a855f7',
          x: posX,
          y: posY,
          z: posZ,
          metadata: {
            commit_hash: c.commit_hash,
            short_hash: shortHash,
            author_name: c.author_name,
            committed_at: c.committed_at,
            message: c.message,
            files_changed_count: c.files_changed_count
          }
        };

        nodes3D.push(commitNodeObj);
        baseNodesMap.set(cId, commitNodeObj);
      });
    }

    // Links formation
    const activeNodeIds = new Set(nodes3D.map((n) => n.id));
    const links3D = filteredEdges.map((e, idx) => ({
      ...e,
      id: e.id || `edge_${e.source}_${e.target}_${idx}`,
      source: e.source,
      target: e.target
    }));

    // Inject Commit Modification Links
    if (showCommits && commitsData.edges && commitsData.edges.length > 0) {
      commitsData.edges.forEach((e, idx) => {
        if (activeNodeIds.has(e.source) && activeNodeIds.has(e.target)) {
          links3D.push({
            ...e,
            id: e.id || `commit_mod_${e.source}_${e.target}_${idx}`,
            source: e.source,
            target: e.target,
            type: 'modifica',
            is_cross_region: true
          });
        }
      });
    }

    // Inject Temporal Co-Commits Links
    if (showCoCommits && commitsData.co_commit_edges && commitsData.co_commit_edges.length > 0) {
      commitsData.co_commit_edges.forEach((e, idx) => {
        if (activeNodeIds.has(e.source) && activeNodeIds.has(e.target)) {
          links3D.push({
            ...e,
            id: e.id || `co_commit_${e.source}_${e.target}_${idx}`,
            source: e.source,
            target: e.target,
            type: 'comitado_junto'
          });
        }
      });
    }

    // Cleanup previous instance
    if (graphInstanceRef.current) {
      containerRef.current.innerHTML = '';
      graphInstanceRef.current._destructor && graphInstanceRef.current._destructor();
    }

    const elem = containerRef.current;
    const width = elem.clientWidth || window.innerWidth;
    const height = elem.clientHeight || window.innerHeight;

    const graph = ForceGraph3D()(elem)
      .width(width)
      .height(height)
      .backgroundColor('#030712')
      .showNavInfo(false)
      .graphData({ nodes: nodes3D, links: links3D })
      .nodeId('id')
      .nodeThreeObject(createNodeObject)
      .nodeLabel((node) => {
        const isCommit = node.type === 'commit' || node.isCommit;
        const color = node.region_color || resolveColor(node.region || node.type);
        const typeLabel = node.type_label || (
          node.type === 'structural_component'
            ? (node.region_label || 'Módulo Estrutural')
            : isCommit
            ? `Commit ${node.metadata?.short_hash || ''}`
            : node.type === 'file'
            ? (node.region_label || 'Arquivo')
            : (node.symbol_type || node.type || 'Símbolo')
        );

        return `
          <div style="background: rgba(3, 7, 18, 0.94); border: 1px solid rgba(255, 255, 255, 0.12); border-left: 3px solid ${color}; padding: 7px 11px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #f8fafc; backdrop-filter: blur(12px); box-shadow: 0 8px 24px rgba(0,0,0,0.7); max-width: 290px;">
            <div style="font-weight: 600; color: #fff; margin-bottom: 2px; word-break: break-all;">${node.name || node.label || node.id}</div>
            <div style="color: ${color}; font-size: 10px; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">${typeLabel}</div>
            ${node.is_unclassified
              ? `<div style="display: inline-block; background: rgba(148, 163, 184, 0.15); border: 1px solid rgba(148, 163, 184, 0.35); color: #cbd5e1; font-size: 9px; padding: 1px 6px; border-radius: 4px; margin-top: 4px;">Andar: Não classificado (Plano Neutro)</div>`
              : (node.architectural_role
                  ? `<div style="display: inline-block; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.35); color: #38bdf8; font-size: 9px; padding: 1px 6px; border-radius: 4px; margin-top: 4px;">Andar: ${node.architectural_role}</div>`
                  : ''
                )
            }
            ${node.metrics?.files_count ? `<div style="color: #94a3b8; font-size: 10px; margin-top: 3px;">${node.metrics.files_count} arquivos no módulo</div>` : ''}
            ${node.signature ? `<div style="color: #94a3b8; font-size: 10px; margin-top: 3px; word-break: break-all;">${node.signature}</div>` : ''}
            ${node.metadata?.message ? `<div style="color: #c084fc; font-size: 10px; margin-top: 3px;">${node.metadata.message}</div>` : ''}
            <div style="color: #64748b; font-size: 9px; margin-top: 5px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 3px;">
              Clique para selecionar • Duplo-clique para focar
            </div>
          </div>
        `;
      })
      // Link properties with 4-level Evidence Confidence & Tensor Spotlight
      .linkColor((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) {
          const sId = typeof link.source === 'object' ? link.source.id : link.source;
          const tId = typeof link.target === 'object' ? link.target.id : link.target;
          const isTensorEdge = tensorHighlight.highlightedEdgeIds?.has(link.id) ||
            tensorHighlight.highlightedEdgeIds?.has(`${sId}->${tId}`);
          if (isTensorEdge) return '#22d3ee'; // Radiant Neon Cyan
          return 'rgba(255, 255, 255, 0.04)'; // Dimmed Ghost Edge
        }

        if (link.type === 'modifica') return '#c084fc';
        if (link.type === 'comitado_junto') return '#818cf8';
        if (link.confidence_level === 1) return link.is_cross_region ? '#f43f5e' : '#38bdf8'; // Confirmada (AST)
        if (link.confidence_level === 2) return '#6366f1'; // Inferida (Framework)
        if (link.confidence_level === 3) return '#f59e0b'; // Potencial (Git / Co-commits)
        if (link.confidence_level === 4) return '#f97316'; // Zona de Incerteza
        if (link.is_cross_region) return '#f43f5e';
        return '#38bdf8';
      })
      .linkWidth((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) {
          const sId = typeof link.source === 'object' ? link.source.id : link.source;
          const tId = typeof link.target === 'object' ? link.target.id : link.target;
          const isTensorEdge = tensorHighlight.highlightedEdgeIds?.has(link.id) ||
            tensorHighlight.highlightedEdgeIds?.has(`${sId}->${tId}`);
          if (isTensorEdge) return 2.2;
          return 0.3;
        }

        if (link.type === 'modifica') return 1.8;
        if (link.is_cross_region) return 1.6;
        if (link.type === 'comitado_junto') return 1.2;
        if (link.confidence_level === 1) return 1.3;
        if (link.confidence_level === 2) return 1.1;
        if (link.confidence_level === 3) return 0.9;
        if (link.confidence_level === 4) return 0.8;
        return 0.9;
      })
      .linkOpacity((link) => 0.85)
      .linkCurvature((link) => (link.type === 'modifica' ? 0.22 : link.is_cross_region ? 0.28 : 0.05))
      // Directional Luminous Particles for Bridges, Commits and Tensor Data Flow
      .linkDirectionalParticles((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) {
          const sId = typeof link.source === 'object' ? link.source.id : link.source;
          const tId = typeof link.target === 'object' ? link.target.id : link.target;
          const isTensorEdge = tensorHighlight.highlightedEdgeIds?.has(link.id) ||
            tensorHighlight.highlightedEdgeIds?.has(`${sId}->${tId}`);
          if (isTensorEdge) return 5;
          return 0;
        }

        if (!showParticles) return 0;

        if (link.type === 'modifica') return 4;
        if (link.is_cross_region) return 3;
        if (link.confidence_level === 3) return 2;
        return 0;
      })
      .linkDirectionalParticleWidth((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return 3.6;
        return link.type === 'modifica' ? 4.0 : link.confidence_level === 3 ? 2.5 : 3.5;
      })
      .linkDirectionalParticleSpeed((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return 0.012; // Speedy flowing photons for data
        return link.type === 'modifica' ? 0.009 : 0.008;
      })
      .linkDirectionalParticleColor((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return '#e0f2fe';
        if (link.type === 'modifica') return '#f3e8ff';
        if (link.confidence_level === 3) return '#fef3c7';
        return '#fda4af';
      })
      .linkLabel((link) => {
        if (link.type === 'modifica') {
          return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid #a855f7; padding: 4px 8px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #e9d5ff;">
            <span style="color: #c084fc; font-weight: bold;">Modificação Git:</span> ${link.label || ''}
          </div>`;
        }
        if (link.type === 'comitado_junto') {
          return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid #818cf8; padding: 4px 8px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #c7d2fe;">
            Co-commit frequente
          </div>`;
        }

        let badge = '';
        if (link.confidence_level === 1) {
          badge = `<span style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #34d399; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">🟢 Nível 1: Confirmada (AST)</span>`;
        } else if (link.confidence_level === 2) {
          badge = `<span style="background: rgba(99, 102, 241, 0.2); border: 1px solid #6366f1; color: #a5b4fc; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">🔵 Nível 2: Inferida</span>`;
        } else if (link.confidence_level === 3) {
          badge = `<span style="background: rgba(245, 158, 11, 0.2); border: 1px solid #f59e0b; color: #fde68a; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">🟡 Nível 3: Potencial</span>`;
        } else if (link.confidence_level === 4) {
          badge = `<span style="background: rgba(249, 115, 22, 0.2); border: 1px solid #f97316; color: #fdba74; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: bold;">🟠 Nível 4: Zona de Incerteza</span>`;
        }

        const relation = link.label || link.type || 'relação';
        const evidence = link.evidence_text ? `<div style="margin-top: 4px; color: #94a3b8; font-size: 10px;">${link.evidence_text}</div>` : '';

        return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(255, 255, 255, 0.15); padding: 5px 8px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #f8fafc; max-width: 260px;">
          ${badge ? `<div style="margin-bottom: 3px;">${badge}</div>` : ''}
          <div><strong style="color: #38bdf8;">${relation}</strong></div>
          ${evidence}
        </div>`;
      })
      // Node Drag Handler: PINS THE NODE PERMANENTLY, PREVENTING ANY ELASTIC SNAP-BACK
      .onNodeDrag((node) => {
        isDraggingNodeRef.current = true;
        node.fx = node.x;
        node.fy = node.y;
        node.fz = node.z;
        node.vx = 0;
        node.vy = 0;
        node.vz = 0;
        if (graph.d3AlphaTarget) graph.d3AlphaTarget(0);
      })
      .onNodeDragEnd((node) => {
        isDraggingNodeRef.current = false;
        node.fx = node.x;
        node.fy = node.y;
        node.fz = node.z;
        node.vx = 0;
        node.vy = 0;
        node.vz = 0;
        if (graph.d3AlphaTarget) graph.d3AlphaTarget(0);
      })
      // Node interaction (Strict separation of Selection, Focus & Drill-Down)
      .onNodeClick((node, event) => {
        const now = Date.now();
        const isDouble = lastClickedNodeIdRef.current === node.id && (now - lastClickTimeRef.current < 450);
        lastClickTimeRef.current = now;
        lastClickedNodeIdRef.current = node.id;

        if (isDouble) {
          // Double click detected: cancel pending single-click fly-to and enter scope
          if (singleClickTimerRef.current) {
            clearTimeout(singleClickTimerRef.current);
            singleClickTimerRef.current = null;
          }

          // Depth Dive Transition: smoothly glide camera 75% closer towards node center before drilling down
          const graph = graphInstanceRef.current;
          if (graph && node.x !== undefined && node.y !== undefined && node.z !== undefined) {
            const cam = graph.camera();
            const curCam = cam ? cam.position : new THREE.Vector3(0, 0, 100);
            const targetPos = new THREE.Vector3(node.x, node.y, node.z);
            const diveCamPos = new THREE.Vector3().lerpVectors(curCam, targetPos, 0.72);
            graph.cameraPosition(
              { x: diveCamPos.x, y: diveCamPos.y, z: diveCamPos.z },
              { x: node.x, y: node.y, z: node.z },
              360
            );
          }

          setTimeout(() => {
            if (node.type === 'structural_component' || node.id?.startsWith('comp:')) {
              if (enterScopeRef.current) enterScopeRef.current(node.id);
            } else if (node.type === 'commit' || node.id?.startsWith('commit:')) {
              if (enterScopeRef.current) enterScopeRef.current(node.id);
            } else if (node.type === 'file' || node.id?.startsWith('file:')) {
              // Drill down into File Micro Scope (atomic functions, classes, tables, routes)
              if (enterScopeRef.current) enterScopeRef.current(node.id);
            }
          }, 320);
          return;
        }

        // Single-Click: Immediate selection update (instant DetailsPanel & 3D cursor)
        if (selectCallbackRef.current) {
          selectCallbackRef.current(node);
        }

        // Debounce camera glide slightly so double-clicks don't cause sudden camera jerk
        if (singleClickTimerRef.current) {
          clearTimeout(singleClickTimerRef.current);
        }
        singleClickTimerRef.current = setTimeout(() => {
          focusOnNode(node);
          singleClickTimerRef.current = null;
        }, 220);
      })
      .onBackgroundClick(() => {
        if (singleClickTimerRef.current) {
          clearTimeout(singleClickTimerRef.current);
          singleClickTimerRef.current = null;
        }
        if (selectCallbackRef.current) {
          selectCallbackRef.current(null);
        }
      });

    // Custom Territorial Cluster Force & HARD BOUNDING BOX CONFINEMENT
    const d3 = graph.d3Force;
    if (d3) {
      // 1. CRITICAL: Remove global center force that pulls all nodes to (0,0,0) outside their boxes!
      graph.d3Force('center', null);

      // 2. Soft repulsion within region (zero when dragging any node)
      graph.d3Force('charge').strength((node) => {
        if (isDraggingNodeRef.current) return 0;
        const s = regionScalesRef.current[node.region] ?? 1.0;
        return -35 * s;
      });

      // 3. Zero elastic link pull so dragging NEVER pulls neighbors like rubber bands!
      graph.d3Force('link')
        .distance((link) => {
          if (link.is_cross_region) return 320;
          const srcNode = nodes3D.find((n) => n.id === (link.source?.id || link.source));
          const s = srcNode ? (regionScalesRef.current[srcNode.region] ?? 1.0) : 1.0;
          return 65 * s;
        })
        .strength((link) => {
          // Zero elasticity while dragging ensures neighbors stay 100% frozen!
          if (isDraggingNodeRef.current) return 0;
          return 0.001;
        });

      // 4. Custom Territorial Box Confinement Force: strictly keeps nodes inside their region box!
      graph.d3Force('box_confinement', (alpha) => {
        const currentScales = regionScalesRef.current;
        const activeBoxes = graphData?.bounding_boxes || [];
        const bMap = new Map();

        activeBoxes.forEach((b) => {
          const s = currentScales[b.id] ?? 1.0;
          const C = b.centroid || { x: 0, y: 0, z: 0 };
          const hw = ((b.dimensions?.width || 380) * s) / 2;
          const hh = ((b.dimensions?.height || 360) * s) / 2;
          const hd = ((b.dimensions?.depth || 320) * s) / 2;
          bMap.set(b.id, { C, hw, hh, hd, s });
        });

        nodes3D.forEach((node) => {
          // If node was dragged and fixed by user, stay at fx, fy, fz
          if (node.fx !== undefined && node.fx !== null) {
            node.x = node.fx;
            node.y = node.fy;
            node.z = node.fz;
            node.vx = 0;
            node.vy = 0;
            node.vz = 0;
            return;
          }

          if (node.type === 'commit' || node.region === 'cross_region') {
            const neutralTarget = node.region_centroid || { x: 0, y: 220, z: 80 };
            node.vx = (node.vx || 0) + (neutralTarget.x - node.x) * 0.12 * alpha;
            node.vy = (node.vy || 0) + (neutralTarget.y - node.y) * 0.12 * alpha;
            node.vz = (node.vz || 0) + (neutralTarget.z - node.z) * 0.12 * alpha;
            return;
          }

          const box = bMap.get(node.region);
          if (!box) return;

          const { C, hw, hh, hd, s } = box;
          const padding = 24;

          // Gentle pull toward region centroid on X and Z
          node.vx = (node.vx || 0) + (C.x - node.x) * 0.09 * alpha;
          node.vz = (node.vz || 0) + (C.z - node.z) * 0.09 * alpha;

          // Vertical alignment to level floor Y com rigidez estrita aos pisos de vidro
          const levelYOffset = node.level === 0 ? 110 : node.level === 1 ? 0 : -110;
          const targetFloorY = C.y + (levelYOffset * s);
          node.vy = (node.vy || 0) + (targetFloorY - node.y) * 0.45 * alpha;

          // HARD BOUNDARY CLAMP: CANNOT LEAVE THE REGION BOX!
          const minX = C.x - hw + padding;
          const maxX = C.x + hw - padding;
          const minY = C.y - hh + padding;
          const maxY = C.y + hh - padding;
          const minZ = C.z - hd + padding;
          const maxZ = C.z + hd - padding;

          if (node.x < minX) { node.x = minX; node.vx = 0; }
          if (node.x > maxX) { node.x = maxX; node.vx = 0; }
          if (node.y < minY) { node.y = minY; node.vy = 0; }
          if (node.y > maxY) { node.y = maxY; node.vy = 0; }
          if (node.z < minZ) { node.z = minZ; node.vz = 0; }
          if (node.z > maxZ) { node.z = maxZ; node.vz = 0; }
        });
      });
    }

    // Auto-rotation & Dynamic Zoom-dependent Scale controls
    const controls = graph.controls();
    let onControlsChange = null;
    if (controls) {
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 0.35;
      controls.enableDamping = true;
      controls.dampingFactor = 0.1;

      onControlsChange = () => {
        updateSpritesLOD();
      };
      controls.addEventListener('change', onControlsChange);
    }

    // Add subtle depth Fog to fade distant structures gracefully
    const scene = graph.scene();
    if (scene) {
      scene.fog = new THREE.FogExp2('#030712', 0.00065);

      // 3D Selection Mesh Cursor (Persistent, interactive halo/reticle in scene)
      const selGroup = new THREE.Group();
      selGroup.name = 'selection_cursor_group';
      selGroup.visible = false;

      // Ring 1: Glowing Cyan Inner Ring
      const ring1Geo = new THREE.RingGeometry(4.2, 5.0, 36);
      const ring1Mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95
      });
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.rotation.x = -Math.PI / 2;
      selGroup.add(ring1);

      // Ring 2: Subtle Outer Ring
      const ring2Geo = new THREE.RingGeometry(6.2, 6.8, 36);
      const ring2Mat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      });
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.rotation.x = -Math.PI / 2;
      selGroup.add(ring2);

      // Ring 3: Vertical Target Beam
      const beamGeo = new THREE.CylinderGeometry(4.4, 4.4, 20, 32, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.12,
        depthWrite: false
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 10;
      selGroup.add(beam);

      scene.add(selGroup);
      selectionGroupRef.current = selGroup;
    }

    graphInstanceRef.current = graph;

    // Render Bounding Boxes & Flow Tubes in Three.js Scene
    renderBoundingBoxesInScene();
    renderFlowTubesInScene();

    // Initial isometric camera framing (fills screen nicely)
    graph.cameraPosition({ x: 340, y: 220, z: 360 }, { x: 0, y: 0, z: 0 }, 900);
    setTimeout(() => {
      if (graphInstanceRef.current) {
        graphInstanceRef.current.zoomToFit(800, 35);
      }
    }, 450);

    // Re-render volumetric tubes when physics stabilizes
    graph.onEngineStop(() => {
      renderFlowTubesInScene();
    });

    // Dynamic Container ResizeObserver (para redimensionamento instantâneo quando o painel lateral é recolhido)
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0 && graphInstanceRef.current) {
          graphInstanceRef.current.width(width).height(height);
          updateSpritesLOD();
        }
      }
    });
    if (elem) {
      resizeObserver.observe(elem);
    }

    // Window resize handler
    const handleResize = () => {
      if (containerRef.current && graphInstanceRef.current) {
        graphInstanceRef.current.width(containerRef.current.clientWidth);
        graphInstanceRef.current.height(containerRef.current.clientHeight);
        updateSpritesLOD();
      }
    };
    // Continuous 60 FPS Orbit Animation loop for inner constellations
    let animId = null;
    let isMounted = true;

    const animateConstellations = () => {
      if (!isMounted) return;
      const cNodes = containerNodesRef.current;
      if (cNodes && cNodes.length > 0) {
        for (let i = 0; i < cNodes.length; i++) {
          const g = cNodes[i];
          const data = g?.userData;
          if (data?.innerConstellation) {
            data.innerConstellation.rotation.y += data.speedY || 0.01;
            data.innerConstellation.rotation.x += data.speedX || 0.005;
            if (data.speedZ) data.innerConstellation.rotation.z += data.speedZ;
          }
        }
      }
      animId = requestAnimationFrame(animateConstellations);
    };

    animId = requestAnimationFrame(animateConstellations);

    return () => {
      isMounted = false;
      if (animId) {
        cancelAnimationFrame(animId);
      }
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      if (controls && onControlsChange) {
        controls.removeEventListener('change', onControlsChange);
      }
      if (selectionGroupRef.current && scene) {
        scene.remove(selectionGroupRef.current);
        selectionGroupRef.current = null;
      }
      if (graphInstanceRef.current) {
        graphInstanceRef.current._destructor && graphInstanceRef.current._destructor();
      }
      containerNodesRef.current = [];
    };
  }, [
    graphData,
    filterStatus,
    filterLevel,
    searchQuery,
    showCommits,
    showCoCommits,
    commitsData
  ]);

  // Dynamic Selection Cursor Update (0ms, 60fps in-place update without canvas recreation)
  useEffect(() => {
    const selGroup = selectionGroupRef.current;
    if (!selGroup || !graphInstanceRef.current) return;

    const targetId = typeof selectedNode === 'string' ? selectedNode : selectedNode?.id;
    if (!targetId) {
      selGroup.visible = false;
      return;
    }

    const nodes = graphInstanceRef.current.graphData()?.nodes || [];
    const foundNode = nodes.find((n) => n.id === targetId) || selectedNode;

    if (foundNode && foundNode.x !== undefined && foundNode.y !== undefined && foundNode.z !== undefined) {
      selGroup.position.set(foundNode.x, foundNode.y, foundNode.z);
      selGroup.visible = true;

      // Update selection badge sprite
      if (selectionSpriteRef.current) {
        selGroup.remove(selectionSpriteRef.current);
        if (selectionSpriteRef.current.material?.map) {
          selectionSpriteRef.current.material.map.dispose();
        }
        if (selectionSpriteRef.current.material) {
          selectionSpriteRef.current.material.dispose();
        }
      }

      const labelText = foundNode.name || foundNode.label || foundNode.id;
      const isContainer = Boolean(
        foundNode.is_container ||
        foundNode.hierarchy?.has_descendants ||
        (foundNode.metrics?.files_count > 0)
      );
      const totalFiles = foundNode.hierarchy?.total_files || foundNode.metrics?.files_count || 0;
      const subdirsCount = foundNode.hierarchy?.subdirs_count || 0;

      const typeLabel = isContainer
        ? `${totalFiles} arquivos${subdirsCount > 0 ? ` • ${subdirsCount} subpastas` : ''}`
        : (foundNode.type_label || foundNode.symbol_type || foundNode.type || '');

      const sprite = createTextSprite(labelText, '#38bdf8', 14, typeLabel);
      sprite.position.set(0, -7.5, 0);
      selGroup.add(sprite);
      selectionSpriteRef.current = sprite;
    } else {
      selGroup.visible = false;
    }
    selectedNodeRef.current = selectedNode;
    updateSpritesLOD();
  }, [selectedNode, updateSpritesLOD]);

  // Re-render wireframe highlighting when focused region changes
  useEffect(() => {
    renderBoundingBoxesInScene();
  }, [focusedRegion, renderBoundingBoxesInScene]);

  // Dynamic Scale Update Effect: updates Three.js meshes & physics smoothly without canvas recreation or violent reheat!
  useEffect(() => {
    if (!graphInstanceRef.current) return;
    const graph = graphInstanceRef.current;

    // 1. Re-render wireframe boxes in scene with new dimensions in-place
    renderBoundingBoxesInScene(regionScales);
    renderFlowTubesInScene();

    // 2. Adjust d3 force repulsions gently without violently reheating simulation!
    if (graph.d3AlphaTarget) {
      graph.d3AlphaTarget(0.04).restart();
      const timer = setTimeout(() => {
        if (graphInstanceRef.current && graphInstanceRef.current.d3AlphaTarget) {
          graphInstanceRef.current.d3AlphaTarget(0);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [regionScales, renderBoundingBoxesInScene, renderFlowTubesInScene, activeLens, tensorHighlight]);

  // Sync auto-rotation state
  useEffect(() => {
    if (graphInstanceRef.current && graphInstanceRef.current.controls()) {
      graphInstanceRef.current.controls().autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Sync zoom reset trigger
  useEffect(() => {
    if (graphInstanceRef.current) {
      graphInstanceRef.current.zoomToFit(800, 35);
    }
  }, [zoomResetTrigger]);

  const handleResetCamera = () => {
    if (graphInstanceRef.current) {
      graphInstanceRef.current.zoomToFit(800, 35);
    }
  };

  // Reset pinned node positions
  const handleUnpinAllNodes = () => {
    if (!graphInstanceRef.current) return;
    const nodes = graphInstanceRef.current.graphData().nodes;
    nodes.forEach((n) => {
      n.fx = null;
      n.fy = null;
      n.fz = null;
    });
    graphInstanceRef.current.d3ReheatSimulation();
    setLayerNotification('Posições de nós desfixadas com sucesso.');
    setTimeout(() => setLayerNotification(null), 3000);
  };

  // Dynamically extract all available regions and their real counts from graph data
  const availableRegions = useMemo(() => {
    if (!graphData?.nodes || graphData.nodes.length === 0) return [];

    const map = new Map();
    graphData.nodes.forEach((n) => {
      const regId = n.region || 'default';
      if (!map.has(regId)) {
        map.set(regId, {
          id: regId,
          label: n.region_label || (regId.charAt(0).toUpperCase() + regId.slice(1)),
          color: n.region_color || resolveColor(regId),
          count: 0
        });
      }
      map.get(regId).count += 1;
    });

    if (Array.isArray(graphData.stats?.regions_list)) {
      graphData.stats.regions_list.forEach((r) => {
        if (map.has(r.id)) {
          const entry = map.get(r.id);
          if (r.label) entry.label = r.label;
          if (r.color) entry.color = r.color;
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [graphData]);

  // INTERACTIVE CORNER HANDLES: Raycaster drag-to-resize with camera-projected pull direction
  useEffect(() => {
    const elem = containerRef.current;
    if (!elem) return;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getRaycastHandle = (e) => {
      if (!graphInstanceRef.current) return null;
      const camera = graphInstanceRef.current.camera();
      if (!camera) return null;

      const rect = elem.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      const handles = cornerHandlesRef.current;
      if (!handles || handles.length === 0) return null;

      const intersects = raycaster.intersectObjects(handles, true);
      if (intersects.length > 0) {
        let hit = intersects[0].object;
        while (hit && !hit.userData?.isCornerHandle && hit.parent) {
          hit = hit.parent;
        }
        return hit?.userData?.isCornerHandle ? hit : null;
      }
      return null;
    };

    const getRaycastHeader = (e) => {
      if (!graphInstanceRef.current) return null;
      const camera = graphInstanceRef.current.camera();
      if (!camera) return null;

      const rect = elem.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      const headers = headerSpritesRef.current || [];
      if (headers.length === 0) return null;

      const intersects = raycaster.intersectObjects(headers, true);
      if (intersects.length > 0) {
        let hit = intersects[0].object;
        while (hit && !hit.userData?.isHeaderSprite && hit.parent) {
          hit = hit.parent;
        }
        return hit?.userData?.isHeaderSprite ? hit : null;
      }
      return null;
    };

    const handlePointerDown = (e) => {
      if (e.button !== 0) return;

      // 1. Check Corner Resizing Handle
      const handle = getRaycastHandle(e);
      if (handle) {
        e.stopPropagation();
        e.preventDefault();
        isDraggingHandleRef.current = true;
        const regionId = handle.userData.regionId;
        const currentScale = regionScalesRef.current[regionId] ?? 1.0;
        const centroid = handle.userData.centroid || { x: 0, y: 0, z: 0 };

        // Project centroid and corner handle to 2D screen coordinates to determine exact pull direction
        const camera = graphInstanceRef.current?.camera();
        let screenDir = { x: 1, y: -1 };
        if (camera) {
          const rect = elem.getBoundingClientRect();
          const cVec = new THREE.Vector3(centroid.x, centroid.y, centroid.z).project(camera);
          const hVec = handle.getWorldPosition(new THREE.Vector3()).project(camera);

          const cScreenX = ((cVec.x + 1) / 2) * rect.width;
          const cScreenY = ((-cVec.y + 1) / 2) * rect.height;
          const hScreenX = ((hVec.x + 1) / 2) * rect.width;
          const hScreenY = ((-hVec.y + 1) / 2) * rect.height;

          const dx = hScreenX - cScreenX;
          const dy = hScreenY - cScreenY;
          const len = Math.hypot(dx, dy);
          if (len > 0.01) {
            screenDir = { x: dx / len, y: dy / len };
          }
        }

        dragHandleStateRef.current = {
          handle,
          regionId,
          regionLabel: handle.userData.regionLabel,
          startScale: currentScale,
          startX: e.clientX,
          startY: e.clientY,
          screenDir,
          lastScale: currentScale
        };

        // Disable OrbitControls while resizing the box corner!
        const controls = graphInstanceRef.current?.controls();
        if (controls) controls.enabled = false;

        elem.style.cursor = 'crosshair';
        setCornerHint(`📐 ${handle.userData.regionLabel}: ${currentScale.toFixed(2)}x (Puxe para esticar, empurre para diminuir)`);
        return;
      }

      // 2. Check 3D Prism Header Billboard Click (Smoothly frames clicked prism)
      const header = getRaycastHeader(e);
      if (header && header.userData?.regionId) {
        e.stopPropagation();
        const regId = header.userData.regionId;
        handleTerritoryClick(regId);
        return;
      }
    };

    const handlePointerMove = (e) => {
      if (isDraggingHandleRef.current && dragHandleStateRef.current) {
        const { regionId, regionLabel, startScale, startX, startY, screenDir } = dragHandleStateRef.current;
        const mouseDx = e.clientX - startX;
        const mouseDy = e.clientY - startY;

        // Dot product with projected unit vector: positive = pulling outward, negative = pushing inward
        const pullDistance = (mouseDx * screenDir.x) + (mouseDy * screenDir.y);

        // Continuous smooth sensitivity: 180 screen pixels = 1.0x change in scale
        const delta = pullDistance / 180;
        const newScale = Math.max(0.4, Math.min(3.5, parseFloat((startScale + delta).toFixed(2))));

        if (Math.abs(newScale - dragHandleStateRef.current.lastScale) >= 0.01) {
          dragHandleStateRef.current.lastScale = newScale;
          regionScalesRef.current[regionId] = newScale;

          // Smoothly update Three.js meshes in-place at 60 FPS without tearing down the canvas
          renderBoundingBoxesInScene(regionScalesRef.current);

          // Gentle simulation nudge so nodes expand/contract inside the box
          if (graphInstanceRef.current && graphInstanceRef.current.d3AlphaTarget) {
            graphInstanceRef.current.d3AlphaTarget(0.04).restart();
          }

          setCornerHint(`📐 ${regionLabel}: ${newScale.toFixed(2)}x ${newScale > startScale ? '↑ (Esticando)' : '↓ (Apertando)'}`);
        }
        return;
      }

      // Hover check for Corner Handles
      const handle = getRaycastHandle(e);
      if (handle) {
        if (hoveredHandleRef.current !== handle) {
          if (hoveredHandleRef.current && hoveredHandleRef.current.material) {
            hoveredHandleRef.current.material.emissiveIntensity = 0.65;
            hoveredHandleRef.current.scale.set(1, 1, 1);
          }
          hoveredHandleRef.current = handle;
          if (handle.material) {
            handle.material.emissiveIntensity = 1.3;
            handle.scale.set(1.3, 1.3, 1.3);
          }
          elem.style.cursor = 'nwse-resize';
          setCornerHint(`📐 Canto ${handle.userData.regionLabel}: Clique e arraste para esticar/diminuir`);
        }
        return;
      }

      // Hover check for 3D Prism Headers
      const header = getRaycastHeader(e);
      if (header && header.userData?.regionId) {
        elem.style.cursor = 'pointer';
        setCornerHint(`🏢 Focar prisma: ${header.userData.regionId} (Clique para enquadrar)`);
        return;
      }

      if (hoveredHandleRef.current) {
        if (hoveredHandleRef.current.material) {
          hoveredHandleRef.current.material.emissiveIntensity = 0.65;
          hoveredHandleRef.current.scale.set(1, 1, 1);
        }
        hoveredHandleRef.current = null;
        elem.style.cursor = 'default';
        setCornerHint(null);
      } else {
        elem.style.cursor = 'default';
        setCornerHint(null);
      }
    };

    const handlePointerUp = () => {
      if (isDraggingHandleRef.current && dragHandleStateRef.current) {
        const { regionId, lastScale } = dragHandleStateRef.current;
        isDraggingHandleRef.current = false;
        dragHandleStateRef.current = null;

        // Commit scale to React state once at the end of the drag to sync the legend
        setRegionScales((prev) => ({ ...prev, [regionId]: lastScale }));

        // Cool down simulation smoothly
        if (graphInstanceRef.current && graphInstanceRef.current.d3AlphaTarget) {
          graphInstanceRef.current.d3AlphaTarget(0);
        }

        const controls = graphInstanceRef.current?.controls();
        if (controls) controls.enabled = true;

        elem.style.cursor = 'default';
        setTimeout(() => setCornerHint(null), 2000);
      }
    };

    elem.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      elem.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [renderBoundingBoxesInScene, handleTerritoryClick]);

  // Wheel Gesture Listener for Shift + Scroll continuous smooth scaling
  useEffect(() => {
    const elem = containerRef.current;
    if (!elem) return;

    const handleWheel = (e) => {
      if (!e.shiftKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      const targetReg = hoveredRegion || focusedRegion;

      if (targetReg) {
        const curr = regionScalesRef.current[targetReg] ?? 1.0;
        handleContinuousScale(targetReg, curr + delta);
      } else if (availableRegions.length > 0) {
        availableRegions.forEach((r) => {
          const curr = regionScalesRef.current[r.id] ?? 1.0;
          handleContinuousScale(r.id, curr + delta);
        });
      }
    };

    elem.addEventListener('wheel', handleWheel, { passive: false });
    return () => elem.removeEventListener('wheel', handleWheel);
  }, [hoveredRegion, focusedRegion, availableRegions, handleContinuousScale]);

  return (
    <div className="w-full h-full relative bg-[#030712] overflow-hidden select-none">
      {/* 3D Force Graph WebGL Canvas Host */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Left Floating Controls: Breadcrumbs & Selection Reset */}
      <div className="absolute top-3.5 left-4 z-20 flex items-center gap-2 max-w-[calc(50%-180px)]">
        {currentScope && (
          <div
            className={`flex items-center gap-2 p-1.5 px-3 rounded-xl bg-dark-950/80 text-white font-mono text-xs shadow-xl backdrop-blur-md transition-all ${
              currentScope.startsWith('commit:')
                ? 'border border-purple-500/40 shadow-purple-950/40'
                : 'border border-white/10 shadow-black/40'
            }`}
          >
            <button
              onClick={onGoBackScope}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium text-[11px] transition-all cursor-pointer active:scale-95 ${
                currentScope.startsWith('commit:')
                  ? 'bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/30'
                  : 'bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15'
              }`}
              title="Subir um nível na hierarquia"
            >
              ← Voltar
            </button>
            <div className="h-3.5 w-px bg-white/15 mx-0.5" />
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto max-w-[280px]">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                const isCommitCrumb = crumb.id?.startsWith('commit:');
                const cleanLabel = crumb.label?.replace(/^[🏠📁🌿]\s*/, '') || (idx === 0 ? 'Macro' : crumb.label);

                return (
                  <React.Fragment key={crumb.id || idx}>
                    {idx > 0 && <span className="text-slate-600">/</span>}
                    <button
                      onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(crumb)}
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer truncate max-w-[120px] ${
                        isLast
                          ? isCommitCrumb
                            ? 'text-purple-300 font-semibold bg-purple-500/15 border border-purple-500/30'
                            : 'text-cyan-300 font-semibold bg-cyan-500/15 border border-cyan-500/30'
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

        {/* Clear Selection Button */}
        {selectedNode && (
          <button
            onClick={() => {
              if (onResetAllFilters) onResetAllFilters();
              onSelectNode(null);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-dark-950/80 border border-white/15 text-slate-200 hover:text-white text-xs font-mono font-medium shadow-xl hover:bg-white/10 transition-all backdrop-blur-md cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-slate-400" />
            <span>Desmarcar</span>
          </button>
        )}

        {/* Unpin Fixed Nodes Button */}
        <button
          onClick={handleUnpinAllNodes}
          title="Soltar todas as posições fixadas manualmente por arraste"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-dark-950/80 border border-white/10 text-slate-400 hover:text-slate-200 text-xs font-mono shadow-xl hover:bg-white/10 transition-all backdrop-blur-md cursor-pointer"
        >
          <Move className="w-3 h-3 text-cyan-400" />
          <span className="hidden xl:inline text-[11px]">Soltar Fixações</span>
        </button>
      </div>

      {/* Floating Layer Controls (Top Right) */}
      <div className="absolute top-3.5 right-4 z-20 flex items-center gap-1 p-1 rounded-xl bg-dark-950/80 border border-white/10 text-white font-mono text-xs shadow-2xl backdrop-blur-md">
        {/* Churn Heatmap Toggle */}
        <button
          onClick={() => setShowHeatmap((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
            showHeatmap
              ? 'bg-orange-500/20 text-orange-300 border-orange-500/40 shadow-sm shadow-orange-950/40'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/5'
          }`}
          title="Ativar/Desativar anéis térmicos e auras de Churn em nós de risco"
        >
          <Flame className="w-3.5 h-3.5" />
          <span className="text-[11px]">Calor Churn</span>
        </button>

        {/* Commits Orbitais Toggle */}
        <button
          onClick={toggleCommitsLayer}
          disabled={loadingCommits}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
            showCommits
              ? 'bg-purple-600/25 text-purple-200 border-purple-500/40 shadow-sm shadow-purple-950/40'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/5'
          }`}
          title="Exibir nós orbitais de commits históricos conectados aos nós do prisma 3D"
        >
          <GitCommit className="w-3.5 h-3.5" />
          <span className="text-[11px]">Commits</span>
          {loadingCommits && <span className="animate-spin text-[10px]">⏳</span>}
        </button>

        {/* Co-commits Toggle */}
        <button
          onClick={toggleCoCommitsLayer}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
            showCoCommits
              ? 'bg-indigo-600/25 text-indigo-200 border-indigo-500/40 shadow-sm shadow-indigo-950/40'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-white/5'
          }`}
          title="Exibir arestas de arquivos frequentemente comitados juntos"
        >
          <Zap className="w-3.5 h-3.5" />
          <span className="text-[11px]">Co-commits</span>
        </button>
      </div>

      {/* Guia de Cores, Níveis & Símbolos no Prisma - Positioned at bottom-right above camera dock */}
      <TopologyLegend
        currentScope={currentScope}
        graphData={graphData}
        showHeatmap={showHeatmap}
        position="bottom-right"
      />

      {/* Contextual Node Depth Revelation Pill (Reveals internal structure when a node is selected) */}
      {selectedNode && (
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-2xl bg-dark-950/90 border border-cyan-500/40 shadow-2xl backdrop-blur-xl font-mono text-xs text-white animate-fade-in pointer-events-auto">
          <div className="flex items-center gap-2">
            {(selectedNode.is_container || selectedNode.hierarchy?.has_descendants || (selectedNode.metrics?.files_count > 0) || selectedNode.type === 'structural_component' || selectedNode.id?.startsWith('comp:')) ? (
              <Folder className="w-4 h-4 text-cyan-400" />
            ) : (
              <FileCode className="w-4 h-4 text-slate-400" />
            )}
            <span className="font-semibold text-cyan-200">
              {selectedNode.name || selectedNode.label || selectedNode.id}
            </span>
            {selectedNode.hierarchy?.total_files ? (
              <span className="text-slate-400 text-[11px]">
                • {selectedNode.hierarchy.total_files} arquivos
                {selectedNode.hierarchy.subdirs_count > 0 && ` em ${selectedNode.hierarchy.subdirs_count} subdiretórios`}
              </span>
            ) : selectedNode.metrics?.files_count ? (
              <span className="text-slate-400 text-[11px]">
                • {selectedNode.metrics.files_count} arquivos
              </span>
            ) : null}
          </div>

          {(selectedNode.is_container || selectedNode.hierarchy?.has_descendants || (selectedNode.metrics?.files_count > 0) || selectedNode.type === 'structural_component' || selectedNode.id?.startsWith('comp:') || selectedNode.type === 'file' || selectedNode.id?.startsWith('file:')) && (
            <div className="flex items-center gap-2.5 pl-3 border-l border-white/10">
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                Duplo-clique no nó para entrar
              </span>
              <button
                onClick={() => {
                  if (enterScopeRef.current) enterScopeRef.current(selectedNode.id);
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 hover:border-cyan-400 transition-all cursor-pointer font-sans text-xs font-medium shadow-sm hover:shadow-cyan-500/20"
                title="Mergulhar e explorar a estrutura interna deste elemento"
              >
                <span>Mergulhar</span>
                <Move className="w-3 h-3 rotate-45" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Tensor Spotlight HUD Banner */}
      {activeLens === 'data_flow' && tensorHighlight?.activeEntity && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-dark-950/95 border border-cyan-500/60 text-cyan-200 font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fade-in">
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

      {/* Corner Resize Hint Banner */}
      {cornerHint && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-dark-950/95 border border-cyan-500/50 text-cyan-200 font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in">
          <Sparkles className="w-4 h-4 text-cyan-400 flex-shrink-0 animate-pulse" />
          <span>{cornerHint}</span>
        </div>
      )}

      {/* Layer Notification Toast */}
      {layerNotification && (
        <div className="absolute top-16 right-4 z-30 max-w-sm p-3 rounded-xl bg-dark-950/95 border border-amber-500/40 text-amber-200 text-xs font-mono shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in">
          <Info className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{layerNotification}</span>
        </div>
      )}

      {/* Territorial Legend & Region Filters (Bottom Left) - 100% Dynamic */}
      {!isTerritoriesCollapsed ? (
        <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-dark-950/80 border border-white/10 backdrop-blur-md font-mono text-xs shadow-xl max-w-[calc(100%-240px)] animate-fade-in">
          {/* Collapse Button */}
          <button
            onClick={() => setIsTerritoriesCollapsed(true)}
            title="Minimizar barra de territórios"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors mr-0.5 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleResetToMacro}
            className={`px-2.5 py-1 rounded-xl transition-all text-[11px] font-medium cursor-pointer ${
              !focusedRegion
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
            title="Voltar à Visão Geral Macro (Enquadra todos os prismas)"
          >
            Visão Geral ({graphData?.nodes?.length || 0})
          </button>

          {availableRegions.map((region) => {
            const isFocused = focusedRegion === region.id;
            const currentScale = regionScales[region.id] ?? 1.0;
            return (
              <button
                key={region.id}
                onClick={() => handleTerritoryClick(region.id)}
                onMouseEnter={() => setHoveredRegion(region.id)}
                onMouseLeave={() => setHoveredRegion(null)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl transition-all text-[11px] font-medium border cursor-pointer ${
                  isFocused
                    ? 'bg-cyan-500/20 text-white shadow-sm ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:text-white border-transparent hover:bg-white/5'
                }`}
                style={{
                  borderColor: isFocused ? region.color : undefined
                }}
                title={`Clique para focar e centralizar a câmera no prisma ${region.label} (${region.count} elementos)`}
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{
                    backgroundColor: region.color,
                    boxShadow: `0 0 6px ${region.color}90`
                  }}
                />
                <span>{region.label}</span>
                <span className="text-[10px] opacity-60 font-normal">({region.count})</span>
                {currentScale !== 1.0 && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      handleResetScale(region.id);
                    }}
                    title="Escala customizada. Clique para resetar para 1.0x"
                    className="text-[9px] font-mono px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 ml-0.5"
                  >
                    {currentScale.toFixed(1)}x
                  </span>
                )}
              </button>
            );
          })}

          {hasCustomScales && (
            <button
              onClick={handleResetAllScales}
              title="Resetar escala de todas as caixas territoriais para 1.0x"
              className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-all text-[10px] font-medium cursor-pointer"
            >
              ↺ Resetar
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={() => setIsTerritoriesCollapsed(false)}
          title="Expandir barra de territórios e controle de prismas 3D"
          className="absolute bottom-4 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-dark-950/80 border border-white/10 text-slate-300 hover:text-white backdrop-blur-md font-mono text-xs shadow-xl hover:bg-dark-900 transition-all cursor-pointer group animate-fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#38bdf8]" />
          <span className="text-[11px] font-medium">Territórios</span>
          <span className="text-[10px] text-slate-500 font-mono">({availableRegions.length})</span>
          {hasCustomScales && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Escalas customizadas ativas" />
          )}
          <ChevronUp className="w-3.5 h-3.5 text-slate-500 group-hover:text-white transition-colors ml-0.5" />
        </button>
      )}

      {/* Floating 3D Camera Controls (Bottom Right) */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-xl bg-dark-950/80 border border-white/10 backdrop-blur-md font-mono text-xs shadow-xl">
        {focusedRegion && (
          <button
            onClick={handleResetToMacro}
            title="Sair do prisma e voltar à Visão Geral Macro"
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 transition-all cursor-pointer text-[11px] font-medium animate-fade-in"
          >
            <Maximize2 className="w-3 h-3 text-cyan-300" />
            <span>Visão Geral</span>
          </button>
        )}

        <button
          onClick={handleResetToMacro}
          title="Recentralizar Câmera 3D (Visão Geral Macro)"
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setAutoRotate(!autoRotate)}
          title="Alternar Rotação Cósmica Automática"
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-all cursor-pointer text-[11px] font-medium ${
            autoRotate
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
          }`}
        >
          <RotateCw className={`w-3 h-3 ${autoRotate ? 'animate-spin' : ''}`} />
          <span>{autoRotate ? 'Orbitando' : 'Órbita'}</span>
        </button>

        <button
          onClick={() => setShowParticles(!showParticles)}
          title="Ativar/Desativar Feixes Luminosos de Pontes"
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-all cursor-pointer text-[11px] font-medium ${
            showParticles
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
          }`}
        >
          <Sparkles className="w-3 h-3 text-cyan-400" />
          <span>Feixes</span>
        </button>
      </div>
    </div>
  );
};
