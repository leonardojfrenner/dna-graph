import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import ForceGraph3D from '3d-force-graph';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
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
  ChevronUp,
  Brain,
  Box,
  MessageSquare
} from 'lucide-react';
import { fetchGitSubgraph } from '../services/api';
import { TopologyLegend } from './TopologyLegend';

/**
 * Deterministically generates a vibrant, aesthetically pleasing HSL color from any string.
 */
const stringToColor = (str) => {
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

const resolveColor = (key, customColor = null) => {
  if (customColor) return customColor;
  if (!key) return '#10b981';
  const lower = String(key).toLowerCase();
  return KNOWN_REGION_PALETTE[lower] || stringToColor(key);
};

/**
 * Canonical Single Cognitive Heat Ramp:
 * Transparent -> Deep Violet -> Radiant Magenta -> Hot Orange -> Solar Yellow/White
 * With dedicated spectrums when specific lenses are selected.
 */
const getHeatRampColor = (score, lens = 'all') => {
  if (score === null || score === undefined || score < 30) return null;
  const t = Math.max(0, Math.min(1, (score - 30) / 70));

  if (lens === 'governance') {
    if (t < 0.35) return '#1e3a8a';
    if (t < 0.70) return '#0284c7';
    if (t < 0.90) return '#38bdf8';
    return '#e0f2fe';
  }
  if (lens === 'opacity') {
    if (t < 0.35) return '#581c87';
    if (t < 0.70) return '#9333ea';
    if (t < 0.90) return '#c084fc';
    return '#fdf4ff';
  }
  if (lens === 'git') {
    if (t < 0.30) return '#059669'; // Emerald Warming Activity (30-51)
    if (t < 0.58) return '#d97706'; // Active Churn Amber (51-70)
    if (t < 0.85) return '#e11d48'; // High Fix/Churn Ruby (70-89)
    return '#fde047'; // Incandescent Git Hotspot Core (89-100)
  }

  // Canonical Thermal Ramp (all / resilience)
  if (t < 0.28) return '#6d28d9'; // Deep Violet (30-50)
  if (t < 0.55) return '#db2777'; // Radiant Magenta (50-68)
  if (t < 0.80) return '#ea580c'; // Hot Radiant Orange (68-86)
  if (t < 0.94) return '#f59e0b'; // Electric Amber-Yellow (86-95)
  return '#fef08a'; // White-Hot Solar Core (95-100)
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
  onViewModeChange = null,
  riskFieldData = null,
  showCognitiveRisk = true,
  onToggleCognitiveRisk = null,
  cognitiveLens = 'all',
  onChangeCognitiveLens = null,
  onOpenDialogue = null,
  highlightedDialogueNodes = [],
  selectedGitBranch = null,
  onChangeGitBranch = null,
  onGitSubgraphLoaded = null,
  isDetailsPanelOpen = false,
  onOpenElysCard = null,
  teleportRequest = null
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
  const [showPrisms, setShowPrisms] = useState(true); // Ativo por padrão com estética sutil e discreta
  const showPrismsRef = useRef(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showCommits, setShowCommits] = useState(false);
  const [showCoCommits, setShowCoCommits] = useState(false);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [layerNotification, setLayerNotification] = useState(null);
  const [cornerHint, setCornerHint] = useState(null);
  const [commitsData, setCommitsData] = useState({ commits: [], edges: [], co_commit_edges: [] });

  // 3D Controls & Physics
  const [autoRotate, setAutoRotate] = useState(true);
  const [isActivelyOrbiting, setIsActivelyOrbiting] = useState(true);
  const autoRotateRef = useRef(true);
  const isActivelyOrbitingRef = useRef(true);
  const lastUserInteractionRef = useRef(-10000);
  const lastPointerCoordsRef = useRef({ x: null, y: null });
  const cameraTweenUntilRef = useRef(0);
  const currentOrbitSpeedRef = useRef(0);
  const [showParticles, setShowParticles] = useState(true);
  const [focusedRegion, setFocusedRegion] = useState(null);
  const [isTerritoriesCollapsed, setIsTerritoriesCollapsed] = useState(false);
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [regionScales, setRegionScales] = useState({});
  const [hasPinnedNodes, setHasPinnedNodes] = useState(false);

  // Cognitive Risk Edge Stress Lookup
  const edgeStressMap = useMemo(() => {
    const map = new Map();
    if (!riskFieldData?.edges) return map;
    riskFieldData.edges.forEach((e) => {
      map.set(`${e.source}->${e.target}`, e);
      map.set(`${e.target}->${e.source}`, e);
    });
    return map;
  }, [riskFieldData]);

  // Performance & Decoupling Refs (Prevents disruptive canvas recreation on selection or toggles)
  const regionScalesRef = useRef(regionScales);
  const showHeatmapRef = useRef(showHeatmap);
  const showParticlesRef = useRef(showParticles);
  const activeLensRef = useRef(activeLens);
  const tensorHighlightRef = useRef(tensorHighlight);
  const currentScopeRef = useRef(currentScope);
  const selectedNodeRef = useRef(selectedNode);
  const showCognitiveRiskRef = useRef(showCognitiveRisk);
  const riskFieldDataRef = useRef(riskFieldData);
  const cognitiveLensRef = useRef(cognitiveLens);
  const edgeStressMapRef = useRef(edgeStressMap);
  const highlightedDialogueNodesRef = useRef(new Set(highlightedDialogueNodes || []));
  const connectedNeighborIdsRef = useRef(new Set());

  // Cognitive Risk Heat Field Volumetric Refs
  const gaussianHeatTexRef = useRef(null);
  const floorGlowTexRef = useRef(null);
  const bloomPassRef = useRef(null);
  const heatNebulaeRef = useRef([]);
  const createNodeObjectRef = useRef(null);
  const renderBoundingBoxesInSceneRef = useRef(null);

  // 3D Git Constellation, Inner Subgraphs & Synaptic Beams Refs (Zero Canvas Rebuild)
  const gitConstellationGroupRef = useRef(null);
  const gitInteractiveMeshesRef = useRef([]);
  const gitCommitNodesMapRef = useRef(new Map());
  const gitPhotonsRef = useRef([]);
  const gitCrystalRingsRef = useRef([]);
  const hoveredGitNodeIdRef = useRef(null);
  const [hoveredGitNode, setHoveredGitNode] = useState(null);
  const renderGitConstellationRef = useRef(null);
  const showCommitsRef = useRef(showCommits);
  const showCoCommitsRef = useRef(showCoCommits);
  const commitsDataRef = useRef(commitsData);

  // 3D Selection Mesh Cursor & Click Timing Refs
  const selectionGroupRef = useRef(null);
  const selectionSpriteRef = useRef(null);
  const lastClickTimeRef = useRef(0);
  const lastClickedNodeIdRef = useRef(null);
  const lastCustomMeshClickTimeRef = useRef(0);
  const singleClickTimerRef = useRef(null);

  const hoveredForceNodeRef = useRef(null);

  useEffect(() => {
    regionScalesRef.current = regionScales;
  }, [regionScales]);

  useEffect(() => {
    showCognitiveRiskRef.current = showCognitiveRisk;
    riskFieldDataRef.current = riskFieldData;
    cognitiveLensRef.current = cognitiveLens;
    edgeStressMapRef.current = edgeStressMap;
    if (graphInstanceRef.current) {
      heatNebulaeRef.current = [];
      if (createNodeObjectRef.current) {
        graphInstanceRef.current.nodeThreeObject(createNodeObjectRef.current);
      }
      graphInstanceRef.current.refresh();
      if (renderBoundingBoxesInSceneRef.current) {
        renderBoundingBoxesInSceneRef.current();
      }
      if (renderGitConstellationRef.current) {
        renderGitConstellationRef.current();
      }
    }
  }, [showCognitiveRisk, riskFieldData, cognitiveLens, edgeStressMap]);

  useEffect(() => {
    showCommitsRef.current = showCommits;
    showCoCommitsRef.current = showCoCommits;
    commitsDataRef.current = commitsData;
    if (renderGitConstellationRef.current) {
      renderGitConstellationRef.current();
    }
  }, [showCommits, showCoCommits, commitsData]);

  useEffect(() => {
    showPrismsRef.current = showPrisms;
    if (boxesGroupRef.current) {
      boxesGroupRef.current.visible = showPrisms;
    }
  }, [showPrisms]);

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

  useEffect(() => {
    highlightedDialogueNodesRef.current = new Set(highlightedDialogueNodes || []);
    if (graphInstanceRef.current) {
      graphInstanceRef.current.refresh();
    }
  }, [highlightedDialogueNodes]);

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

    cameraTweenUntilRef.current = performance.now() + duration + 100;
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

    cameraTweenUntilRef.current = performance.now() + duration + 100;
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

    cameraTweenUntilRef.current = performance.now() + duration + 750;
    graph.cameraPosition(targetCamPos, lookAt, duration);
    setTimeout(() => {
      if (graphInstanceRef.current && activeLensRef.current !== 'git') {
        graphInstanceRef.current.zoomToFit(600, 35);
      }
    }, duration + 50);
  }, []);

  // 3b. Panoramic Git Constellation + Prisms Overview (Pulls camera back and elevates lookAt to frame the Git dome)
  const focusOnGitOverview = useCallback((duration = 950) => {
    if (!graphInstanceRef.current) return;
    const graph = graphInstanceRef.current;
    const camera = graph.camera();
    const controls = graph.controls();

    const lookAt = { x: 0, y: 115, z: 0 };
    const curCamPos = camera ? camera.position : new THREE.Vector3(340, 220, 360);
    const curTarget = controls ? controls.target : new THREE.Vector3(0, 0, 0);

    const dir = new THREE.Vector3().subVectors(curCamPos, curTarget);
    if (dir.length() < 1) {
      dir.set(1.05, 0.26, 1.15);
    }
    dir.y = 0.24;
    dir.normalize();

    const gitOverviewDist = 940;
    const targetCamPos = {
      x: lookAt.x + dir.x * gitOverviewDist,
      y: lookAt.y + dir.y * gitOverviewDist,
      z: lookAt.z + dir.z * gitOverviewDist
    };

    cameraTweenUntilRef.current = performance.now() + duration + 150;
    graph.cameraPosition(targetCamPos, lookAt, duration);
  }, []);

  // Territory Selection / Click Handler
  const handleTerritoryClick = useCallback((regId) => {
    if (focusedRegion === regId) {
      setFocusedRegion(null);
      if (activeLensRef.current === 'git') {
        focusOnGitOverview();
      } else {
        focusOnMacro();
      }
    } else {
      setFocusedRegion(regId);
      focusOnPrism(regId);
    }
  }, [focusedRegion, focusOnMacro, focusOnGitOverview, focusOnPrism]);

  const handleResetToMacro = useCallback(() => {
    setFocusedRegion(null);
    if (activeLensRef.current === 'git') {
      focusOnGitOverview();
    } else {
      focusOnMacro();
    }
  }, [focusOnMacro, focusOnGitOverview]);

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
      const zoomFactor = Math.max(0.70, Math.min(2.0, Math.pow(dist / 700, 0.60)));

      sprite.scale.set(
        baseWidth * zoomFactor,
        baseHeight * zoomFactor,
        1
      );

      if (centroid && baseYOffset) {
        sprite.position.y = centroid.y + baseYOffset + (zoomFactor - 1) * 3;
      }

      if (sprite.material) {
        const distAlpha = Math.max(0.55, Math.min(1.0, 1.35 - (dist / 1500)));
        sprite.material.opacity = (isGhost ? 0.35 : 0.92) * distAlpha;
      }
    });

    // 2. Container Nodes Proximity Target Calculation (Smoothly interpolated at 60 FPS in animateConstellations)
    const containerNodes = containerNodesRef.current || [];
    const selId = typeof selectedNodeRef.current === 'string' ? selectedNodeRef.current : selectedNodeRef.current?.id;

    containerNodes.forEach((nodeGroup) => {
      if (!nodeGroup || !nodeGroup.userData) return;
      const { nodeRef } = nodeGroup.userData;
      if (!nodeRef || nodeRef.x === undefined) return;

      const nodeWorldPos = new THREE.Vector3(nodeRef.x, nodeRef.y, nodeRef.z);
      const dist = camPos.distanceTo(nodeWorldPos);
      const isSelected = Boolean(selId && (selId === nodeRef.id || selId === nodeGroup.userData.nodeId));

      // Smooth progressive reveal factor [0..1] based on camera proximity (< 420 units) or selection
      let targetReveal = 0.0;
      if (isSelected) {
        targetReveal = 1.0;
      } else if (dist < 420) {
        const t = Math.max(0, Math.min(1, (420 - dist) / 260));
        // Smoothstep easing for natural organic perception
        targetReveal = t * t * (3 - 2 * t) * 0.88;
      }
      nodeGroup.userData.targetReveal = targetReveal;
    });
  }, []);

  // Billboard Sprite para o Topo do Prisma (Título + Subtítulo Arquitetural da Região - Sutil e Discreto)
  const createHeaderSprite = (box, isGhost = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 640;
    canvas.height = 140;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const title = (box.label || 'Módulo').trim();
    const roleDescription = (box.role_description || '').trim();
    const color = box.color || '#38bdf8';

    // 1. Frosted Glass Pill Backdrop with Luminous White Hairline Border
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.strokeStyle = isGhost ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(16, 12, canvas.width - 32, canvas.height - 24, 28);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Crisp Illuminated White Title
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
    ctx.shadowBlur = 8;
    ctx.font = `600 28px Inter, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = isGhost ? 'rgba(226, 232, 240, 0.70)' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, roleDescription ? 46 : 68);
    ctx.restore();

    // 3. Role Subtitle
    if (roleDescription && !isGhost) {
      ctx.save();
      ctx.font = `500 18px Inter, "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = `${color}ee`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(roleDescription, canvas.width / 2, 94);
      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      depthTest: true, // Proper depth occlusion prevents background box text showing through
      transparent: true,
      opacity: isGhost ? 0.35 : 0.92
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.renderOrder = 999;
    return sprite;
  };

  // Minimalist, Floating Typography Sprite (No heavy neon border boxes)
  const createTextSprite = (text, color = '#ffffff', fontSize = 15, subText = null) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 340;
    canvas.height = 80;

    // Whisper-light translucent capsule with subtle hairline border
    ctx.save();
    ctx.fillStyle = 'rgba(3, 7, 18, 0.52)';
    ctx.strokeStyle = `${color}30`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(22, 12, canvas.width - 44, canvas.height - 24, 20);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp primary label with soft legibility shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 5;
    ctx.font = `600 ${fontSize}px Inter, "JetBrains Mono", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cleanText = text.length > 25 ? text.slice(0, 23) + '…' : text;
    ctx.fillText(cleanText, canvas.width / 2, subText ? 33 : 40);

    if (subText) {
      ctx.font = `500 10.5px "JetBrains Mono", Inter, sans-serif`;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.82;
      ctx.fillText(subText, canvas.width / 2, 52);
    }
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      transparent: true,
      opacity: 0.88
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(16.5, 3.9, 1);
    return sprite;
  };

  // Pure Mathematical Gaussian Splat Texture Generator (exp(-r^2 * 4.8), zero edge/disc artifacts)
  const getGaussianHeatTexture = () => {
    if (gaussianHeatTexRef.current) return gaussianHeatTexRef.current;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const center = size / 2;
    const maxR = size / 2;
    const k = 4.8;
    const eK = Math.exp(-k);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - center) / maxR;
        const dy = (y - center) / maxR;
        const rSq = dx * dx + dy * dy;
        let alpha = 0;
        if (rSq < 1.0) {
          // Strictly smooth exponential decay reaching EXACTLY zero at boundary (no perimeter ring or cliff)
          alpha = Math.max(0, (Math.exp(-rSq * k) - eK) / (1.0 - eK));
        }
        const idx = (y * size + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.floor(alpha * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    gaussianHeatTexRef.current = tex;
    return tex;
  };

  // Radial Falloff Foundation Floor Glow Texture Generator
  const getRadialFloorTexture = () => {
    if (floorGlowTexRef.current) return floorGlowTexRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.15)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    floorGlowTexRef.current = tex;
    return tex;
  };

  // Resilient multi-key risk resolver for both macro components and micro file nodes
  const resolveRiskInfo = (node) => {
    if (!showCognitiveRiskRef.current || !riskFieldDataRef.current?.nodes || !node) return null;
    const lookupId = node.id || '';
    const rawId = lookupId.replace('comp:', '').replace('file:', '');
    return (
      riskFieldDataRef.current.nodes[lookupId] ||
      riskFieldDataRef.current.nodes[`comp:${rawId}`] ||
      riskFieldDataRef.current.nodes[`file:${rawId}`] ||
      riskFieldDataRef.current.nodes[rawId] ||
      (node.file_path && (
        riskFieldDataRef.current.nodes[node.file_path] ||
        riskFieldDataRef.current.nodes[`file:${node.file_path}`]
      ))
    ) || null;
  };

  // Volumetric Radiative Heat Nebula Builder (Visible atmospheric thermal halo + crisp point-of-attention)
  const buildHeatNebula = (group, node, riskInfo, radius, hasDescendants) => {
    // 1. Strict Cognitive Risk Threshold (No glow below threshold 30)
    if (!riskInfo || riskInfo.total_risk < 30) return;

    const heatScore = riskInfo.total_risk;
    const heatColorHex = getHeatRampColor(heatScore, cognitiveLensRef.current) || '#ea580c';
    const heatColor = new THREE.Color(heatColorHex);

    // Normalized progression over [30, 100]
    const u = Math.max(0, Math.min(1, (heatScore - 30) / 70));

    // 2. Pure Gaussian Heat Cloud Sprite (exp(-r^2 * 4.8), zero edge/disc artifact)
    // Sized so the thermal "mancha" has real, visible presence in 3D space,
    // creating a rich glowing atmosphere around hot nodes without obscuring adjacent nodes.
    const cloudDiameter = hasDescendants
      ? Math.max(48, 44 + Math.pow(u, 1.25) * 62) // ~48 to 106 units
      : Math.max(36, 32 + Math.pow(u, 1.25) * 48); // ~36 to 80 units

    // Rich, luminous opacity that clearly conveys the volumetric thermal atmosphere
    const cloudOpacity = Math.min(0.75, 0.35 + Math.pow(u, 1.15) * 0.38);

    const cloudMat = new THREE.SpriteMaterial({
      map: getGaussianHeatTexture(),
      color: heatColor,
      transparent: true,
      opacity: cloudOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const cloudSprite = new THREE.Sprite(cloudMat);
    cloudSprite.scale.set(cloudDiameter, cloudDiameter, 1.0);
    group.add(cloudSprite);

    // 3. Radiant Nucleus inside the node (keeps node structure crisp, avoids solid opaque blinding ball)
    const innerNucleusRadius = radius * 0.88;
    const innerNucleusGeo = new THREE.SphereGeometry(innerNucleusRadius, 16, 16);
    const innerNucleusMat = new THREE.MeshBasicMaterial({
      color: heatColor,
      transparent: true,
      opacity: 0.55 + u * 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const innerNucleusMesh = new THREE.Mesh(innerNucleusGeo, innerNucleusMat);
    group.add(innerNucleusMesh);

    // 4. Subtle Outer Focus Rim (pulsing thin halo around high-risk nodes)
    if (heatScore >= 75) {
      const rimGeo = new THREE.RingGeometry(radius * 1.1, radius * 1.28, 28);
      const rimMat = new THREE.MeshBasicMaterial({
        color: heatColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.40 + u * 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.rotation.x = Math.PI / 2;
      group.add(rimMesh);
    }

    // 5. Register for 60 FPS breathing pulse:
    // - In 'git' lens: pulse ONLY nodes warming up (trend > 0 and heatScore >= 30)
    // - In other lenses: pulse ONLY epicenters (heatScore >= 85)
    const isGitLens = cognitiveLensRef.current === 'git';
    const nodeTrend = riskInfo?.trend ?? node.trend ?? node.metadata?.trend ?? 0;
    const shouldPulse = isGitLens
      ? (nodeTrend > 0 && heatScore >= 30)
      : (heatScore >= 85);

    if (shouldPulse) {
      let nodeHash = 0;
      const idStr = String(node.id || '');
      for (let i = 0; i < idStr.length; i++) {
        nodeHash = (nodeHash * 31 + idStr.charCodeAt(i)) & 0xffffffff;
      }
      heatNebulaeRef.current.push({
        nodeId: node.id,
        sprite: cloudSprite,
        heatScore,
        shouldPulse: true,
        isGitTrendPulse: isGitLens && nodeTrend > 0,
        baseScale: cloudDiameter,
        hash: (Math.abs(nodeHash) % 1000) / 100
      });
    }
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

    // Cognitive Risk Field & Gravitational Radiative Stains Lookup
    const riskInfo = resolveRiskInfo(node);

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

    const heatScore = riskInfo?.total_risk || 0;
    const isHeatActive = Boolean(showCognitiveRiskRef.current);
    const isGitLens = cognitiveLensRef.current === 'git';
    const fixRatio = riskInfo?.fix_ratio ?? node.fix_ratio ?? node.metadata?.fix_ratio ?? null;
    const nodeTrend = riskInfo?.trend ?? node.trend ?? node.metadata?.trend ?? null;
    const heatRampColor = getHeatRampColor(heatScore, cognitiveLensRef.current);

    let baseColor = node.region_color || resolveColor(node.region || node.type);

    if (isHeatActive) {
      if (heatScore >= 30 && heatRampColor) {
        baseColor = heatRampColor; // Vibrant single-ramp heat color
      } else {
        baseColor = '#475569'; // Dessaturação total dos nós frios: Slate-600 elegante
      }
    } else if (node.is_unclassified) {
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

    const isInDialogueHighlight = highlightedDialogueNodesRef.current?.size > 0 && (
      highlightedDialogueNodesRef.current.has(node.id) ||
      (node.file_path && (
        highlightedDialogueNodesRef.current.has(node.file_path) ||
        highlightedDialogueNodesRef.current.has(`file:${node.file_path}`)
      )) ||
      (node.id.startsWith('file:') && highlightedDialogueNodesRef.current.has(node.id.replace('file:', '')))
    );

    if (isInDialogueHighlight) {
      baseColor = '#10b981'; // Vibrant emerald spotlight for dialogue context
    }

    const radius = isFocalCommit
      ? 3.4
      : hasDescendants
        ? 3.0
        : isStructural
          ? 2.6
          : (isTensorActive && isInTensorFlow)
            ? 2.3
            : isCommit
              ? 2.3
              : isAtomic
                ? 1.35
                : isBridge
                  ? 1.5
                  : 1.65;

    const nodeOpacity = shouldGhostTensor
      ? 0.08
      : (isHeatActive && heatScore < 30)
        ? 0.45 // Cold nodes recede into the dark canvas
        : 1.0;

    let nodeEmissive = shouldGhostTensor
      ? 0.04
      : (isHeatActive && heatScore >= 30)
        ? Math.min(1.0, 0.35 + (heatScore / 100) * 0.55) // Rich vibrant heat radiance without color blowout
        : (isHeatActive && heatScore < 30)
          ? 0.05 // Faint emissive for cold desaturated nodes
          : (isTensorActive && isInTensorFlow)
            ? 1.65
            : isFocalCommit
              ? 1.15
              : isHotspot
                ? 0.85
                : isCommit
                  ? 0.75
                  : isAtomic
                    ? 0.5
                    : 0.4;

    if (isGitLens && nodeTrend !== null && nodeTrend < 0) {
      nodeEmissive = Math.max(0.03, nodeEmissive * 0.42);
    }

    if (isInDialogueHighlight) {
      nodeEmissive = 1.65;
    }

    // Bugfix Ring Helper (fix_ratio >= 0.25) - coexists with Cognitive Risk Heat Field
    const addFixRatioRing = (targetGroup, baseR) => {
      if (fixRatio === null || fixRatio === undefined || fixRatio < 0.25) return;
      const clampedFix = Math.min(1.0, Math.max(0.25, Number(fixRatio)));
      const ringThickness = 0.16 + clampedFix * 0.32;
      const innerR = baseR + 0.52;
      const outerR = innerR + ringThickness;
      const fixColor = clampedFix >= 0.5 ? '#f43f5e' : '#f59e0b';
      const fixRingGeo = new THREE.RingGeometry(innerR, outerR, 44);
      const fixRingMat = new THREE.MeshBasicMaterial({
        color: fixColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: Math.min(0.85, 0.32 + clampedFix * 0.45),
        depthWrite: false
      });
      const fixRingMesh = new THREE.Mesh(fixRingGeo, fixRingMat);
      fixRingMesh.rotation.x = Math.PI / 2.35;
      fixRingMesh.rotation.z = Math.PI / 8;
      targetGroup.add(fixRingMesh);
    };

    // Node Visual Representation
    if (hasDescendants) {
      // 1. Illuminated Translucent Containment Membrane with White Internal Glow
      const shellGeo = new THREE.SphereGeometry(radius, 28, 28);
      const shellMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: baseColor,
        emissiveIntensity: 0.35,
        roughness: 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: shouldGhostTensor ? 0.04 : 0.18,
        depthWrite: false,
        side: THREE.BackSide
      });
      const shellMesh = new THREE.Mesh(shellGeo, shellMat);
      group.add(shellMesh);

      // Volumetric Radiative Heat Stain & Glowing Nebula for hot container modules
      buildHeatNebula(group, node, riskInfo, radius, true);

      // 2. Refined Central Anchor Point
      const coreGeo = new THREE.SphereGeometry(0.62, 16, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: baseColor,
        emissiveIntensity: shouldGhostTensor ? 0.12 : 1.15,
        roughness: 0.15,
        metalness: 0.3
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      group.add(coreMesh);

      // 3. True Living Inner Subgraph (Miniature interconnected network inside the macro node)
      const innerConstellation = new THREE.Group();
      const innerEdgeMaterials = [];

      const subdirsSample = node.hierarchy?.subdirs_sample || [];
      const filesSample = node.hierarchy?.files_sample || [];

      let itemsCount = 5;
      if (subdirsSample.length > 0) {
        itemsCount = Math.min(7, Math.max(4, subdirsSample.length));
      } else if (filesSample.length > 0) {
        itemsCount = Math.min(7, Math.max(4, filesSample.length));
      } else if (totalFiles > 0) {
        itemsCount = Math.min(8, Math.max(4, Math.ceil(totalFiles / 3)));
      }

      const orbitalRadius = 1.85;
      const microPositions = [];
      const microColors = [];

      for (let idx = 0; idx < itemsCount; idx++) {
        // Golden angle 3D Fibonacci distribution for balanced organic inner topology
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        const yNorm = 1 - (idx / Math.max(1, itemsCount - 1)) * 1.65; // -0.65 to +1.0
        const rHoriz = Math.sqrt(Math.max(0.15, 1 - yNorm * yNorm));
        const theta = goldenAngle * idx + (idx % 2 === 0 ? 0.2 : -0.2);
        const rScale = orbitalRadius * (0.78 + (idx % 3) * 0.12);

        const ix = rScale * rHoriz * Math.cos(theta);
        const iy = rScale * yNorm * 0.85;
        const iz = rScale * rHoriz * Math.sin(theta);

        const posVec = new THREE.Vector3(ix, iy, iz);
        microPositions.push(posVec);

        // Delicate micro-node sphere
        const mGeo = new THREE.SphereGeometry(0.28, 12, 12);
        const isSubdir = subdirsSample.length > 0 ? idx < subdirsSample.length : idx % 2 === 0;
        const mColor = isHeatActive
          ? (heatScore >= 30 ? baseColor : '#475569')
          : (isSubdir ? '#38bdf8' : (baseColor || '#10b981'));
        microColors.push(mColor);

        const mEmissive = isHeatActive
          ? (heatScore >= 30 ? 0.95 : 0.05)
          : (shouldGhostTensor ? 0.12 : 1.15);
        const mMat = new THREE.MeshStandardMaterial({
          color: mColor,
          emissive: mColor,
          emissiveIntensity: mEmissive,
          roughness: 0.2
        });
        const microSphere = new THREE.Mesh(mGeo, mMat);
        microSphere.position.copy(posVec);
        innerConstellation.add(microSphere);

        // Radial filament from central anchor to micro-node
        const fiberGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          posVec
        ]);
        const baseEdgeOpacity = isHeatActive
          ? (heatScore >= 30 ? 0.26 : 0.08)
          : (shouldGhostTensor ? 0.04 : 0.22);
        const fiberMat = new THREE.LineBasicMaterial({
          color: mColor,
          transparent: true,
          opacity: baseEdgeOpacity
        });
        innerEdgeMaterials.push(fiberMat);
        const fiberLine = new THREE.Line(fiberGeo, fiberMat);
        innerConstellation.add(fiberLine);
      }

      // Inter-micro-node edges: connects the internal points to each other so it visibly forms a Subgraph!
      for (let idx = 0; idx < itemsCount; idx++) {
        const nextIdx = (idx + 1) % itemsCount;
        const peerGeo = new THREE.BufferGeometry().setFromPoints([
          microPositions[idx],
          microPositions[nextIdx]
        ]);
        const peerMat = new THREE.LineBasicMaterial({
          color: microColors[idx],
          transparent: true,
          opacity: shouldGhostTensor ? 0.04 : 0.28
        });
        innerEdgeMaterials.push(peerMat);
        innerConstellation.add(new THREE.Line(peerGeo, peerMat));

        // Cross-link for richer internal graph topology
        if (itemsCount >= 4 && idx % 2 === 0) {
          const crossIdx = (idx + 2) % itemsCount;
          const crossGeo = new THREE.BufferGeometry().setFromPoints([
            microPositions[idx],
            microPositions[crossIdx]
          ]);
          const crossMat = new THREE.LineBasicMaterial({
            color: '#38bdf8',
            transparent: true,
            opacity: shouldGhostTensor ? 0.03 : 0.18
          });
          innerEdgeMaterials.push(crossMat);
          innerConstellation.add(new THREE.Line(crossGeo, crossMat));
        }
      }

      // Start at compact restful scale (blooms smoothly when camera approaches or node is selected)
      innerConstellation.scale.set(0.84, 0.84, 0.84);
      group.add(innerConstellation);

      // Git Fix Ratio Ring (coexists with Heat Field)
      addFixRatioRing(group, radius);

      // Single Hairline Orbital Filament with Frosted White-Tinted Elegance
      let orbitRingMat = null;
      if (!isHeatActive) {
        const ring1Geo = new THREE.RingGeometry(radius + 0.32, radius + 0.44, 48);
        orbitRingMat = new THREE.MeshBasicMaterial({
          color: '#f8fafc',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: shouldGhostTensor ? 0.05 : 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const ring1 = new THREE.Mesh(ring1Geo, orbitRingMat);
        ring1.rotation.x = Math.PI / 2.15;
        group.add(ring1);

        if (isInDialogueHighlight) {
          const diaRingGeo = new THREE.RingGeometry(radius + 0.65, radius + 0.88, 48);
          const diaRingMat = new THREE.MeshBasicMaterial({
            color: '#10b981',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85
          });
          const diaRing = new THREE.Mesh(diaRingGeo, diaRingMat);
          diaRing.rotation.x = Math.PI / 2;
          group.add(diaRing);
        }
      }

      // Individual deterministic orbital animation speeds based on node id (calm, organic motion)
      let hash = 0;
      const idStr = String(node.id || '');
      for (let i = 0; i < idStr.length; i++) hash = ((hash << 5) - hash) + idStr.charCodeAt(i);
      const speedY = 0.0045 + (Math.abs(hash) % 6) * 0.0006;
      const speedX = 0.002 + (Math.abs(hash >> 2) % 5) * 0.0004;
      const speedZ = ((hash % 2 === 0 ? 1 : -1)) * (0.0012 + (Math.abs(hash >> 3) % 4) * 0.0003);

      // Register in containerNodesRef for proximity LOD & 60 FPS progressive reveal lerp
      group.userData = {
        isContainerNode: true,
        nodeId: node.id,
        nodeRef: node,
        shellMesh,
        shellMat,
        coreMesh,
        coreMat,
        innerConstellation,
        innerEdgeMaterials,
        orbitRingMat,
        baseRadius: radius,
        baseEmissive: shouldGhostTensor ? 0.12 : 1.15,
        baseOpacity: shouldGhostTensor ? 0.04 : 0.18,
        currentReveal: 0,
        targetReveal: 0,
        speedY,
        speedX,
        speedZ
      };
      containerNodesRef.current = containerNodesRef.current.filter((g) => g?.userData?.nodeId !== node.id);
      containerNodesRef.current.push(group);
    } else {
      const isCognitiveConcept = node.is_cognitive || node.type === 'architectural_concept' || node.type === 'business_rule';
      if (isCognitiveConcept) {
        const isArch = node.node_category === 'architectural_concept' || node.type === 'architectural_concept';
        const cogColor = isArch ? '#c084fc' : '#f59e0b';
        const octGeo = new THREE.OctahedronGeometry(radius * 1.15, 0);
        const octMat = new THREE.MeshStandardMaterial({
          color: cogColor,
          emissive: cogColor,
          emissiveIntensity: 0.85,
          roughness: 0.15,
          metalness: 0.65,
          transparent: true,
          opacity: 0.92
        });
        const octMesh = new THREE.Mesh(octGeo, octMat);
        group.add(octMesh);
        group.userData = {
          nodeId: node.id,
          nodeRef: node,
          leafMat: octMat,
          baseEmissive: 0.85,
          baseOpacity: 0.92
        };
        containerNodesRef.current = containerNodesRef.current.filter((g) => g?.userData?.nodeId !== node.id);
        containerNodesRef.current.push(group);
      } else if (isCommit) {
        // Sleek Octahedral Crystal for Commit Nodes
        const isFixCommit = Boolean(node.is_fix || node.metadata?.is_fix);
        const commitCoreColor = isFixCommit ? '#f43f5e' : '#a855f7';
        const octGeo = new THREE.OctahedronGeometry(radius * 1.2, 0);
        const octMat = new THREE.MeshStandardMaterial({
          color: commitCoreColor,
          emissive: commitCoreColor,
          emissiveIntensity: isFocalCommit ? 1.25 : 0.95,
          roughness: 0.15,
          metalness: 0.7,
          transparent: true,
          opacity: 0.94
        });
        const octMesh = new THREE.Mesh(octGeo, octMat);
        group.add(octMesh);
        group.userData = {
          nodeId: node.id,
          nodeRef: node,
          leafMat: octMat,
          baseEmissive: isFocalCommit ? 1.25 : 0.95,
          baseOpacity: 0.94
        };
        containerNodesRef.current = containerNodesRef.current.filter((g) => g?.userData?.nodeId !== node.id);
        containerNodesRef.current.push(group);
      } else {
        // Clean Luminous Sphere for Leaf Entities (files, atomic functions/classes)
        const sphereGeo = new THREE.SphereGeometry(radius, 20, 20);
        const sphereMat = new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: nodeEmissive,
          roughness: 0.22,
          metalness: (isTensorActive && isInTensorFlow) ? 0.45 : isAtomic ? 0.35 : 0.25,
          transparent: true,
          opacity: nodeOpacity
        });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        group.add(sphere);
        group.userData = {
          nodeId: node.id,
          nodeRef: node,
          leafMat: sphereMat,
          baseEmissive: nodeEmissive,
          baseOpacity: nodeOpacity
        };
        containerNodesRef.current = containerNodesRef.current.filter((g) => g?.userData?.nodeId !== node.id);
        containerNodesRef.current.push(group);
      }

      // Volumetric Radiative Heat Stain & Glowing Nebula for hot leaf entities
      if (!shouldGhostTensor) {
        buildHeatNebula(group, node, riskInfo, radius, false);
        addFixRatioRing(group, radius);
      }

      // If Ghosted by Spotlight, return minimalist node
      if (shouldGhostTensor) {
        return group;
      }

      // Subtle Hairline Rings for Special Leaf Entities (no duplicate wireframes or double halos)
      if (isInDialogueHighlight) {
        const ringGeo = new THREE.RingGeometry(radius + 0.45, radius + 0.72, 36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#10b981',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      } else if (isTensorActive && isInTensorFlow) {
        const ringGeo = new THREE.RingGeometry(radius + 0.4, radius + 0.65, 36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      } else if (isCommit) {
        const ring1Geo = new THREE.RingGeometry(radius + 0.45, radius + 0.65, 36);
        const ring1Mat = new THREE.MeshBasicMaterial({
          color: '#c084fc',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75
        });
        const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
        ring1.rotation.x = Math.PI / 2;
        group.add(ring1);
      } else if (isHotspot) {
        const ringGeo = new THREE.RingGeometry(radius + 0.35, radius + 0.52, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#fca5a5',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.68
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      }
    }

    // Label Sprite - Clean, concise, and proportional to the refined radii
    const labelText = node.label || node.name || node.id;
    let labelSprite = null;

    if (isTensorActive && isInTensorFlow) {
      labelSprite = createTextSprite(
        labelText,
        '#22d3ee',
        14,
        `Fluxo: ${tensorHighlightRef.current.activeEntity}`
      );
      labelSprite.position.set(0, -radius - 2.4, 0);
      group.add(labelSprite);
    } else if (isFocalCommit) {
      const shortH = node.metadata?.short_hash || labelText;
      const author = node.metadata?.author_name || '';
      const filesCount = node.metadata?.files_changed_count || '';
      const subline = [author, filesCount ? `${filesCount} arqs` : ''].filter(Boolean).join(' • ');

      labelSprite = createTextSprite(
        `Commit ${shortH}`,
        '#c084fc',
        14,
        subline
      );
      labelSprite.position.set(0, -radius - 2.8, 0);
      group.add(labelSprite);
    } else if (hasDescendants || isStructural) {
      const subLabel = totalFiles > 0
        ? `${totalFiles} arqs${subdirsCount > 0 ? ` • ${subdirsCount} subpastas` : ''}`
        : (node.region_label || '');
      labelSprite = createTextSprite(labelText, baseColor, 14, subLabel);
      labelSprite.position.set(0, -radius - 2.6, 0);
      group.add(labelSprite);
    } else if (isHotspot) {
      labelSprite = createTextSprite(labelText, '#ef4444', 13, 'Ponto Quente');
      labelSprite.position.set(0, -radius - 2.3, 0);
      group.add(labelSprite);
    }

    if (labelSprite && group.userData) {
      group.userData.labelSprite = labelSprite;
    }

    return group;
  }, []);
  createNodeObjectRef.current = createNodeObject;

  // Load Git Subgraph for a specific branch (or default HEAD branch)
  const loadGitSubgraphData = useCallback(async (branchToLoad = null) => {
    if (!graphData?.nodes || graphData.nodes.length === 0) return;
    const visiblePaths = graphData.nodes.map((n) => n.id);
    setLoadingCommits(true);
    try {
      const subgraph = await fetchGitSubgraph(databaseId, visiblePaths, 4, 18, branchToLoad);
      if (subgraph) {
        setCommitsData(subgraph);
        setShowCommits(Boolean(subgraph.commits && subgraph.commits.length > 0));
        if (onGitSubgraphLoaded) {
          onGitSubgraphLoaded({
            branch: subgraph.branch || branchToLoad || subgraph.current_branch,
            current_branch: subgraph.current_branch,
            branches: subgraph.branches || [],
            commits: subgraph.commits || []
          });
        }
        if (!branchToLoad && subgraph.current_branch && onChangeGitBranch && !selectedGitBranch) {
          onChangeGitBranch(subgraph.current_branch);
        }
      }
    } catch (err) {
      setLayerNotification('Erro ao carregar grafos do Git.');
      setTimeout(() => setLayerNotification(null), 3500);
    } finally {
      setLoadingCommits(false);
    }
  }, [graphData, databaseId, onGitSubgraphLoaded, onChangeGitBranch, selectedGitBranch]);

  // Toggle Commits Constellation Layer (Non-destructive 3D scene overlay)
  const toggleCommitsLayer = useCallback(async () => {
    if (showCommits) {
      setShowCommits(false);
      return;
    }
    if (commitsData.commits && commitsData.commits.length > 0) {
      setShowCommits(true);
      return;
    }
    await loadGitSubgraphData(selectedGitBranch);
  }, [showCommits, commitsData.commits, loadGitSubgraphData, selectedGitBranch]);

  // Auto-activate Git Constellation & Zoom Out Camera when 'git' mode is selected (and reload on branch change)
  const prevActiveLensRef = useRef(activeLens);
  const lastLoadedBranchRef = useRef(undefined);

  useEffect(() => {
    const isEnteringGit = activeLens === 'git' && prevActiveLensRef.current !== 'git';
    const isLeavingGit = activeLens !== 'git' && prevActiveLensRef.current === 'git';
    prevActiveLensRef.current = activeLens;

    if (activeLens === 'git' && graphData?.nodes?.length > 0) {
      setShowCommits(true);
      if (isEnteringGit) {
        // Pull camera back and elevate lookAt so the entire Git commit graph + prisms are visible
        setTimeout(() => {
          focusOnGitOverview(950);
        }, 60);
      }
      if (
        !commitsData.commits ||
        commitsData.commits.length === 0 ||
        lastLoadedBranchRef.current !== selectedGitBranch
      ) {
        lastLoadedBranchRef.current = selectedGitBranch;
        loadGitSubgraphData(selectedGitBranch);
      }
    } else if (isLeavingGit) {
      setShowCommits(false);
      setShowCoCommits(false);
      if (!selectedNodeRef.current) {
        focusOnMacro(850);
      }
    }
  }, [activeLens, selectedGitBranch, graphData, commitsData.commits, loadGitSubgraphData, focusOnGitOverview, focusOnMacro]);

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
    boxesGroup.visible = Boolean(showPrismsRef.current);
    boxesGroupRef.current = boxesGroup;
    cornerHandlesRef.current = [];
    headerSpritesRef.current = [];
    levelSpritesRef.current = [];

    const rawBoxes = graphData?.bounding_boxes || [];
    const currentScales = overrideScales || regionScalesRef.current;

    // Spatial deduplication: strictly prevent two prisms from occupying the same 3D space
    const seenCentroids = [];
    const dedupedBoxes = [];
    const sortedBoxes = [...rawBoxes].sort((a, b) => (a.is_ghost ? 1 : 0) - (b.is_ghost ? 1 : 0));
    sortedBoxes.forEach((box) => {
      const C = box.centroid || { x: 0, y: 0, z: 0 };
      const isCollision = seenCentroids.some((sc) => {
        const dx = C.x - sc.x;
        const dy = C.y - sc.y;
        const dz = C.z - sc.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz) < 60;
      });
      if (!isCollision) {
        dedupedBoxes.push(box);
        seenCentroids.push(C);
      }
    });

    dedupedBoxes.forEach((box) => {
      const isGhost = Boolean(box.is_ghost);
      const selNode = selectedNodeRef.current;
      const selRegion = selNode ? (selNode.region_id || selNode.region || (typeof selNode === 'object' && selNode.metadata?.region)) : null;
      const isNodeInThisBox = Boolean(selRegion && (box.id === selRegion || box.label === selRegion));
      const isFocused = focusedRegion === box.id || (!focusedRegion && isNodeInThisBox);
      const hasFocus = Boolean(focusedRegion || selRegion);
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
      const tintedWhite = new THREE.Color(boxColor).lerp(new THREE.Color('#ffffff'), 0.65);

      // 1. Internal Illumination Glass Prism Volume (Frosted architectural glass lit from within)
      const boxGeo = new THREE.BoxGeometry(W, H, D);
      const glassMat = new THREE.MeshBasicMaterial({
        color: tintedWhite,
        transparent: true,
        opacity: isFocused ? 0.048 : (hasFocus ? 0.008 : (isGhost ? 0.006 : 0.024)),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.BackSide
      });
      const glassVolume = new THREE.Mesh(boxGeo, glassMat);
      glassVolume.position.set(C.x, C.y, C.z);
      territoryGroup.add(glassVolume);

      // 2. Crisp Luminous White Outer Contour (Elegant white architectural outline)
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      const whiteContourMat = new THREE.LineBasicMaterial({
        color: isFocused ? '#ffffff' : '#f8fafc',
        transparent: true,
        opacity: isFocused ? 0.72 : (hasFocus ? 0.12 : (isGhost ? 0.10 : 0.36)),
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const whiteWireframe = new THREE.LineSegments(edgesGeo, whiteContourMat);
      whiteWireframe.position.set(C.x, C.y, C.z);
      territoryGroup.add(whiteWireframe);

      // 2b. Subtle Inner Colored Rim Light (Creates the optical illusion of internal edge backlighting)
      if (!isGhost) {
        const innerRimMat = new THREE.LineBasicMaterial({
          color: boxColor,
          transparent: true,
          opacity: isFocused ? 0.48 : (hasFocus ? 0.08 : 0.22),
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const innerRimWire = new THREE.LineSegments(edgesGeo, innerRimMat);
        innerRimWire.position.set(C.x, C.y, C.z);
        innerRimWire.scale.set(0.992, 0.992, 0.992);
        territoryGroup.add(innerRimWire);
      }

      // 3. Top Header Label (Frosted floating territorial pill above prism)
      const headerSprite = createHeaderSprite(box, isGhost);

      const baseWidth = Math.max(85, Math.min(145, W * 0.32));
      const baseHeight = baseWidth * (140 / 640);
      const baseYOffset = hh + (baseHeight / 2) + 5;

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

      // 4. Internal Floor & Ceiling Uplight + Frosted Blueprint Grid
      if (!isGhost) {
        const baseY = C.y - hh;
        const topY = C.y + hh;
        const gridHelper = new THREE.GridHelper(Math.max(W, D), 4, '#f8fafc', boxColor);
        gridHelper.position.set(C.x, baseY, C.z);
        if (gridHelper.material) {
          gridHelper.material.transparent = true;
          gridHelper.material.opacity = isFocused ? 0.16 : (hasFocus ? 0.04 : 0.09);
          gridHelper.material.blending = THREE.AdditiveBlending;
          gridHelper.material.depthWrite = false;
        }
        territoryGroup.add(gridHelper);

        // Soft radial internal uplight on prism floor and ceiling
        const floorTex = getRadialFloorTexture();
        if (floorTex) {
          const glowPlaneGeo = new THREE.PlaneGeometry(W * 0.92, D * 0.92);
          const floorGlowMat = new THREE.MeshBasicMaterial({
            map: floorTex,
            color: tintedWhite,
            transparent: true,
            opacity: isFocused ? 0.22 : (hasFocus ? 0.05 : 0.13),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const floorGlowMesh = new THREE.Mesh(glowPlaneGeo, floorGlowMat);
          floorGlowMesh.rotation.x = -Math.PI / 2;
          floorGlowMesh.position.set(C.x, baseY + 0.4, C.z);
          territoryGroup.add(floorGlowMesh);

          const ceilingGlowMat = new THREE.MeshBasicMaterial({
            map: floorTex,
            color: '#ffffff',
            transparent: true,
            opacity: isFocused ? 0.14 : (hasFocus ? 0.03 : 0.08),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const ceilingGlowMesh = new THREE.Mesh(glowPlaneGeo, ceilingGlowMat);
          ceilingGlowMesh.rotation.x = -Math.PI / 2;
          ceilingGlowMesh.position.set(C.x, topY - 0.4, C.z);
          territoryGroup.add(ceilingGlowMesh);
        }
      }

      boxesGroup.add(territoryGroup);
    });

    scene.add(boxesGroup);
    updateSpritesLOD();
  }, [graphData, focusedRegion, updateSpritesLOD]);
  renderBoundingBoxesInSceneRef.current = renderBoundingBoxesInScene;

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

  // Render 3D Git Constellation (Chrono-Arc + Inner Holographic Subgraphs + Synaptic Curved Beams + Hidden Couplings)
  const renderGitConstellationInScene = useCallback(() => {
    const graph = graphInstanceRef.current;
    if (!graph) return;
    const scene = graph.scene();
    if (!scene) return;

    // 1. Clean previous constellation group without touching ForceGraph3D nodes
    if (gitConstellationGroupRef.current) {
      gitConstellationGroupRef.current.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else {
            if (obj.material.map) obj.material.map.dispose();
            obj.material.dispose();
          }
        }
      });
      scene.remove(gitConstellationGroupRef.current);
      gitConstellationGroupRef.current.clear();
      gitConstellationGroupRef.current = null;
    }
    gitInteractiveMeshesRef.current = [];
    gitPhotonsRef.current = [];
    gitCrystalRingsRef.current = [];

    const shouldShowConstellation = Boolean(showCommitsRef.current);
    const shouldShowHiddenCoupling = Boolean(showCoCommitsRef.current);

    if (!shouldShowConstellation && !shouldShowHiddenCoupling) {
      return;
    }

    const currentGraphData = graph.graphData();
    const nodes = currentGraphData.nodes || [];
    if (nodes.length === 0) return;

    const constellationGroup = new THREE.Group();
    constellationGroup.name = 'git_constellation_group';
    gitConstellationGroupRef.current = constellationGroup;

    // 2. Build node lookup map & spatial bounds
    const nodeMap = new Map();
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    nodes.forEach((n) => {
      if (n.x !== undefined && n.y !== undefined && n.z !== undefined) {
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
        if (n.z < minZ) minZ = n.z;
        if (n.z > maxZ) maxZ = n.z;
      }
      nodeMap.set(n.id, n);
      const cleanId = n.id.replace('file:', '').replace('comp:', '');
      nodeMap.set(cleanId, n);
      nodeMap.set(`file:${cleanId}`, n);
      nodeMap.set(`comp:${cleanId}`, n);
      if (n.file_path) {
        nodeMap.set(n.file_path, n);
        nodeMap.set(`file:${n.file_path}`, n);
      }
    });

    const rawBoxes = graphData?.bounding_boxes || [];
    rawBoxes.forEach((b) => {
      const C = b.centroid || { x: 0, y: 0, z: 0 };
      const H = b.dimensions?.height || 360;
      const topY = C.y + H / 2;
      if (topY > maxY) maxY = topY;
    });

    if (!isFinite(minX)) { minX = -200; maxX = 200; minY = -100; maxY = 180; minZ = -200; maxZ = 200; }
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;
    const domeBaseY = Math.max(maxY, 160) + 195;

    // Active spotlight check (supports both locked selected commit/node AND hovered preview simultaneously)
    const lockedSelectedId = (typeof selectedNodeRef.current === 'string' ? selectedNodeRef.current : selectedNodeRef.current?.id) || null;
    const hoveredId = hoveredGitNodeIdRef.current || null;
    const rawSelId = hoveredId || lockedSelectedId || null;

    const activeCommitIds = new Set();
    if (lockedSelectedId && lockedSelectedId.startsWith('commit:')) activeCommitIds.add(lockedSelectedId);
    if (hoveredId && hoveredId.startsWith('commit:')) activeCommitIds.add(hoveredId);

    const isCommitSpotlight = activeCommitIds.size > 0;
    const isEntitySpotlight = Boolean(rawSelId && !rawSelId.startsWith('commit:'));

    // 3. Materialize "Grafo dentro de Grafo" (Inner Holographic Subgraphs inside Macro Components)
    const cData = commitsDataRef.current || {};
    const fileWorldPosMap = new Map();
    const fileToParentMap = new Map();

    // First register any file already visible as a top-level node
    nodes.forEach((n) => {
      if (n.x !== undefined && (n.id.startsWith('file:') || n.type === 'file')) {
        const v = new THREE.Vector3(n.x, n.y, n.z);
        fileWorldPosMap.set(n.id, v);
        fileWorldPosMap.set(n.id.replace('file:', ''), v);
      }
    });

    // Gather inner files from backend inner_nodes or edges
    const innerNodesRaw = cData.inner_nodes && cData.inner_nodes.length > 0
      ? cData.inner_nodes
      : (cData.edges || []).map((e) => {
        const rp = e.relative_path || e.target?.replace('file:', '') || '';
        return {
          id: `file:${rp}`,
          name: rp.split('/').pop() || rp,
          file_path: rp,
          parent_component_id: e.parent_component_id
        };
      });

    const compChildrenMap = new Map();
    const seenInnerIds = new Set();
    innerNodesRaw.forEach((inNode) => {
      if (!inNode?.id || seenInnerIds.has(inNode.id)) return;
      seenInnerIds.add(inNode.id);
      if (fileWorldPosMap.has(inNode.id)) return; // Already standalone

      const pCompId = inNode.parent_component_id;
      const parentNode = pCompId && (nodeMap.get(pCompId) || nodeMap.get(pCompId.replace('comp:', '')));
      if (parentNode && parentNode.x !== undefined) {
        if (!compChildrenMap.has(parentNode.id)) {
          compChildrenMap.set(parentNode.id, { parentNode, children: [] });
        }
        compChildrenMap.get(parentNode.id).children.push(inNode);
      }
    });

    compChildrenMap.forEach(({ parentNode, children }) => {
      const px = parentNode.x || 0;
      const py = parentNode.y || 0;
      const pz = parentNode.z || 0;
      const count = children.length;
      const shellRadius = Math.min(26, Math.max(15, 12 + count * 1.4));

      if (shouldShowConstellation) {
        // Outer Holographic Containment Membrane (makes Macro node a translucent host graph)
        const memGeo = new THREE.SphereGeometry(shellRadius, 22, 22);
        const memMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.055,
          depthWrite: false,
          side: THREE.BackSide
        });
        const memMesh = new THREE.Mesh(memGeo, memMat);
        memMesh.position.set(px, py, pz);
        constellationGroup.add(memMesh);

        const memWireGeo = new THREE.SphereGeometry(shellRadius * 1.01, 14, 14);
        const memWireMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          wireframe: true,
          transparent: true,
          opacity: 0.16,
          depthWrite: false
        });
        const memWire = new THREE.Mesh(memWireGeo, memWireMat);
        memWire.position.set(px, py, pz);
        constellationGroup.add(memWire);
      }

      const orbitR = shellRadius * 0.68;
      children.forEach((child, idx) => {
        // Deterministic spherical Fibonacci distribution inside parent Macro sphere
        const phi = Math.acos(1 - 2 * (idx + 0.5) / Math.max(count, 1));
        const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
        const ix = px + orbitR * Math.sin(phi) * Math.cos(theta);
        const iy = py + orbitR * Math.cos(phi) * 0.78;
        const iz = pz + orbitR * Math.sin(phi) * Math.sin(theta);

        const childVec = new THREE.Vector3(ix, iy, iz);
        fileWorldPosMap.set(child.id, childVec);
        if (child.file_path) fileWorldPosMap.set(child.file_path, childVec);
        fileToParentMap.set(child.id, parentNode.id);
        if (child.file_path) fileToParentMap.set(child.file_path, parentNode.id);

        if (shouldShowConstellation) {
          const isChildFixHot = (child.fix_ratio || 0) >= 0.30;
          const subColor = isChildFixHot ? '#f43f5e' : '#38bdf8';
          const isChildSelected = rawSelId === child.id || rawSelId === child.file_path || rawSelId === parentNode.id;

          const subGeo = new THREE.SphereGeometry(isChildSelected ? 2.1 : 1.55, 14, 14);
          const subMat = new THREE.MeshStandardMaterial({
            color: subColor,
            emissive: subColor,
            emissiveIntensity: isChildSelected ? 1.6 : 1.05,
            roughness: 0.2,
            metalness: 0.4
          });
          const subMesh = new THREE.Mesh(subGeo, subMat);
          subMesh.position.set(ix, iy, iz);
          subMesh.userData = {
            isGitConstellationNode: true,
            nodeData: {
              ...child,
              type: 'file',
              region: parentNode.region || 'backend',
              x: ix,
              y: iy,
              z: iz
            }
          };
          constellationGroup.add(subMesh);
          gitInteractiveMeshesRef.current.push(subMesh);

          // Inner tether from Macro center to Sub-node
          const tetherGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(px, py, pz),
            childVec
          ]);
          const tetherMat = new THREE.LineBasicMaterial({
            color: subColor,
            transparent: true,
            opacity: isChildSelected ? 0.65 : 0.28
          });
          constellationGroup.add(new THREE.Line(tetherGeo, tetherMat));

          // Mini label for inner file when parent or child is spotlighted or few files
          if (isChildSelected || count <= 5) {
            const shortName = (child.name || child.id).replace('file:', '');
            const lbl = createTextSprite(
              shortName.length > 22 ? shortName.slice(0, 20) + '…' : shortName,
              subColor,
              11,
              isChildFixHot ? `FIX ${Math.round((child.fix_ratio || 0) * 100)}%` : 'Subgrafo Interno'
            );
            lbl.scale.set(18, 4.5, 1);
            lbl.position.set(ix, iy - 2.6, iz);
            constellationGroup.add(lbl);
          }
        }
      });
    });

    // Draw Inner AST Subgraph Edges (connecting sub-nodes inside/across Macro nodes)
    if (shouldShowConstellation && Array.isArray(cData.inner_edges)) {
      cData.inner_edges.forEach((ie) => {
        const pSrc = fileWorldPosMap.get(ie.source) || fileWorldPosMap.get(ie.source?.replace('file:', ''));
        const pTgt = fileWorldPosMap.get(ie.target) || fileWorldPosMap.get(ie.target?.replace('file:', ''));
        if (!pSrc || !pTgt || pSrc.distanceTo(pTgt) < 1) return;

        const ieGeo = new THREE.BufferGeometry().setFromPoints([pSrc, pTgt]);
        const ieMat = new THREE.LineBasicMaterial({
          color: '#22d3ee',
          transparent: true,
          opacity: 0.42
        });
        constellationGroup.add(new THREE.Line(ieGeo, ieMat));
      });
    }

    // 4. Render Orbital Commit Constellation (Chrono-Arc + Chrono-Spine + Synaptic Curved Beams)
    gitCommitNodesMapRef.current.clear();
    if (shouldShowConstellation && Array.isArray(cData.commits) && cData.commits.length > 0) {
      // Pre-map modified files per commit so commit inspection is instant
      const filesByCommitMap = new Map();
      (cData.edges || []).forEach((e) => {
        if (!e.source) return;
        if (!filesByCommitMap.has(e.source)) filesByCommitMap.set(e.source, []);
        const relPath = e.relative_path || (e.target || '').replace('file:', '');
        filesByCommitMap.get(e.source).push({
          relative_path: relPath,
          lines_added: e.lines_added || 0,
          lines_deleted: e.lines_deleted || 0,
          parent_component_id: e.parent_component_id || null
        });
      });

      // Sort chronologically from oldest to newest (HEAD)
      const sortedCommits = [...cData.commits].sort((a, b) => {
        const da = a.committed_at || '';
        const db = b.committed_at || '';
        return da.localeCompare(db);
      });

      const totalC = sortedCommits.length;
      const spanWidth = Math.max(380, Math.min(680, (maxX - minX) * 0.85));
      const arcRadiusX = spanWidth * 0.58;
      const arcRadiusZ = Math.max(180, Math.min(340, (maxZ - minZ) * 0.45));
      const commitPosMap = new Map();
      const spinePoints = [];

      // Pre-compute which commits touch the currently selected entity (if any)
      const commitsTouchingSelectedEntity = new Set();
      if (isEntitySpotlight && Array.isArray(cData.edges)) {
        const cleanSel = rawSelId.replace('file:', '').replace('comp:', '');
        cData.edges.forEach((e) => {
          const tgtClean = (e.target || '').replace('file:', '');
          const pCompClean = (e.parent_component_id || '').replace('comp:', '');
          if (
            e.target === rawSelId ||
            tgtClean === cleanSel ||
            e.parent_component_id === rawSelId ||
            pCompClean === cleanSel
          ) {
            commitsTouchingSelectedEntity.add(e.source);
          }
        });
      }

      sortedCommits.forEach((c, idx) => {
        const cId = c.id || `commit:${c.commit_hash}`;
        const tNorm = totalC > 1 ? idx / (totalC - 1) : 0.5;
        const angle = -Math.PI * 0.65 + tNorm * (Math.PI * 1.30);

        const cx = centerX + Math.sin(angle) * arcRadiusX;
        const cy = domeBaseY + Math.sin(tNorm * Math.PI) * 52 + idx * 3.0;
        const cz = centerZ - Math.cos(angle) * arcRadiusZ * 0.55;

        const cPos = new THREE.Vector3(cx, cy, cz);
        commitPosMap.set(cId, cPos);
        spinePoints.push(cPos);

        const isFix = Boolean(c.is_fix);
        const isHead = idx === totalC - 1;
        const isLockedSelected = lockedSelectedId === cId;
        const isThisCommitActive = activeCommitIds.has(cId) ||
          (isEntitySpotlight && commitsTouchingSelectedEntity.has(cId));
        const isThisCommitDimmed = (isCommitSpotlight && !activeCommitIds.has(cId)) ||
          (isEntitySpotlight && !commitsTouchingSelectedEntity.has(cId));

        const churnSum = (c.total_lines_added || 0) + (c.total_lines_deleted || 0);
        const crystalSize = Math.min(9.2, Math.max(4.6, 4.2 + Math.log10(1 + churnSum) * 1.45));
        const coreColor = isFix ? '#f43f5e' : '#a855f7';
        const wireColor = isLockedSelected ? '#f8fafc' : (isFix ? '#fbbf24' : '#38bdf8');

        const crystalGroup = new THREE.Group();
        crystalGroup.position.copy(cPos);
        if (isLockedSelected) {
          crystalGroup.scale.set(1.22, 1.22, 1.22);
        }

        // Faceted Octahedral Crystal Core
        const octGeo = new THREE.OctahedronGeometry(crystalSize, 0);
        const octMat = new THREE.MeshStandardMaterial({
          color: isLockedSelected ? '#38bdf8' : coreColor,
          emissive: isLockedSelected ? '#38bdf8' : coreColor,
          emissiveIntensity: isLockedSelected ? 2.2 : isThisCommitActive ? 1.85 : isThisCommitDimmed ? 0.25 : (isFix ? 1.25 : 0.95),
          roughness: 0.14,
          metalness: 0.78,
          transparent: true,
          opacity: isThisCommitDimmed ? 0.32 : 0.96
        });
        const octMesh = new THREE.Mesh(octGeo, octMat);

        const shortHash = c.short_hash || c.commit_hash?.slice(0, 8) || '';
        const commitFilesModified = filesByCommitMap.get(cId) || [];
        const commitNodeData = {
          id: cId,
          name: `Commit ${shortHash}`,
          label: shortHash,
          type: 'commit',
          isCommit: 1,
          is_fix: isFix,
          description: c.message || '',
          x: cx,
          y: cy,
          z: cz,
          metadata: {
            commit_hash: c.commit_hash,
            short_hash: shortHash,
            author_name: c.author_name,
            committed_at: c.committed_at,
            message: c.message,
            is_fix: isFix,
            files_changed_count: c.files_changed_count || commitFilesModified.length,
            total_lines_added: c.total_lines_added,
            total_lines_deleted: c.total_lines_deleted,
            files_modified: commitFilesModified
          }
        };
        gitCommitNodesMapRef.current.set(cId, commitNodeData);

        octMesh.userData = {
          isGitConstellationNode: true,
          nodeData: commitNodeData
        };
        crystalGroup.add(octMesh);
        gitInteractiveMeshesRef.current.push(octMesh);

        // Generous Invisible Hit Sphere around Crystal + Rings so clicking is 100% reliable
        const hitGeo = new THREE.SphereGeometry(crystalSize * 2.45, 12, 12);
        const hitMat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0.0,
          depthWrite: false
        });
        const hitSphere = new THREE.Mesh(hitGeo, hitMat);
        hitSphere.userData = {
          isGitConstellationNode: true,
          nodeData: commitNodeData
        };
        crystalGroup.add(hitSphere);
        gitInteractiveMeshesRef.current.push(hitSphere);

        // Locked Evidence Selection Halo when Commit is Clicked
        if (isLockedSelected) {
          const selHaloGeo = new THREE.RingGeometry(crystalSize * 2.15, crystalSize * 2.55, 40);
          const selHaloMat = new THREE.MeshBasicMaterial({
            color: '#f8fafc',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const selHalo = new THREE.Mesh(selHaloGeo, selHaloMat);
          selHalo.rotation.x = Math.PI / 2;
          crystalGroup.add(selHalo);
        }

        // Crystal Wireframe Cage
        const cageGeo = new THREE.OctahedronGeometry(crystalSize * 1.22, 0);
        const cageMat = new THREE.MeshBasicMaterial({
          color: wireColor,
          wireframe: true,
          transparent: true,
          opacity: isThisCommitDimmed ? 0.12 : (isLockedSelected ? 0.95 : 0.62)
        });
        const cageMesh = new THREE.Mesh(cageGeo, cageMat);
        crystalGroup.add(cageMesh);

        // Dual Gyroscopic Rings around Commit Crystal
        const ring1Geo = new THREE.RingGeometry(crystalSize * 1.45, crystalSize * 1.72, 32);
        const ring1Mat = new THREE.MeshBasicMaterial({
          color: wireColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isThisCommitDimmed ? 0.12 : (isThisCommitActive ? 0.95 : 0.68)
        });
        const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
        ring1.rotation.x = Math.PI / 2.4;
        crystalGroup.add(ring1);

        const ring2Geo = new THREE.RingGeometry(crystalSize * 1.85, crystalSize * 2.05, 32);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: coreColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isThisCommitDimmed ? 0.08 : (isThisCommitActive ? 0.85 : 0.45)
        });
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.rotation.y = Math.PI / 3;
        crystalGroup.add(ring2);

        gitCrystalRingsRef.current.push({
          crystal: octMesh,
          ring1,
          ring2,
          speed: isFix ? 0.018 : 0.011
        });

        // Floating Commit Label Sprite
        if (!isThisCommitDimmed || isHead || isFix || isLockedSelected) {
          const titleTxt = `${isLockedSelected ? '📌 ' : ''}${isFix ? '🔧 FIX ' : '💎 '}${shortHash}${isHead ? ' • HEAD' : ''}`;
          const msgClean = (c.message || '').length > 26 ? c.message.slice(0, 24) + '…' : (c.message || '');
          const subTxt = `${msgClean} (+${c.total_lines_added || 0}/-${c.total_lines_deleted || 0})`;
          const lblSprite = createTextSprite(
            titleTxt,
            isLockedSelected ? '#f8fafc' : (isFix ? '#fda4af' : '#e9d5ff'),
            13,
            subTxt
          );
          lblSprite.scale.set(28, 7.0, 1);
          lblSprite.position.set(0, crystalSize + 6.5, 0);
          crystalGroup.add(lblSprite);
        }

        constellationGroup.add(crystalGroup);
      });

      // 4.1 Chrono-Spine: Temporal Backbone connecting Commit[i] -> Commit[i+1]
      if (spinePoints.length >= 2) {
        for (let i = 0; i < spinePoints.length - 1; i++) {
          const pA = spinePoints[i];
          const pB = spinePoints[i + 1];
          const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
          mid.y += 12;
          const spineCurve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
          const spineGeo = new THREE.TubeGeometry(spineCurve, 20, 0.55, 8, false);
          const spineMat = new THREE.MeshBasicMaterial({
            color: '#818cf8',
            transparent: true,
            opacity: 0.42,
            depthWrite: false
          });
          constellationGroup.add(new THREE.Mesh(spineGeo, spineMat));

          // Temporal progression photon along Chrono-Spine
          const pSphereGeo = new THREE.SphereGeometry(1.3, 10, 10);
          const pSphereMat = new THREE.MeshBasicMaterial({
            color: '#38bdf8',
            transparent: true,
            opacity: 0.85
          });
          const pMesh = new THREE.Mesh(pSphereGeo, pSphereMat);
          constellationGroup.add(pMesh);
          gitPhotonsRef.current.push({
            mesh: pMesh,
            curve: spineCurve,
            speed: 0.0045,
            offset: (i / spinePoints.length)
          });
        }
      }

      // 4.2 Synaptic Curved 3D Beams: Commit Crystal -> Inner Subgraph / File
      (cData.edges || []).forEach((e, idx) => {
        const cPos = commitPosMap.get(e.source);
        if (!cPos) return;

        const cleanTarget = (e.target || '').replace('file:', '');
        let tPos = fileWorldPosMap.get(e.target) || fileWorldPosMap.get(cleanTarget);
        if (!tPos && e.parent_component_id) {
          const pNode = nodeMap.get(e.parent_component_id) || nodeMap.get(e.parent_component_id.replace('comp:', ''));
          if (pNode && pNode.x !== undefined) {
            tPos = new THREE.Vector3(pNode.x, pNode.y, pNode.z);
          }
        }
        if (!tPos) return;

        const isFixBeam = Boolean(e.is_fix);
        const parentCompId = e.parent_component_id || fileToParentMap.get(e.target) || '';
        const isBeamHighlighted =
          (isCommitSpotlight && activeCommitIds.has(e.source)) ||
          (isEntitySpotlight && (
            e.target === rawSelId ||
            cleanTarget === rawSelId.replace('file:', '') ||
            parentCompId === rawSelId ||
            parentCompId.replace('comp:', '') === rawSelId.replace('comp:', '')
          ));
        const isBeamDimmed = (isCommitSpotlight || isEntitySpotlight) && !isBeamHighlighted;

        // Control point arches outward and descends smoothly into the prism/subgraph
        const mid = new THREE.Vector3().lerpVectors(cPos, tPos, 0.48);
        const radialOut = new THREE.Vector3(tPos.x - centerX, 0, tPos.z - centerZ);
        if (radialOut.length() > 1) {
          radialOut.normalize().multiplyScalar(32);
          mid.add(radialOut);
        }
        mid.y += 42;

        const beamCurve = new THREE.QuadraticBezierCurve3(cPos, mid, tPos);
        const beamColor = isFixBeam ? '#f43f5e' : (isBeamHighlighted ? '#38bdf8' : '#c084fc');

        if (isBeamHighlighted) {
          // High-intensity Laser Beam (Synapse Active)
          const tubeGeo = new THREE.TubeGeometry(beamCurve, 28, 0.62, 8, false);
          const tubeMat = new THREE.MeshBasicMaterial({
            color: beamColor,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          constellationGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

          // Animated Photon Pulses traveling from Commit Crystal down to Inner Subgraph
          for (let p = 0; p < 2; p++) {
            const photGeo = new THREE.SphereGeometry(1.65, 10, 10);
            const photMat = new THREE.MeshBasicMaterial({
              color: isFixBeam ? '#fde047' : '#e0f2fe',
              transparent: true,
              opacity: 0.95
            });
            const photMesh = new THREE.Mesh(photGeo, photMat);
            constellationGroup.add(photMesh);
            gitPhotonsRef.current.push({
              mesh: photMesh,
              curve: beamCurve,
              speed: 0.0075,
              offset: (p * 0.5 + (idx % 5) * 0.1) % 1.0
            });
          }

          // Floating Churn Badge at the target sub-node
          if (e.lines_added !== undefined || e.lines_deleted !== undefined) {
            const churnSprite = createTextSprite(
              `+${e.lines_added || 0} / -${e.lines_deleted || 0}`,
              isFixBeam ? '#fda4af' : '#67e8f9',
              11,
              cleanTarget.split('/').pop() || ''
            );
            churnSprite.scale.set(16, 4.0, 1);
            churnSprite.position.set(tPos.x, tPos.y + 3.4, tPos.z);
            constellationGroup.add(churnSprite);
          }
        } else {
          // Subtle Resting Neural Web Filament
          const pts = beamCurve.getPoints(24);
          const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const lineMat = new THREE.LineBasicMaterial({
            color: beamColor,
            transparent: true,
            opacity: isBeamDimmed ? 0.035 : (isFixBeam ? 0.28 : 0.19),
            depthWrite: false
          });
          constellationGroup.add(new THREE.Line(lineGeo, lineMat));

          if (!isBeamDimmed && idx % 2 === 0) {
            const photGeo = new THREE.SphereGeometry(0.95, 8, 8);
            const photMat = new THREE.MeshBasicMaterial({
              color: beamColor,
              transparent: true,
              opacity: 0.65
            });
            const photMesh = new THREE.Mesh(photGeo, photMat);
            constellationGroup.add(photMesh);
            gitPhotonsRef.current.push({
              mesh: photMesh,
              curve: beamCurve,
              speed: 0.0038,
              offset: (idx * 0.17) % 1.0
            });
          }
        }
      });
    }

    // 5. Render Hidden Temporal Coupling Arcs (has_structural_edge = false & strength >= 0.5)
    if (shouldShowHiddenCoupling) {
      const rawCoCommits = (riskFieldDataRef.current?.co_commits?.length > 0)
        ? riskFieldDataRef.current.co_commits
        : (cData.co_commit_edges || []);

      const seenPairs = new Set();
      rawCoCommits.forEach((cc) => {
        if (cc.has_structural_edge) return;
        const strength = cc.strength ?? 0.5;
        if (strength < 0.5) return;

        const fileA = (cc.file_a || cc.source || '').replace('file:', '');
        const fileB = (cc.file_b || cc.target || '').replace('file:', '');
        if (!fileA || !fileB || fileA === fileB) return;

        const pairKey = [fileA, fileB].sort().join('<->');
        if (seenPairs.has(pairKey)) return;
        seenPairs.add(pairKey);

        // In 'git' lens (unless Co-commits is explicitly toggled on), require both endpoints >= 30 risk
        if (isGitLens && !showCoCommitsRef.current && showCognitiveRiskRef.current && riskFieldDataRef.current?.nodes) {
          const rNodes = riskFieldDataRef.current.nodes;
          const rA = rNodes[`file:${fileA}`] || rNodes[fileA] || (cc.parent_source_id && rNodes[cc.parent_source_id]);
          const rB = rNodes[`file:${fileB}`] || rNodes[fileB] || (cc.parent_target_id && rNodes[cc.parent_target_id]);
          if ((rA?.total_risk ?? 0) < 30 || (rB?.total_risk ?? 0) < 30) {
            return;
          }
        }

        let posA = fileWorldPosMap.get(`file:${fileA}`) || fileWorldPosMap.get(fileA);
        if (!posA) {
          const nA = nodeMap.get(`file:${fileA}`) || nodeMap.get(fileA) || (cc.parent_source_id && nodeMap.get(cc.parent_source_id));
          if (nA && nA.x !== undefined) posA = new THREE.Vector3(nA.x, nA.y, nA.z);
        }

        let posB = fileWorldPosMap.get(`file:${fileB}`) || fileWorldPosMap.get(fileB);
        if (!posB) {
          const nB = nodeMap.get(`file:${fileB}`) || nodeMap.get(fileB) || (cc.parent_target_id && nodeMap.get(cc.parent_target_id));
          if (nB && nB.x !== undefined) posB = new THREE.Vector3(nB.x, nB.y, nB.z);
        }

        if (!posA || !posB || posA.distanceTo(posB) < 2) return;

        const midArc = new THREE.Vector3().addVectors(posA, posB).multiplyScalar(0.5);
        const dist = posA.distanceTo(posB);
        midArc.y += Math.min(85, Math.max(24, dist * 0.22));

        const arcCurve = new THREE.QuadraticBezierCurve3(posA, midArc, posB);
        const arcPoints = arcCurve.getPoints(32);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
        const arcMat = new THREE.LineDashedMaterial({
          color: '#ec4899',
          dashSize: 6,
          gapSize: 4,
          transparent: true,
          opacity: 0.88
        });
        const dashedLine = new THREE.Line(arcGeo, arcMat);
        dashedLine.computeLineDistances();
        constellationGroup.add(dashedLine);

        const pct = Math.round(strength * 100);
        const badge = createTextSprite(
          `⚡ Acoplamento Oculto (${pct}%)`,
          '#f472b6',
          11,
          `${fileA.split('/').pop()} ⇄ ${fileB.split('/').pop()} (s/ AST)`
        );
        badge.scale.set(22, 5.5, 1);
        badge.position.copy(midArc);
        constellationGroup.add(badge);
      });
    }

    scene.add(constellationGroup);
  }, [graphData]);
  renderGitConstellationRef.current = renderGitConstellationInScene;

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

    // Links formation (Git Constellation & Hidden Couplings are rendered non-destructively via renderGitConstellationInScene)
    const links3D = filteredEdges.map((e, idx) => ({
      ...e,
      id: e.id || `edge_${e.source}_${e.target}_${idx}`,
      source: e.source,
      target: e.target
    }));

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

        const riskInfo = resolveRiskInfo(node);
        const fixVal = riskInfo?.fix_ratio ?? node.fix_ratio ?? node.metadata?.fix_ratio ?? null;
        const trendVal = riskInfo?.trend ?? node.trend ?? node.metadata?.trend ?? null;
        const firstCommitVal = riskInfo?.first_commit_at ?? node.first_commit_at ?? node.metadata?.first_commit_at ?? null;
        const lastCommitVal = riskInfo?.last_committed_at ?? node.last_committed_at ?? node.metadata?.last_committed_at ?? null;
        const hasGitMetrics = fixVal !== null || trendVal !== null || firstCommitVal || lastCommitVal;

        return `
          <div style="background: rgba(3, 7, 18, 0.94); border: 1px solid rgba(255, 255, 255, 0.12); border-left: 3px solid ${color}; padding: 7px 11px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #f8fafc; backdrop-filter: blur(12px); box-shadow: 0 8px 24px rgba(0,0,0,0.7); max-width: 315px;">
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
            ${riskInfo ? `
              <div style="margin-top: 6px; padding: 5px 7px; border-radius: 6px; background: rgba(0,0,0,0.55); border: 1px solid ${riskInfo.heat_color}45;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                  <span style="color: ${riskInfo.heat_color}; font-weight: bold; font-size: 10px;">🧠 Gravidade Cognitiva</span>
                  <span style="background: ${riskInfo.heat_color}25; color: ${riskInfo.heat_color}; border: 1px solid ${riskInfo.heat_color}70; padding: 1px 5px; border-radius: 3px; font-size: 9px; font-weight: bold; text-transform: uppercase;">${riskInfo.risk_level} (${riskInfo.total_risk.toFixed(1)})</span>
                </div>
                <div style="color: #cbd5e1; font-size: 9px; line-height: 1.2;">
                  AST: ${riskInfo.ast_risk} • Git: ${riskInfo.git_risk} • Mente: ${riskInfo.cognitive_risk} • Gaps: ${riskInfo.unknown_risk}
                </div>
                ${riskInfo.risk_reasons && riskInfo.risk_reasons.length > 0 ? `
                  <div style="color: #fca5a5; font-size: 9px; margin-top: 3px;">
                    ⚠️ ${riskInfo.risk_reasons[0]}
                  </div>
                ` : ''}
              </div>
            ` : ''}
            ${hasGitMetrics ? `
              <div style="margin-top: 5px; padding: 5px 7px; border-radius: 6px; background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(168, 85, 247, 0.35);">
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9.5px;">
                  ${fixVal !== null ? `<span style="color: ${fixVal >= 0.3 ? '#fda4af' : '#cbd5e1'};">🔧 Fixes: <strong>${Math.round(Number(fixVal) * 100)}%</strong></span>` : '<span></span>'}
                  ${trendVal !== null ? `<span style="color: ${trendVal > 0 ? '#fbbf24' : trendVal < 0 ? '#38bdf8' : '#94a3b8'};">📈 Tendência: <strong>${trendVal > 0 ? '↑ Aquecendo' : trendVal < 0 ? '↓ Esfriando' : '→ Estável'} (${Number(trendVal) >= 0 ? '+' : ''}${Number(trendVal).toFixed(2)})</strong></span>` : ''}
                </div>
                ${(firstCommitVal || lastCommitVal) ? `
                  <div style="color: #94a3b8; font-size: 9px; margin-top: 3px; display: flex; justify-content: space-between;">
                    ${firstCommitVal ? `<span>1º: ${String(firstCommitVal).slice(0, 10)}</span>` : ''}
                    ${lastCommitVal ? `<span>Último: ${String(lastCommitVal).slice(0, 10)}</span>` : ''}
                  </div>
                ` : ''}
              </div>
            ` : ''}
            <div style="color: #64748b; font-size: 9px; margin-top: 5px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 3px;">
              Clique para selecionar • Duplo-clique para focar
            </div>
          </div>
        `;
      })
      // Link properties with 4-level Evidence Confidence, Tensor Spotlight & Cognitive Stress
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

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive) {
          if (edgeStress && edgeStress.is_hot) {
            return edgeStress.color; // Canonical heat ramp edge color
          }
          // Whisper quiet background edge when heat mode is active
          return 'rgba(51, 65, 85, 0.12)';
        }

        if (link.is_cognitive) {
          if (link.epistemic_state === 'inferred') return '#f59e0b';
          if (link.epistemic_state === 'corroborated') return '#10b981';
          if (link.epistemic_state === 'contradicted') return '#ef4444';
          return '#c084fc';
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
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        if (isTensorActive) {
          const isTensorEdge = tensorHighlight.highlightedEdgeIds?.has(link.id) ||
            tensorHighlight.highlightedEdgeIds?.has(`${sId}->${tId}`);
          if (isTensorEdge) return 1.8;
          return 0.22;
        }

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive) {
          if (edgeStress && edgeStress.is_hot) {
            return 0.9 + (edgeStress.stress_level || 0.5) * 0.6;
          }
          return 0.18;
        }

        const selId = typeof selectedNodeRef.current === 'string'
          ? selectedNodeRef.current
          : selectedNodeRef.current?.id;
        if (selId) {
          if (sId === selId || tId === selId) return 1.35;
          return 0.28;
        }

        if (link.is_cognitive) {
          if (link.epistemic_state === 'corroborated') return 1.3;
          if (link.epistemic_state === 'inferred') return 0.9;
          return 0.8;
        }

        if (link.type === 'modifica') return 1.15;
        if (link.is_cross_region) return 0.95;
        if (link.type === 'comitado_junto') return 0.85;
        if (link.confidence_level === 1) return 0.7;
        if (link.confidence_level === 2) return 0.6;
        if (link.confidence_level === 3) return 0.5;
        if (link.confidence_level === 4) return 0.45;
        return 0.55;
      })
      .linkOpacity((link) => {
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        if (showCognitiveRiskRef.current) {
          const edgeStress = (
            edgeStressMapRef.current.get(`${sId}->${tId}`) ||
            edgeStressMapRef.current.get(`${tId}->${sId}`) ||
            edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
            edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
          );
          if (edgeStress && edgeStress.is_hot) return 0.68;
          return 0.04; // Cold/irrelevant edges dropped to almost zero opacity
        }
        const selId = typeof selectedNodeRef.current === 'string'
          ? selectedNodeRef.current
          : selectedNodeRef.current?.id;
        if (selId) {
          if (sId === selId || tId === selId) return 0.90;
          return 0.08;
        }
        if (link.is_cross_region || link.is_cognitive) return 0.65;
        return 0.48;
      })
      .linkCurvature((link) => {
        if (showCognitiveRiskRef.current) {
          return 0.03;
        }
        return link.type === 'modifica' ? 0.18 : link.is_cross_region ? 0.22 : 0.04;
      })
      // Directional Luminous Particles for Bridges, Commits, Tensor Data Flow & Heat Stress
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

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive) {
          if (edgeStress && edgeStress.is_hot) {
            return Math.min(3, Math.max(1, Math.round((edgeStress.stress_level || 0.5) * 3)));
          }
          return 0; // Strictly zero particles on cold background links
        }

        if (link.is_cognitive) {
          if (link.epistemic_state === 'corroborated') return 3;
          if (link.epistemic_state === 'inferred') return 1;
        }

        if (link.type === 'modifica') return 4;
        if (link.is_cross_region) return 3;
        if (link.confidence_level === 3) return 2;
        return 0;
      })
      .linkDirectionalParticleWidth((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return 3.6;

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive && edgeStress && edgeStress.is_hot) return 2.2;
        if (link.is_cognitive) return link.epistemic_state === 'corroborated' ? 3.0 : 2.0;
        return link.type === 'modifica' ? 4.0 : link.confidence_level === 3 ? 2.5 : 3.5;
      })
      .linkDirectionalParticleSpeed((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return 0.012; // Speedy flowing photons for data

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive) {
          if (edgeStress && edgeStress.is_hot) {
            return edgeStress.particle_speed || 0.025;
          }
          return 0;
        }

        if (link.is_cognitive) return 0.010;
        return link.type === 'modifica' ? 0.009 : 0.008;
      })
      .linkDirectionalParticleColor((link) => {
        const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
        if (isTensorActive) return '#e0f2fe';

        const isHeatActive = Boolean(showCognitiveRiskRef.current);
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = isHeatActive && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (isHeatActive) {
          if (edgeStress && edgeStress.is_hot) {
            return edgeStress.color || '#ea580c';
          }
          return '#334155';
        }

        if (link.is_cognitive) {
          return link.epistemic_state === 'corroborated' ? '#34d399' : '#fcd34d';
        }

        if (link.type === 'modifica') return '#f3e8ff';
        if (link.confidence_level === 3) return '#fef3c7';
        return '#fda4af';
      })
      .linkLabel((link) => {
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;
        const edgeStress = showCognitiveRiskRef.current && (
          edgeStressMapRef.current.get(`${sId}->${tId}`) ||
          edgeStressMapRef.current.get(`${tId}->${sId}`) ||
          edgeStressMapRef.current.get(`file:${sId}->file:${tId}`) ||
          edgeStressMapRef.current.get(`file:${tId}->file:${sId}`)
        );

        if (edgeStress && edgeStress.is_hot) {
          return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid ${edgeStress.color}; padding: 5px 9px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #fee2e2;">
            <div style="color: ${edgeStress.color}; font-weight: bold; margin-bottom: 2px;">⚡ Tensão de Calor Cognitiva</div>
            <div style="font-size: 10px; color: #cbd5e1;">Nível de estresse: ${(edgeStress.stress_level * 100).toFixed(0)}%</div>
          </div>`;
        }

        if (link.is_cognitive) {
          const stateColor = link.epistemic_state === 'corroborated' ? '#10b981' : link.epistemic_state === 'inferred' ? '#f59e0b' : '#c084fc';
          const stateLabel = link.epistemic_state === 'corroborated' ? 'Corroborada (Confirmada)' : link.epistemic_state === 'inferred' ? 'Inferida (Hipótese IA)' : link.epistemic_state;
          return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid ${stateColor}; padding: 6px 10px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #f8fafc; max-width: 260px;">
            <div style="color: ${stateColor}; font-weight: bold; margin-bottom: 2px;">🧠 Conexão Cognitiva (${stateLabel})</div>
            <div style="font-size: 10px; color: #94a3b8;">${link.type || 'relates_to'} • Confiança: ${((link.confidence_score || 0.7) * 100).toFixed(0)}%</div>
            ${link.justification ? `<div style="color: #cbd5e1; font-size: 10px; margin-top: 4px; line-height: 1.2;">${link.justification}</div>` : ''}
          </div>`;
        }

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
      // Disable broken 3d-force-graph DragControls (which distorts multi-mesh groups and shoots nodes to the wrong side)
      // Replaced by our 1:1 Screen-Accurate Magnetic Drag & Click-to-Prism Feed Mode
      .enableNodeDrag(false)
      .onNodeHover((node) => {
        hoveredForceNodeRef.current = node || null;
      })
      // Node interaction (Strict separation of Selection, Focus & Drill-Down)
      .onNodeClick((node, event) => {
        const now = Date.now();
        const isDouble = lastClickedNodeIdRef.current === node.id && (now - lastClickTimeRef.current < 450);
        lastClickTimeRef.current = now;
        lastClickedNodeIdRef.current = node.id;

        if (isDouble) {
          // Double click detected: cancel pending single-click action and enter scope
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

        // Normal Single-Click: Immediate selection update (instant DetailsPanel & 3D cursor)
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
        // Prevent ForceGraph3D background click from clearing a 3D Git Commit Crystal or Custom Mesh click!
        if (Date.now() - lastCustomMeshClickTimeRef.current < 550 || hoveredGitNodeIdRef.current) {
          return;
        }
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

    // Scene Initialization
    const scene = graph.scene();
    if (scene) {
      // 3D Selection Mesh Cursor (Persistent, interactive halo/reticle in scene)
      const selGroup = new THREE.Group();
      selGroup.name = 'selection_cursor_group';
      selGroup.visible = false;

      // Ring 1: Delicate Glowing Cyan Inner Ring
      const ring1Geo = new THREE.RingGeometry(3.2, 3.55, 48);
      const ring1Mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9
      });
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.rotation.x = -Math.PI / 2;
      selGroup.add(ring1);

      // Ring 2: Hairline Outer Ring
      const ring2Geo = new THREE.RingGeometry(4.35, 4.52, 48);
      const ring2Mat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55
      });
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.rotation.x = -Math.PI / 2;
      selGroup.add(ring2);

      // Ring 3: Subtle Vertical Target Beam
      const beamGeo = new THREE.CylinderGeometry(3.3, 3.3, 14, 32, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.08,
        depthWrite: false
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 7;
      selGroup.add(beam);

      scene.add(selGroup);
      selectionGroupRef.current = selGroup;
    }

    graphInstanceRef.current = graph;

    // Render Bounding Boxes, Flow Tubes & Git Constellation in Three.js Scene
    renderBoundingBoxesInScene();
    renderFlowTubesInScene();
    renderGitConstellationInScene();

    // Initial isometric camera framing (fills screen nicely)
    cameraTweenUntilRef.current = performance.now() + 1350;
    graph.cameraPosition({ x: 340, y: 220, z: 360 }, { x: 0, y: 0, z: 0 }, 900);
    setTimeout(() => {
      if (graphInstanceRef.current) {
        graphInstanceRef.current.zoomToFit(800, 35);
      }
    }, 450);

    // Re-render volumetric tubes & Git constellation when physics stabilizes
    graph.onEngineStop(() => {
      renderFlowTubesInScene();
      if (renderGitConstellationRef.current) {
        renderGitConstellationRef.current();
      }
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
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        graphInstanceRef.current.width(w);
        graphInstanceRef.current.height(h);
        updateSpritesLOD();
      }
    };
    window.addEventListener('resize', handleResize);

    // User Activity Listeners on 3D Canvas: immediately pause orbit on mouse move/click/scroll, resume after 4000ms idle
    const pauseOrbitOnUserActivity = () => {
      lastUserInteractionRef.current = performance.now();
      currentOrbitSpeedRef.current = 0;
      if (isActivelyOrbitingRef.current) {
        isActivelyOrbitingRef.current = false;
        setIsActivelyOrbiting(false);
      }
    };

    const handleCanvasPointerMove = (e) => {
      const prev = lastPointerCoordsRef.current;
      if (prev.x !== null && prev.y !== null) {
        const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
        // Ignore 0-delta synthetic pointermove events dispatched by browser during WebGL frame updates
        if (dist < 1.5) return;
      }
      lastPointerCoordsRef.current = { x: e.clientX, y: e.clientY };
      pauseOrbitOnUserActivity();
    };

    const handleCanvasInteraction = (e) => {
      if (e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        lastPointerCoordsRef.current = { x: e.clientX, y: e.clientY };
      }
      pauseOrbitOnUserActivity();
    };

    if (elem) {
      elem.addEventListener('pointermove', handleCanvasPointerMove, { passive: true });
      elem.addEventListener('pointerdown', handleCanvasInteraction, { passive: true });
      elem.addEventListener('wheel', handleCanvasInteraction, { passive: true });
      elem.addEventListener('touchstart', handleCanvasInteraction, { passive: true });
      elem.addEventListener('touchmove', handleCanvasInteraction, { passive: true });
    }

    // Continuous 60 FPS Orbit & Progressive Subgraph Reveal Animation loop
    let animId = null;
    let isMounted = true;
    const worldUpVec = new THREE.Vector3(0, 1, 0);

    const animateConstellations = () => {
      if (!isMounted) return;
      const nowMs = performance.now();

      // 0. Global Scene Orbit (rotates graphs & 3D prisms around target when idle >= 4s and nothing is selected)
      const hasSelectedEntity = Boolean(
        typeof selectedNodeRef.current === 'string'
          ? selectedNodeRef.current
          : selectedNodeRef.current?.id
      );
      const isIdleFor4Seconds = (nowMs - lastUserInteractionRef.current) >= 4000;
      const isTweeningCamera = nowMs < cameraTweenUntilRef.current;
      const shouldOrbitScene =
        autoRotateRef.current &&
        !hasSelectedEntity &&
        !isDraggingNodeRef.current &&
        !isDraggingHandleRef.current &&
        !isTweeningCamera &&
        isIdleFor4Seconds;

      if (shouldOrbitScene !== isActivelyOrbitingRef.current) {
        isActivelyOrbitingRef.current = shouldOrbitScene;
        setIsActivelyOrbiting(shouldOrbitScene);
      }

      if (shouldOrbitScene && graphInstanceRef.current) {
        // Smooth acceleration into orbit after 4s idle
        currentOrbitSpeedRef.current += (1.0 - currentOrbitSpeedRef.current) * 0.035;
        const cam = graphInstanceRef.current.camera();
        const ctrl = graphInstanceRef.current.controls();
        if (cam) {
          const target = ctrl?.target || new THREE.Vector3(0, 0, 0);
          const dx = cam.position.x - target.x;
          const dz = cam.position.z - target.z;
          const angleStep = 0.0024 * currentOrbitSpeedRef.current;
          const cosA = Math.cos(angleStep);
          const sinA = Math.sin(angleStep);
          cam.position.x = target.x + (dx * cosA - dz * sinA);
          cam.position.z = target.z + (dx * sinA + dz * cosA);
          cam.up.lerp(worldUpVec, 0.05).normalize();
          cam.lookAt(target);
          updateSpritesLOD();
        }
      } else {
        currentOrbitSpeedRef.current = 0;
      }

      const cNodes = containerNodesRef.current;
      const activeSelId = typeof selectedNodeRef.current === 'string'
        ? selectedNodeRef.current
        : selectedNodeRef.current?.id || null;
      const neighbors = connectedNeighborIdsRef.current;

      if (cNodes && cNodes.length > 0) {
        for (let i = 0; i < cNodes.length; i++) {
          const g = cNodes[i];
          const data = g?.userData;
          if (!data) continue;

          // Target spotlight vs dimming calculation
          let targetOpacity = 1.0;
          let targetEmissive = data.baseEmissive !== undefined ? data.baseEmissive : 0.5;

          if (activeSelId) {
            const isSelf = data.nodeId === activeSelId;
            const isNeighbor = neighbors && neighbors.has(data.nodeId);

            if (isSelf) {
              targetOpacity = 1.0;
              targetEmissive = Math.max(1.35, (data.baseEmissive || 0.6) * 1.5);
            } else if (isNeighbor) {
              targetOpacity = 0.85;
              targetEmissive = Math.max(0.65, (data.baseEmissive || 0.4) * 1.1);
            } else {
              // Dimmed gracefully and discreetly
              targetOpacity = 0.22;
              targetEmissive = 0.05;
            }
          } else {
            // No selection: restored to nominal state
            targetOpacity = data.baseOpacity !== undefined ? data.baseOpacity : 1.0;
            targetEmissive = data.baseEmissive !== undefined ? data.baseEmissive : (data.isContainerNode ? 1.15 : 0.45);
          }

          // 1. Smooth lerp for leaf entities, commits, octahedrons
          if (data.leafMat) {
            data.leafMat.opacity += (targetOpacity - data.leafMat.opacity) * 0.1;
            data.leafMat.emissiveIntensity += (targetEmissive - data.leafMat.emissiveIntensity) * 0.1;
          }

          // 2. Smooth lerp for container core anchor
          if (data.coreMat) {
            const targetCoreEmissive = activeSelId
              ? (data.nodeId === activeSelId ? 1.45 : (neighbors && neighbors.has(data.nodeId) ? 0.95 : 0.08))
              : (data.baseEmissive || 1.15);
            data.coreMat.emissiveIntensity += (targetCoreEmissive - data.coreMat.emissiveIntensity) * 0.1;
          }

          // 3. Smooth lerp for container outer membrane shell
          if (data.shellMat) {
            const targetShellOpacity = activeSelId
              ? (data.nodeId === activeSelId ? 0.22 : (neighbors && neighbors.has(data.nodeId) ? 0.14 : 0.03))
              : Math.max(0.08, 0.18 - (data.currentReveal || 0) * 0.05);
            data.shellMat.opacity += (targetShellOpacity - data.shellMat.opacity) * 0.1;
          }

          // 4. Smooth lerp for text label sprites
          if (data.labelSprite && data.labelSprite.material) {
            const targetSpriteAlpha = activeSelId
              ? (data.nodeId === activeSelId ? 1.0 : (neighbors && neighbors.has(data.nodeId) ? 0.85 : 0.18))
              : 0.92;
            data.labelSprite.material.opacity += (targetSpriteAlpha - data.labelSprite.material.opacity) * 0.1;
          }

          // 5. Container-specific inner constellation animation
          if (data.innerConstellation) {
            const targetRev = data.targetReveal || 0;
            const currentRev = (data.currentReveal || 0) + (targetRev - (data.currentReveal || 0)) * 0.08;
            data.currentReveal = currentRev;

            const innerScale = 0.84 + currentRev * 0.44;
            data.innerConstellation.scale.set(innerScale, innerScale, innerScale);

            if (data.shellMesh) {
              const shellScale = 1.0 + currentRev * 0.34;
              data.shellMesh.scale.set(shellScale, shellScale, shellScale);
            }

            if (data.innerEdgeMaterials && data.innerEdgeMaterials.length > 0) {
              const baseEdgeOp = activeSelId && !(data.nodeId === activeSelId || (neighbors && neighbors.has(data.nodeId)))
                ? 0.06
                : (0.28 + currentRev * 0.48);
              for (let eIdx = 0; eIdx < data.innerEdgeMaterials.length; eIdx++) {
                data.innerEdgeMaterials[eIdx].opacity += (baseEdgeOp - data.innerEdgeMaterials[eIdx].opacity) * 0.1;
              }
            }

            if (data.orbitRingMat) {
              const baseRingOp = activeSelId && !(data.nodeId === activeSelId || (neighbors && neighbors.has(data.nodeId)))
                ? 0.05
                : (0.42 + currentRev * 0.36);
              data.orbitRingMat.opacity += (baseRingOp - data.orbitRingMat.opacity) * 0.1;
            }

            const rotMult = 1.0 + currentRev * 0.45;
            data.innerConstellation.rotation.y += (data.speedY || 0.005) * rotMult;
            data.innerConstellation.rotation.x += (data.speedX || 0.0025) * rotMult;
            if (data.speedZ) data.innerConstellation.rotation.z += data.speedZ * rotMult;
          }
        }
      }

      // Animate Cognitive Risk Heat Nebulae:
      // - In 'git' lens: pulses nodes with trend > 0 and G >= 30
      // - In other lenses: pulses ONLY epicenters (heatScore >= 85)
      const hNebulae = heatNebulaeRef.current;
      if (hNebulae && hNebulae.length > 0) {
        const t = performance.now() * 0.0016;
        for (let i = 0; i < hNebulae.length; i++) {
          const item = hNebulae[i];
          if (item.shouldPulse && item.sprite) {
            const amp = item.isGitTrendPulse ? 0.08 : 0.045;
            const pulse = 1.0 + Math.sin(t + item.hash) * amp;
            item.sprite.scale.set(item.baseScale * pulse, item.baseScale * pulse, 1.0);
          }
        }
      }

      // Animate 3D Git Constellation Crystals & Gyroscopic Rings
      const cRings = gitCrystalRingsRef.current;
      if (cRings && cRings.length > 0) {
        for (let i = 0; i < cRings.length; i++) {
          const cr = cRings[i];
          if (cr.crystal) cr.crystal.rotation.y += cr.speed * 0.6;
          if (cr.ring1) cr.ring1.rotation.z += cr.speed;
          if (cr.ring2) cr.ring2.rotation.x -= cr.speed * 0.8;
        }
      }

      // Animate Synaptic Photon Pulses along Commit Beams & Chrono-Spine
      const gPhotons = gitPhotonsRef.current;
      if (gPhotons && gPhotons.length > 0) {
        const nowSec = performance.now() * 0.001;
        for (let i = 0; i < gPhotons.length; i++) {
          const ph = gPhotons[i];
          if (ph.mesh && ph.curve) {
            const u = ((nowSec * ph.speed * 60) + ph.offset) % 1.0;
            const pt = ph.curve.getPoint(u);
            ph.mesh.position.copy(pt);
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
      heatNebulaeRef.current = [];
      gitInteractiveMeshesRef.current = [];
      gitPhotonsRef.current = [];
      gitCrystalRingsRef.current = [];
      if (bloomPassRef.current) {
        bloomPassRef.current = null;
      }
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      if (elem) {
        elem.removeEventListener('pointermove', handleCanvasPointerMove);
        elem.removeEventListener('pointerdown', handleCanvasInteraction);
        elem.removeEventListener('wheel', handleCanvasInteraction);
        elem.removeEventListener('touchstart', handleCanvasInteraction);
        elem.removeEventListener('touchmove', handleCanvasInteraction);
      }
      if (controls && onControlsChange) {
        controls.removeEventListener('change', onControlsChange);
      }
      if (selectionGroupRef.current && scene) {
        scene.remove(selectionGroupRef.current);
        selectionGroupRef.current = null;
      }
      if (gitConstellationGroupRef.current && scene) {
        scene.remove(gitConstellationGroupRef.current);
        gitConstellationGroupRef.current = null;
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
    searchQuery
  ]);

  // Pause/Resume WebGL animation when hidden (especially inside VS Code Webview with retainContextWhenHidden)
  useEffect(() => {
    const applyVisibility = (isVisible) => {
      const instance = graphInstanceRef.current;
      if (!instance) return;
      if (isVisible) {
        if (typeof instance.resumeAnimation === 'function') {
          instance.resumeAnimation();
        }
      } else {
        if (typeof instance.pauseAnimation === 'function') {
          instance.pauseAnimation();
        }
      }
    };

    const handleDocVisibility = () => {
      applyVisibility(!document.hidden);
    };

    const handleWindowMessage = (event) => {
      const msg = event?.data;
      if (msg && msg.type === 'visibilityChanged') {
        applyVisibility(Boolean(msg.visible));
      }
    };

    document.addEventListener('visibilitychange', handleDocVisibility);
    window.addEventListener('message', handleWindowMessage);

    return () => {
      document.removeEventListener('visibilitychange', handleDocVisibility);
      window.removeEventListener('message', handleWindowMessage);
    };
  }, []);

  // Smooth Camera Teleport when triggered by VS Code Follow Mode or Context Menu
  useEffect(() => {
    if (!teleportRequest?.nodeId) return;
    let cancelled = false;
    let attempts = 0;

    const isMicroMode = teleportRequest.mode === 'micro';
    const initialDelay = teleportRequest.scopeChanged ? 520 : 140;

    const tryFocus = () => {
      if (cancelled) return;
      const instance = graphInstanceRef.current;
      if (!instance) {
        if (attempts < 10) {
          attempts += 1;
          setTimeout(tryFocus, 180);
        }
        return;
      }

      const currentData = instance.graphData?.();
      const nodes = currentData?.nodes || [];
      if (nodes.length === 0) {
        if (attempts < 10) {
          attempts += 1;
          setTimeout(tryFocus, 200);
        }
        return;
      }

      // In Micro mode, the entire visible scene IS the file and its internal symbols:
      // frame the whole constellation comfortably instead of zooming blindly onto a single point.
      if (isMicroMode) {
        cameraTweenUntilRef.current = performance.now() + 900;
        if (typeof instance.zoomToFit === 'function') {
          instance.zoomToFit(750, 110);
        }
        return;
      }

      const targetId = teleportRequest.nodeId;
      const cleanRel = String(targetId).replace(/^file:/, '').replace(/\\/g, '/').toLowerCase();

      const target = nodes.find((n) => {
        if (!n) return false;
        if (n.id === targetId) return true;
        const fp = String(n.file_path || n.metadata?.file_path || '').replace(/\\/g, '/').toLowerCase();
        if (fp && (fp === cleanRel || fp.endsWith('/' + cleanRel))) return true;
        const nid = String(n.id || '').replace(/^file:/, '').replace(/\\/g, '/').toLowerCase();
        return nid === cleanRel || nid.endsWith('/' + cleanRel);
      });

      if (!target || typeof target.x !== 'number' || !Number.isFinite(target.x)) {
        if (attempts < 8) {
          attempts += 1;
          setTimeout(tryFocus, 200);
        }
        return;
      }

      const nx = target.x || 0;
      const ny = target.y || 0;
      const nz = target.z || 0;

      // Preserve current camera viewing angle so the camera never snaps into a blind spot
      const camera = instance.camera?.();
      const controls = instance.controls?.();
      const curCamPos = camera ? camera.position : new THREE.Vector3(340, 220, 360);
      const curTarget = controls ? controls.target : new THREE.Vector3(0, 0, 0);
      const dir = new THREE.Vector3().subVectors(curCamPos, curTarget);
      if (dir.length() < 1) {
        dir.set(1.0, 0.55, 1.0);
      }
      dir.normalize();
      if (dir.y < 0.28) {
        dir.y = 0.28;
        dir.normalize();
      }

      const distance = 260;
      cameraTweenUntilRef.current = performance.now() + 950;
      instance.cameraPosition(
        {
          x: nx + dir.x * distance,
          y: ny + dir.y * distance,
          z: nz + dir.z * distance
        },
        { x: nx, y: ny, z: nz },
        850
      );
    };

    const timer = setTimeout(tryFocus, initialDelay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [teleportRequest]);

  // Dynamic Selection Cursor Update (0ms, 60fps in-place update without canvas recreation)
  useEffect(() => {
    selectedNodeRef.current = selectedNode;
    const selGroup = selectionGroupRef.current;
    const graph = graphInstanceRef.current;
    if (!selGroup || !graph) return;

    const targetId = typeof selectedNode === 'string' ? selectedNode : selectedNode?.id;
    if (!targetId) {
      selGroup.visible = false;
      const allNodes = graph.graphData()?.nodes || [];
      for (let i = 0; i < allNodes.length; i++) {
        const nativeLabel = allNodes[i]?.__threeObj?.userData?.labelSprite;
        if (nativeLabel) nativeLabel.visible = true;
      }
      updateSpritesLOD();
      if (typeof graph.linkOpacity === 'function') graph.linkOpacity(graph.linkOpacity());
      if (typeof graph.linkWidth === 'function') graph.linkWidth(graph.linkWidth());
      return;
    }

    const nodes = graph.graphData()?.nodes || [];

    // Always restore any previously hidden native node labelSprites before updating selection
    for (let i = 0; i < nodes.length; i++) {
      const nativeLabel = nodes[i]?.__threeObj?.userData?.labelSprite;
      if (nativeLabel) {
        nativeLabel.visible = true;
      }
    }

    // Only render the 3D selection ring if the node actually exists in the currently rendered scene
    const foundNode =
      nodes.find((n) => n.id === targetId) ||
      gitCommitNodesMapRef.current.get(targetId) ||
      null;

    if (foundNode && foundNode.x !== undefined && foundNode.y !== undefined && foundNode.z !== undefined) {
      selGroup.position.set(foundNode.x, foundNode.y, foundNode.z);
      selGroup.visible = true;

      // Hide the node's own permanent labelSprite while the selection badge is active to prevent duplicate overlapping labels
      const selectedNativeLabel = foundNode.__threeObj?.userData?.labelSprite;
      if (selectedNativeLabel) {
        selectedNativeLabel.visible = false;
      }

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

      const isCommitNode = Boolean(foundNode.type === 'commit' || targetId.startsWith('commit:'));
      const labelText = foundNode.name || foundNode.label || foundNode.id;
      const isContainer = Boolean(
        foundNode.is_container ||
        foundNode.hierarchy?.has_descendants ||
        (foundNode.metrics?.files_count > 0)
      );
      const totalFiles = foundNode.hierarchy?.total_files || foundNode.metrics?.files_count || 0;
      const subdirsCount = foundNode.hierarchy?.subdirs_count || 0;
      const isHotspotNode = Boolean(
        foundNode.git?.risk_level === 'critical' ||
        foundNode.git?.risk_level === 'high' ||
        (foundNode.metrics?.churn_score || 0) >= 60
      );

      const baseTypeLabel = foundNode.type_label || foundNode.symbol_type || foundNode.type || '';
      const typeLabel = isCommitNode
        ? `FIXADO EM EVIDÊNCIA • ${foundNode.metadata?.files_changed_count || foundNode.metadata?.files_modified?.length || 0} arquivos`
        : isContainer
          ? `${totalFiles} arquivos${subdirsCount > 0 ? ` • ${subdirsCount} subpastas` : ''}`
          : isHotspotNode
            ? (baseTypeLabel ? `Ponto Quente • ${baseTypeLabel}` : 'Ponto Quente')
            : baseTypeLabel;

      const sprite = createTextSprite(labelText, isCommitNode ? '#f8fafc' : (isHotspotNode ? '#f87171' : '#38bdf8'), 14, typeLabel);
      sprite.position.set(0, isCommitNode ? -9.5 : -5.8, 0);
      selGroup.add(sprite);
      selectionSpriteRef.current = sprite;
    } else {
      selGroup.visible = false;
    }

    // Update Connected Neighbors Set for GPU Dimming / Spotlighting
    const neighborSet = new Set();
    if (targetId) {
      neighborSet.add(targetId);
      const edges = graphData?.edges || [];
      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        const s = typeof edge.source === 'object' ? edge.source?.id : edge.source;
        const t = typeof edge.target === 'object' ? edge.target?.id : edge.target;
        if (s === targetId && t) neighborSet.add(t);
        if (t === targetId && s) neighborSet.add(s);
      }
    }
    connectedNeighborIdsRef.current = neighborSet;

    if (renderGitConstellationRef.current) {
      renderGitConstellationRef.current();
    }
    renderBoundingBoxesInScene();
    updateSpritesLOD();
    if (typeof graph.linkOpacity === 'function') graph.linkOpacity(graph.linkOpacity());
    if (typeof graph.linkWidth === 'function') graph.linkWidth(graph.linkWidth());
  }, [selectedNode, updateSpritesLOD, renderBoundingBoxesInScene, graphData?.edges]);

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
    if (renderGitConstellationRef.current) {
      renderGitConstellationRef.current();
    }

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
    autoRotateRef.current = autoRotate;
    if (autoRotate) {
      // Start orbiting immediately when user explicitly turns Orbit on
      lastUserInteractionRef.current = -10000;
    } else {
      currentOrbitSpeedRef.current = 0;
      isActivelyOrbitingRef.current = false;
      setIsActivelyOrbiting(false);
    }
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
    setHasPinnedNodes(false);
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
      if (!showPrismsRef.current || !graphInstanceRef.current) return null;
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
      if (!showPrismsRef.current || !graphInstanceRef.current) return null;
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

    const getRaycastGitNode = (e) => {
      if (!graphInstanceRef.current) return null;
      const meshes = gitInteractiveMeshesRef.current || [];
      if (meshes.length === 0) return null;
      const camera = graphInstanceRef.current.camera();
      if (!camera) return null;

      const rect = elem.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      const intersects = raycaster.intersectObjects(meshes, true);
      if (intersects.length > 0) {
        let hit = intersects[0].object;
        while (hit && !hit.userData?.isGitConstellationNode && hit.parent) {
          hit = hit.parent;
        }
        return hit?.userData?.isGitConstellationNode ? hit : null;
      }
      return null;
    };

    const getGraphNodeAtPointer = (e) => {
      if (hoveredForceNodeRef.current && hoveredForceNodeRef.current.type !== 'commit') {
        return hoveredForceNodeRef.current;
      }
      const graph = graphInstanceRef.current;
      const camera = graph?.camera();
      if (!graph || !camera) return null;

      const rect = elem.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let closestNode = null;
      let bestDist = 28;

      const gNodes = graph.graphData()?.nodes || [];
      gNodes.forEach((n) => {
        if (n.x === undefined || n.y === undefined || n.z === undefined || n.type === 'commit') return;
        const v = new THREE.Vector3(n.x, n.y, n.z).project(camera);
        if (v.z > 1) return;
        const sx = ((v.x + 1) / 2) * rect.width;
        const sy = ((-v.y + 1) / 2) * rect.height;
        const d = Math.hypot(px - sx, py - sy);
        if (d < bestDist) {
          bestDist = d;
          closestNode = n;
        }
      });
      return closestNode;
    };

    const handlePointerDown = (e) => {
      if (e.button !== 0) return;

      // 0. Check 3D Git Constellation Crystal or Inner Subgraph Micro-Node Click / Double-Click / Drag
      const gitHit = getRaycastGitNode(e);
      if (gitHit && gitHit.userData?.nodeData) {
        const nodeData = gitHit.userData.nodeData;
        const now = Date.now();
        lastCustomMeshClickTimeRef.current = now;

        const isDouble = lastClickedNodeIdRef.current === nodeData.id && (now - lastClickTimeRef.current < 450);
        lastClickTimeRef.current = now;
        lastClickedNodeIdRef.current = nodeData.id;

        if (isDouble) {
          if (singleClickTimerRef.current) {
            clearTimeout(singleClickTimerRef.current);
            singleClickTimerRef.current = null;
          }
          if (enterScopeRef.current) {
            enterScopeRef.current(nodeData.id);
          }
          return;
        }

        selectedNodeRef.current = nodeData;
        if (selectCallbackRef.current) {
          selectCallbackRef.current(nodeData);
        }
        if (renderGitConstellationRef.current) {
          renderGitConstellationRef.current();
        }
        return;
      }

      // 1. Check Corner Resizing Handle
      const handle = getRaycastHandle(e);
      if (handle) {
        lastCustomMeshClickTimeRef.current = Date.now();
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
        lastCustomMeshClickTimeRef.current = Date.now();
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

      // Hover check for 3D Git Constellation Crystals & Inner Subgraph Nodes
      const gitHit = getRaycastGitNode(e);
      if (gitHit && gitHit.userData?.nodeData) {
        const nd = gitHit.userData.nodeData;
        elem.style.cursor = 'pointer';
        if (hoveredGitNodeIdRef.current !== nd.id) {
          hoveredGitNodeIdRef.current = nd.id;
          setHoveredGitNode(nd);
          if (renderGitConstellationRef.current) {
            renderGitConstellationRef.current();
          }
        }
        if (nd.type === 'commit') {
          setCornerHint(null);
        } else {
          setCornerHint(
            `🧬 Subgrafo Interno: ${nd.name || nd.id} • Clique para inspecionar, Duplo-clique para mergulhar`
          );
        }
        return;
      } else if (hoveredGitNodeIdRef.current) {
        hoveredGitNodeIdRef.current = null;
        setHoveredGitNode(null);
        if (renderGitConstellationRef.current) {
          renderGitConstellationRef.current();
        }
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

    elem.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      elem.removeEventListener('pointerdown', handlePointerDown, true);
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
            className={`flex items-center gap-2 p-1.5 px-3 rounded-xl bg-dark-950/80 text-white font-mono text-xs shadow-xl backdrop-blur-md transition-all ${currentScope.startsWith('commit:')
                ? 'border border-purple-500/40 shadow-purple-950/40'
                : 'border border-white/10 shadow-black/40'
              }`}
          >
            <button
              onClick={onGoBackScope}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg font-medium text-[11px] transition-all cursor-pointer active:scale-95 ${currentScope.startsWith('commit:')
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
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer truncate max-w-[120px] ${isLast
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

        {/* Unpin Fixed Nodes Button (Only appears when user actually pinned a node) */}
        {hasPinnedNodes && (
          <button
            onClick={handleUnpinAllNodes}
            title="Soltar posições fixadas manualmente"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-dark-950/80 border border-white/10 text-slate-300 hover:text-white text-xs font-mono shadow-xl hover:bg-white/10 transition-all backdrop-blur-md cursor-pointer animate-fade-in"
          >
            <Move className="w-3 h-3 text-cyan-400" />
            <span className="text-[11px]">Soltar Fixações</span>
          </button>
        )}
      </div>

      {/* Contextual Controls Bar (Top Right) */}
      <div
        style={{ right: isDetailsPanelOpen ? '25rem' : '1rem' }}
        className="absolute top-3.5 z-20 flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-slate-800 text-slate-200 font-mono text-xs shadow-2xl backdrop-blur-md transition-all duration-300"
      >
        {/* Mode: Git -> Branch Selector */}
        {activeLens === 'git' && (
          <div className="flex items-center gap-1.5 pr-1.5 border-r border-slate-800">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
              <GitBranch className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              <span className="text-slate-500 text-[10px]">Branch:</span>
              {commitsData?.branches && commitsData.branches.length > 0 ? (
                <select
                  value={selectedGitBranch || commitsData.branch || commitsData.current_branch || ''}
                  onChange={(e) => {
                    const nextBranch = e.target.value;
                    if (onChangeGitBranch) onChangeGitBranch(nextBranch);
                  }}
                  className="bg-transparent text-slate-200 font-semibold text-[11px] focus:outline-none cursor-pointer pr-1"
                  title="Alternar branch do Git para atualizar os grafos de commits"
                >
                  {commitsData.branches.map((b) => (
                    <option key={b.name} value={b.name} className="bg-slate-950 text-slate-200">
                      {b.name}{b.is_current ? ' (atual)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-slate-200 font-semibold">
                  {selectedGitBranch || commitsData?.branch || commitsData?.current_branch || 'HEAD'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Subtle Region Prisms Toggle */}
        <button
          onClick={() => setShowPrisms((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${showPrisms
              ? 'bg-slate-800 text-slate-100 border-slate-700 shadow-sm'
              : 'text-slate-400 hover:text-white border-transparent hover:bg-slate-900'
            }`}
          title="Exibir ou ocultar as fronteiras espaciais das regiões"
        >
          <Box className="w-3.5 h-3.5 text-slate-400" />
          <span>Regiões 3D</span>
        </button>
      </div>

      <TopologyLegend
        currentScope={currentScope}
        graphData={graphData}
        showHeatmap={showHeatmap}
        position="bottom-right"
        isDetailsPanelOpen={isDetailsPanelOpen}
      />

      {/* Contextual Node Depth Revelation Pill (Reveals internal structure or locked Commit when selected) */}
      {selectedNode && (
        <div
          className={`absolute top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-2xl bg-dark-950/95 shadow-2xl backdrop-blur-xl font-mono text-xs text-white animate-fade-in pointer-events-auto ${selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:')
              ? 'border border-purple-400/60 shadow-purple-950/50'
              : 'border border-cyan-500/40'
            }`}
        >
          <div className="flex items-center gap-2">
            {selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:') ? (
              <GitBranch className="w-4 h-4 text-purple-400" />
            ) : (selectedNode.is_container || selectedNode.hierarchy?.has_descendants || (selectedNode.metrics?.files_count > 0) || selectedNode.type === 'structural_component' || selectedNode.id?.startsWith('comp:')) ? (
              <Folder className="w-4 h-4 text-cyan-400" />
            ) : (
              <FileCode className="w-4 h-4 text-slate-400" />
            )}
            <span className={`font-semibold ${selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:') ? 'text-purple-200' : 'text-cyan-200'}`}>
              {selectedNode.name || selectedNode.label || selectedNode.id}
            </span>
            {(selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:')) ? (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/40 text-[10px] font-bold uppercase">
                  Em Evidência
                </span>
                {selectedNode.metadata?.message && (
                  <span className="text-slate-300 max-w-[240px] truncate font-sans">
                    "{selectedNode.metadata.message}"
                  </span>
                )}
                <span className="text-emerald-400 font-semibold">
                  +{selectedNode.metadata?.total_lines_added || 0}
                </span>
                <span className="text-rose-400 font-semibold">
                  -{selectedNode.metadata?.total_lines_deleted || 0}
                </span>
              </div>
            ) : selectedNode.hierarchy?.total_files ? (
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

          {(selectedNode.type === 'commit' || selectedNode.id?.startsWith('commit:')) && (
            <div className="flex items-center gap-2 pl-3 border-l border-white/10">
              <button
                onClick={() => {
                  if (enterScopeRef.current) enterScopeRef.current(selectedNode.id);
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-500/25 hover:bg-purple-500/35 text-purple-200 border border-purple-400/50 transition-all cursor-pointer font-sans text-xs font-medium shadow-sm"
                title="Isolar apenas o subgrafo de arquivos modificados por este commit"
              >
                <span>Focar Subgrafo</span>
                <Move className="w-3 h-3 rotate-45" />
              </button>
            </div>
          )}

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

              <button
                onClick={() => {
                  if (onOpenElysCard) onOpenElysCard(selectedNode);
                  else if (onOpenDialogue) onOpenDialogue(selectedNode);
                }}
                className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 hover:border-slate-600 transition-all cursor-pointer font-sans text-xs font-medium shadow-sm"
                title="Consultar inteligência contextual da ELYS sobre este elemento"
              >
                <Sparkles className="w-3 h-3 text-slate-400" />
                <span>ELYS</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Commit Hover Summary Card (Appears when passing the mouse over a 3D Commit Crystal) */}
      {hoveredGitNode && hoveredGitNode.type === 'commit' && hoveredGitNode.id !== (typeof selectedNode === 'string' ? selectedNode : selectedNode?.id) && (
        <div
          className={`absolute ${selectedNode ? 'top-16' : 'top-3.5'} left-1/2 -translate-x-1/2 z-30 max-w-md px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-purple-400/50 text-white font-mono text-xs shadow-2xl backdrop-blur-xl animate-fade-in pointer-events-none`}
        >
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-1.5">
              <span className="text-purple-300 font-bold">
                💎 Commit {hoveredGitNode.metadata?.short_hash || hoveredGitNode.label}
              </span>
              {hoveredGitNode.metadata?.is_fix && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold uppercase">
                  🔧 Correção
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="text-emerald-400 font-semibold">
                +{hoveredGitNode.metadata?.total_lines_added || 0}
              </span>
              <span className="text-rose-400 font-semibold">
                -{hoveredGitNode.metadata?.total_lines_deleted || 0}
              </span>
              <span className="text-slate-400">
                • {hoveredGitNode.metadata?.files_changed_count || 0} arq.
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-100 font-sans leading-snug line-clamp-2 mb-1.5">
            "{hoveredGitNode.metadata?.message || 'Sem mensagem'}"
          </p>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/10">
            <span>
              {hoveredGitNode.metadata?.author_name || 'Autor'} • {(hoveredGitNode.metadata?.committed_at || '').slice(0, 10)}
            </span>
            <span className="text-cyan-300 font-semibold">
              Clique para fixar e inspecionar
            </span>
          </div>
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
        <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-950/90 border border-slate-800 backdrop-blur-md font-mono text-xs shadow-xl max-w-[calc(100%-240px)] animate-fade-in text-slate-300">
          {/* Collapse Button */}
          <button
            onClick={() => setIsTerritoriesCollapsed(true)}
            title="Minimizar barra de territórios"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors mr-0.5 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleResetToMacro}
            className={`px-2.5 py-1 rounded-xl transition-all text-[11px] font-medium cursor-pointer ${!focusedRegion
                ? 'bg-slate-800 text-slate-100 border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl transition-all text-[11px] font-medium border cursor-pointer ${isFocused
                    ? 'bg-slate-800 text-slate-100 border-slate-600 shadow-sm'
                    : 'text-slate-400 hover:text-white border-transparent hover:bg-slate-900'
                  }`}
                title={`Clique para focar e centralizar a câmera no prisma ${region.label} (${region.count} elementos)`}
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{
                    backgroundColor: region.color,
                    boxShadow: `0 0 5px ${region.color}60`
                  }}
                />
                <span>{region.label}</span>
                <span className="text-[10px] text-slate-500 font-normal">({region.count})</span>
                {currentScale !== 1.0 && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      handleResetScale(region.id);
                    }}
                    title="Escala customizada. Clique para resetar para 1.0x"
                    className="text-[9px] font-mono px-1 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700 ml-0.5"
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
              className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 transition-all text-[10px] font-medium cursor-pointer"
            >
              ↺ Resetar
            </button>
          )}
        </div>
      ) : (
        <button
          onClick={() => setIsTerritoriesCollapsed(false)}
          title="Expandir barra de territórios e controle de prismas 3D"
          className="absolute bottom-4 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-slate-300 hover:text-white backdrop-blur-md font-mono text-xs shadow-xl hover:bg-slate-900 transition-all cursor-pointer group animate-fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          <span className="text-[11px] font-medium">Territórios</span>
          <span className="text-[10px] text-slate-500 font-mono">({availableRegions.length})</span>
          {hasCustomScales && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Escalas customizadas ativas" />
          )}
          <ChevronUp className="w-3.5 h-3.5 text-slate-500 group-hover:text-white transition-colors ml-0.5" />
        </button>
      )}

      {/* Floating 3D Camera Controls (Bottom Right) */}
      <div
        style={{ right: isDetailsPanelOpen ? '25rem' : '1rem' }}
        className="absolute bottom-4 z-20 flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-slate-800 backdrop-blur-md font-mono text-xs shadow-xl transition-all duration-300"
      >
        <button
          onClick={handleResetToMacro}
          title="Centralizar câmera na visão geral"
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer text-[11px]"
        >
          <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden sm:inline">Centralizar</span>
        </button>

        <button
          onClick={() => setAutoRotate((prev) => !prev)}
          title={
            !autoRotate
              ? 'Ativar órbita automática dos grafos e prismas'
              : isActivelyOrbiting
                ? 'Orbitando (pausa automaticamente ao mover o mouse ou selecionar um nó; clique para desativar)'
                : 'Órbita em espera (retoma após 4s sem mexer o mouse e sem nó selecionado)'
          }
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-all cursor-pointer text-[11px] font-medium ${autoRotate
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
            }`}
        >
          <RotateCw
            className={`w-3 h-3 ${autoRotate && isActivelyOrbiting ? 'animate-spin' : ''}`}
            style={autoRotate && isActivelyOrbiting ? { animationDuration: '5s' } : undefined}
          />
          <span>{autoRotate ? 'Orbitando' : 'Órbita'}</span>
        </button>
      </div>
    </div>
  );
};
