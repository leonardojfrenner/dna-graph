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

export const DEFAULT_MACRO_LEVELS = [
  { level: 0, label: "Andar 1: Rotas & Telas", short_label: "Rotas/UI", y_offset: 110, color: "#38bdf8", description: "Rotas de API/Web, Views e Entry Points" },
  { level: 1, label: "Andar 2: Services & Regras", short_label: "Regras/Services", y_offset: 0, color: "#10b981", description: "Controllers, Services, Handlers e Domínio" },
  { level: 2, label: "Andar 3: Dados & Persistência", short_label: "Dados/Tabelas", y_offset: -110, color: "#f59e0b", description: "Models, Tabelas, Migrações e Schemas" }
];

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
  const hoveredHandleRef = useRef(null);
  const isDraggingHandleRef = useRef(false);
  const dragHandleStateRef = useRef(null);
  const isDraggingNodeRef = useRef(false);
  const selectCallbackRef = useRef(onSelectNode);
  const enterScopeRef = useRef(onEnterScope);
  const investigateImpactRef = useRef(onInvestigateImpact);
  const flowTubesGroupRef = useRef(null);

  // Active Adaptive Semantic Strata (Levels) derived from graphData or fallback to macro
  const activeLevels = useMemo(() => {
    if (graphData?.levels && Array.isArray(graphData.levels) && graphData.levels.length > 0) {
      return graphData.levels;
    }
    const boxWithLevels = graphData?.bounding_boxes?.find((b) => b.levels && b.levels.length > 0);
    if (boxWithLevels) {
      return boxWithLevels.levels;
    }
    return DEFAULT_MACRO_LEVELS;
  }, [graphData]);

  // Layer Visibility Controls
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showCommits, setShowCommits] = useState(false);
  const [showCoCommits, setShowCoCommits] = useState(false);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [layerNotification, setLayerNotification] = useState(null);
  const [cornerHint, setCornerHint] = useState(null);
  const [commitsData, setCommitsData] = useState({ commits: [], edges: [], co_commit_edges: [] });

  // 3D Controls & Physics
  const [autoRotate, setAutoRotate] = useState(false);
  const [showParticles, setShowParticles] = useState(true);
  const [selectedRegionFilter, setSelectedRegionFilter] = useState('all');
  const [selectedFloorFilter, setSelectedFloorFilter] = useState('all'); // 'all' | 0 | 1 | 2
  const [isTerritoriesCollapsed, setIsTerritoriesCollapsed] = useState(false);
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [regionScales, setRegionScales] = useState({});

  // Reset floor slice filter to 'all' whenever scope changes so user immediately sees all 3 strata of the new scope
  useEffect(() => {
    setSelectedFloorFilter('all');
  }, [currentScope]);

  const regionScalesRef = useRef(regionScales);
  useEffect(() => {
    regionScalesRef.current = regionScales;
  }, [regionScales]);

  const selectedFloorFilterRef = useRef(selectedFloorFilter);
  useEffect(() => {
    selectedFloorFilterRef.current = selectedFloorFilter;
  }, [selectedFloorFilter]);

  const handleSelectFloor = useCallback((floorLevel) => {
    setSelectedFloorFilter(floorLevel);
    if (!graphInstanceRef.current) return;
    const graph = graphInstanceRef.current;
    if (floorLevel === 'all') {
      graph.cameraPosition({ x: 0, y: 160, z: 580 }, { x: 0, y: 0, z: 0 }, 900);
    } else {
      const targetY = floorLevel === 0 ? 110 : floorLevel === 1 ? 0 : -110;
      graph.cameraPosition({ x: 0, y: targetY + 65, z: 380 }, { x: 0, y: targetY, z: 0 }, 900);
    }
  }, []);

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

  // Reset commits layer when switching database or major scope
  useEffect(() => {
    setShowCommits(false);
    setShowCoCommits(false);
    setCommitsData({ commits: [], edges: [], co_commit_edges: [] });
  }, [databaseId, currentScope]);

  // Dynamic Zoom-dependent Scale for Territory Headers: follows camera zoom smoothly
  const updateHeaderSpritesScale = useCallback(() => {
    if (!graphInstanceRef.current) return;
    const camera = graphInstanceRef.current.camera();
    if (!camera) return;

    const sprites = headerSpritesRef.current || [];
    if (sprites.length === 0) return;

    const camPos = camera.position;

    sprites.forEach((sprite) => {
      if (!sprite || !sprite.userData) return;
      const { baseWidth, baseHeight, centroid, baseYOffset } = sprite.userData;

      const spritePos = sprite.position;
      const dist = camPos.distanceTo(spritePos);

      // Suave, elegant dynamic scaling that follows zoom smoothly without being bulky
      const zoomFactor = Math.max(0.75, Math.min(2.4, Math.pow(dist / 700, 0.65)));

      sprite.scale.set(
        baseWidth * zoomFactor,
        baseHeight * zoomFactor,
        1
      );

      // Keep text gently resting right on the top surface of the prisma
      if (centroid && baseYOffset) {
        sprite.position.y = centroid.y + baseYOffset + (zoomFactor - 1) * 3;
      }
    });
  }, []);

  // Billboard Sprite suave para o Topo da Caixa Territorial (Apenas Texto Puro, Sem Card)
  const createHeaderSprite = (title, color = '#38bdf8', isGhost = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 96;

    // 100% Transparent Background - ZERO CARD, ZERO BORDERS
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle, elegant glow in region color
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = isGhost ? 4 : 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Clean, modern typography
    ctx.font = `600 32px Inter, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = isGhost ? 'rgba(148, 163, 184, 0.65)' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cleanTitle = (title || '').trim();
    ctx.fillText(cleanTitle, canvas.width / 2, canvas.height / 2);
    ctx.restore();

    // Subtle second soft pass in region color to tint the letters softly
    if (!isGhost) {
      ctx.save();
      ctx.font = `600 32px Inter, "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanTitle, canvas.width / 2, canvas.height / 2);
      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      depthTest: false,
      transparent: true,
      opacity: isGhost ? 0.4 : 0.92
    });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.renderOrder = 999;
    return sprite;
  };

  // Billboard Sprite para os Andares/Níveis horizontais (Com destaque ativo no fatiamento)
  const createLevelSprite = (label, color = '#94a3b8', isSelected = false) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 340;
    canvas.height = 60;

    ctx.fillStyle = isSelected ? 'rgba(8, 47, 73, 0.95)' : 'rgba(3, 7, 18, 0.85)';
    ctx.strokeStyle = isSelected ? '#38bdf8' : color;
    ctx.lineWidth = isSelected ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = `bold 13px "JetBrains Mono", Inter, sans-serif`;
    ctx.fillStyle = isSelected ? '#ffffff' : color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, 30);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(40, 7.2, 1);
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

  // Helper to resolve node 3D sphere object
  const createNodeObject = useCallback((node) => {
    const group = new THREE.Group();

    const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
    const isFocalCommit = isCommit && (node.id === currentScope || currentScope?.startsWith('commit:'));
    const isStructural = node.type === 'structural_component';
    const isAtomic = Boolean(node.is_atomic || node.scope_level === 'micro');
    const isBridge = Boolean(node.is_bridge);
    const isHotspot = showHeatmap && (node.id.includes('_hotspot_') || node.metadata?.risk_level === 'critical');
    const isHighRisk = showHeatmap && (node.metadata?.risk_level === 'high');

    // Spotlight Check for Data Flow Lens
    const isTensorActive = activeLens === 'data_flow' && Boolean(tensorHighlight?.activeEntity);
    const isInTensorFlow = isTensorActive && (
      tensorHighlight.participatingNodeIds?.has(node.id) ||
      (node.file_path && tensorHighlight.participatingNodeIds?.has(`file:${node.file_path}`)) ||
      (node.id.startsWith('file:') && tensorHighlight.participatingNodeIds?.has(node.id.replace('file:', '')))
    );

    // Floor Slicing Check: Ghost nodes on other floors unless they are part of active data flow
    const isFloorGhosted = selectedFloorFilter !== 'all' && node.level !== undefined && node.level !== selectedFloorFilter;
    const shouldGhost = (isTensorActive && !isInTensorFlow) || (isFloorGhosted && !isInTensorFlow);

    let baseColor = node.region_color || resolveColor(node.region || node.type);

    if (isTensorActive && isInTensorFlow) {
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

    const radius = isFocalCommit ? 4.5 : isStructural ? 3.6 : (isTensorActive && isInTensorFlow) ? 3.4 : isCommit ? 3.2 : isAtomic ? 2.0 : isBridge ? 2.2 : 2.4;

    // Core Sphere
    const sphereGeo = new THREE.SphereGeometry(radius, 24, 24);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: (isTensorActive && isInTensorFlow) ? 1.85 : isFocalCommit ? 1.25 : isHotspot ? 0.95 : isCommit ? 0.85 : isAtomic ? 0.6 : shouldGhost ? 0.04 : 0.45,
      roughness: 0.22,
      metalness: (isTensorActive && isInTensorFlow) ? 0.5 : isCommit ? 0.6 : isAtomic ? 0.4 : 0.3,
      transparent: shouldGhost,
      opacity: shouldGhost ? 0.08 : 1.0
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(sphere);

    // If Ghosted by Spotlight or Floor Slicing, skip heavy rings and return minimalist transparent node
    if (shouldGhost) {
      return group;
    }

    // Orbit Rings: Spotlight Cyan Ring for tensor nodes, Dual Gyroscopic Rings for Commit Mothership, single for structural/hotspots/bridge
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
    } else if (isStructural || isHotspot) {
      const ringGeo = new THREE.RingGeometry(radius + 0.6, radius + 1.2, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isHotspot ? '#fca5a5' : baseColor,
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

    // Outer Glow Aura
    const auraGeo = new THREE.SphereGeometry(radius * 1.3, 14, 14);
    const auraMat = new THREE.MeshBasicMaterial({
      color: (isTensorActive && isInTensorFlow) ? '#22d3ee' : isCommit ? '#c084fc' : baseColor,
      transparent: true,
      opacity: (isTensorActive && isInTensorFlow) ? 0.5 : isFocalCommit ? 0.45 : isHotspot ? 0.4 : isCommit ? 0.3 : isAtomic ? 0.2 : 0.15,
      wireframe: true
    });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    group.add(aura);

    // Label Sprite - 100% Data-Driven
    const labelText = node.label || node.name || node.id;

    if (isTensorActive && isInTensorFlow) {
      const sprite = createTextSprite(
        labelText,
        '#22d3ee',
        14,
        `🌊 DADO: ${tensorHighlight.activeEntity}`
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
        `🌿 COMMIT ${shortH}`,
        '#c084fc',
        16,
        cleanMsg ? `${cleanMsg} (${subline})` : subline
      );
      sprite.scale.set(30, 7.5, 1);
      sprite.position.set(0, -radius - 4.5, 0);
      group.add(sprite);
    } else {
      const typeLabel = node.type_label || (
        isStructural
          ? (node.region_label || 'Módulo')
          : isCommit
          ? `Commit ${node.metadata?.short_hash || ''}`
          : isAtomic
          ? `[${node.symbol_type || node.type || 'símbolo'}]`
          : isBridge
          ? 'Ponte Externa'
          : node.type === 'file'
          ? (node.region_label || 'Arquivo')
          : (node.region_label || node.type || '')
      );
      const subLabel = isStructural && node.metrics?.files_count
        ? `${typeLabel} • ${node.metrics.files_count} arquivos`
        : isAtomic && node.signature
        ? (node.signature.length > 24 ? node.signature.slice(0, 22) + '...' : node.signature)
        : isCommit && node.metadata?.message
        ? (node.metadata.message.length > 20 ? node.metadata.message.slice(0, 18) + '...' : node.metadata.message)
        : typeLabel;

      const sprite = createTextSprite(labelText, baseColor, isStructural ? 15 : isCommit ? 14 : isAtomic ? 12 : 13, subLabel);
      sprite.position.set(0, -radius - 3.5, 0);
      group.add(sprite);
    }

    return group;
  }, [showHeatmap, currentScope, activeLens, tensorHighlight, selectedFloorFilter]);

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

    const rawBoxes = graphData?.bounding_boxes || [];
    const currentScales = overrideScales || regionScalesRef.current;

    rawBoxes.forEach((box) => {
      if (selectedRegionFilter !== 'all' && box.id !== selectedRegionFilter) return;

      const isGhost = Boolean(box.is_ghost);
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

      // 1. Wireframe Box (Bounding Box do Prisma)
      const boxGeo = new THREE.BoxGeometry(W, H, D);
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      const boxLineMat = new THREE.LineBasicMaterial({
        color: boxColor,
        transparent: true,
        opacity: isGhost ? 0.05 : 0.35
      });
      const boxWireframe = new THREE.LineSegments(edgesGeo, boxLineMat);
      boxWireframe.position.set(C.x, C.y, C.z);
      territoryGroup.add(boxWireframe);

      // 2. Interactive Corner Handles (Apenas para caixas ativas, não ghost)
      if (!isGhost) {
        const cornerSize = Math.max(16, Math.min(26, W * 0.055));
        [
          [-hw, -hh, -hd], [hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd],
          [-hw, -hh, hd], [hw, -hh, hd], [-hw, hh, hd], [hw, hh, hd]
        ].forEach(([cx, cy, cz], cIdx) => {
          const cornerGeo = new THREE.BoxGeometry(cornerSize, cornerSize, cornerSize);
          const cornerMat = new THREE.MeshStandardMaterial({
            color: boxColor,
            emissive: boxColor,
            emissiveIntensity: 0.65,
            roughness: 0.2,
            metalness: 0.7,
            transparent: true,
            opacity: 0.95
          });
          const cornerMesh = new THREE.Mesh(cornerGeo, cornerMat);
          cornerMesh.position.set(C.x + cx, C.y + cy, C.z + cz);

          cornerMesh.name = `corner_handle_${box.id}_${cIdx}`;
          cornerMesh.userData = {
            isCornerHandle: true,
            regionId: box.id,
            regionLabel: box.label,
            cornerIndex: cIdx,
            centroid: C,
            currentScale: regScale,
            defaultMatColor: boxColor,
            cornerOffset: { x: cx, y: cy, z: cz }
          };

          const cornerEdge = new THREE.LineSegments(
            new THREE.EdgesGeometry(cornerGeo),
            new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })
          );
          cornerMesh.add(cornerEdge);

          territoryGroup.add(cornerMesh);
          cornerHandlesRef.current.push(cornerMesh);
        });
      }

      // 3. Top Header Label (Apenas texto suave, acompanhando a superfície do prisma)
      const headerTitle = box.label || 'Módulo';
      const headerSprite = createHeaderSprite(
        headerTitle,
        boxColor,
        isGhost
      );

      const baseWidth = Math.max(90, Math.min(160, W * 0.35));
      const baseHeight = baseWidth * (96 / 512);
      const baseYOffset = hh + (baseHeight / 2) + 2;

      headerSprite.userData = {
        isHeaderSprite: true,
        regionId: box.id,
        baseWidth,
        baseHeight,
        baseYOffset,
        centroid: C
      };

      headerSprite.scale.set(baseWidth, baseHeight, 1);
      headerSprite.position.set(C.x, C.y + baseYOffset, C.z);
      territoryGroup.add(headerSprite);
      headerSpritesRef.current.push(headerSprite);

      // 4. Horizontal Level Planes (Pisos Holográficos de Vidro 3D + Grid Blueprint)
      if (!isGhost) {
        const levels = (box.levels && box.levels.length > 0) ? box.levels : activeLevels;

        levels.forEach((lvl) => {
          const yOffset = lvl.y_offset !== undefined ? lvl.y_offset : (lvl.level === 0 ? 110 : lvl.level === 1 ? 0 : -110);
          const levelY = C.y + (yOffset * regScale);

          const isCurrentFloorSelected = selectedFloorFilter === lvl.level;
          const isAllFloors = selectedFloorFilter === 'all';

          // 4.1. Plano Translúcido de Vidro Holográfico
          const glassGeo = new THREE.PlaneGeometry(W - 4, D - 4);
          const glassMat = new THREE.MeshBasicMaterial({
            color: boxColor,
            transparent: true,
            opacity: isCurrentFloorSelected ? 0.16 : isAllFloors ? 0.045 : 0.012,
            side: THREE.DoubleSide,
            depthWrite: false
          });
          const glassMesh = new THREE.Mesh(glassGeo, glassMat);
          glassMesh.rotation.x = -Math.PI / 2;
          glassMesh.position.set(C.x, levelY, C.z);
          territoryGroup.add(glassMesh);

          // 4.2. Malha de Grid Blueprint
          const gridHelper = new THREE.GridHelper(Math.max(W, D), 8, boxColor, boxColor);
          gridHelper.position.set(C.x, levelY, C.z);
          if (gridHelper.material) {
            gridHelper.material.transparent = true;
            gridHelper.material.opacity = isCurrentFloorSelected ? 0.28 : isAllFloors ? 0.10 : 0.02;
            gridHelper.material.depthWrite = false;
          }
          territoryGroup.add(gridHelper);

          // 4.3. Borda Perimetral do Piso
          const pts = [
            new THREE.Vector3(C.x - hw, levelY, C.z - hd),
            new THREE.Vector3(C.x + hw, levelY, C.z - hd),
            new THREE.Vector3(C.x + hw, levelY, C.z + hd),
            new THREE.Vector3(C.x - hw, levelY, C.z + hd),
            new THREE.Vector3(C.x - hw, levelY, C.z - hd)
          ];
          const planeGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const planeMat = new THREE.LineBasicMaterial({
            color: isCurrentFloorSelected ? '#ffffff' : boxColor,
            transparent: true,
            opacity: isCurrentFloorSelected ? 0.65 : isAllFloors ? 0.28 : 0.06
          });
          const planeLine = new THREE.Line(planeGeo, planeMat);
          territoryGroup.add(planeLine);

          // 4.4. Etiqueta / Sprite do Andar (Adaptativo ao Nível de Escopo)
          const lvlSprite = createLevelSprite(
            lvl.label,
            isCurrentFloorSelected ? '#38bdf8' : (lvl.color || boxColor),
            isCurrentFloorSelected
          );
          lvlSprite.position.set(C.x - hw - 22, levelY, C.z - hd);
          territoryGroup.add(lvlSprite);
        });
      }

      boxesGroup.add(territoryGroup);
    });

    scene.add(boxesGroup);
    updateHeaderSpritesScale();
  }, [graphData, activeLevels, selectedRegionFilter, selectedFloorFilter, updateHeaderSpritesScale]);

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

    // Filter base nodes
    const filteredNodes = graphData.nodes.filter((node) => {
      const isCommit = node.type === 'commit' || node.id?.startsWith('commit:') || node.isCommit;
      if (filterStatus !== 'all' && node.status !== filterStatus) return false;
      if (filterLevel === 'macro' && node.level > 1) return false;
      if (filterLevel === 'micro' && node.level <= 1) return false;
      if (selectedRegionFilter !== 'all' && node.region !== selectedRegionFilter && !isCommit) return false;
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

    let lastClickTime = 0;
    let lastClickedNodeId = null;

    const graph = ForceGraph3D()(elem)
      .width(width)
      .height(height)
      .backgroundColor('#030712')
      .showNavInfo(false)
      .graphData({ nodes: nodes3D, links: links3D })
      .nodeId('id')
      .nodeThreeObject(createNodeObject)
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
      .linkOpacity(0.9)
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
            <span style="color: #c084fc; font-weight: bold;">🌿 Modificação Git:</span> ${link.label || ''}
          </div>`;
        }
        if (link.type === 'comitado_junto') {
          return `<div style="background: rgba(15, 23, 42, 0.95); border: 1px solid #818cf8; padding: 4px 8px; border-radius: 8px; font-family: monospace; font-size: 11px; color: #c7d2fe;">
            ⚡ Co-commit frequente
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
      // Node interaction
      .onNodeClick((node, event) => {
        const now = Date.now();
        const isDouble = lastClickedNodeId === node.id && now - lastClickTime < 500;
        lastClickTime = now;
        lastClickedNodeId = node.id;

        if (isDouble) {
          if (node.type === 'structural_component' || node.id?.startsWith('comp:')) {
            if (enterScopeRef.current) enterScopeRef.current(node.id);
          } else if (node.type === 'commit' || node.id?.startsWith('commit:')) {
            if (enterScopeRef.current) enterScopeRef.current(node.id);
          } else if (node.type === 'file' || node.id?.startsWith('file:')) {
            // Drill down into File Micro Scope (atomic functions, classes, tables, routes)
            if (enterScopeRef.current) enterScopeRef.current(node.id);
          }
          return;
        }

        // Single-Click: Selection + Smooth Camera Fly-To
        if (selectCallbackRef.current) {
          selectCallbackRef.current(node);
        }

        const distance = 140;
        const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
        graph.cameraPosition(
          { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
          node,
          1000
        );
      })
      .onBackgroundClick(() => {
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
      controls.autoRotateSpeed = 0.8;
      controls.enableDamping = true;
      controls.dampingFactor = 0.1;

      onControlsChange = () => {
        updateHeaderSpritesScale();
      };
      controls.addEventListener('change', onControlsChange);
    }

    graphInstanceRef.current = graph;

    // Render Bounding Boxes & Flow Tubes in Three.js Scene
    renderBoundingBoxesInScene();
    renderFlowTubesInScene();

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
          updateHeaderSpritesScale();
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
        updateHeaderSpritesScale();
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      if (controls && onControlsChange) {
        controls.removeEventListener('change', onControlsChange);
      }
      if (graphInstanceRef.current) {
        graphInstanceRef.current._destructor && graphInstanceRef.current._destructor();
      }
    };
  }, [
    graphData,
    filterStatus,
    filterLevel,
    selectedRegionFilter,
    selectedFloorFilter,
    searchQuery,
    showParticles,
    showCommits,
    showCoCommits,
    commitsData,
    createNodeObject,
    updateHeaderSpritesScale,
    renderFlowTubesInScene
  ]);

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
  }, [regionScales, renderBoundingBoxesInScene, renderFlowTubesInScene, selectedFloorFilter, activeLens, tensorHighlight]);

  // Sync auto-rotation state
  useEffect(() => {
    if (graphInstanceRef.current && graphInstanceRef.current.controls()) {
      graphInstanceRef.current.controls().autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Sync zoom reset trigger
  useEffect(() => {
    if (graphInstanceRef.current) {
      graphInstanceRef.current.zoomToFit(1000, 80);
    }
  }, [zoomResetTrigger]);

  const handleResetCamera = () => {
    if (graphInstanceRef.current) {
      graphInstanceRef.current.zoomToFit(1200, 90);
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

    const handlePointerDown = (e) => {
      if (e.button !== 0) return;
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

      // Hover check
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
      } else {
        if (hoveredHandleRef.current) {
          if (hoveredHandleRef.current.material) {
            hoveredHandleRef.current.material.emissiveIntensity = 0.65;
            hoveredHandleRef.current.scale.set(1, 1, 1);
          }
          hoveredHandleRef.current = null;
          elem.style.cursor = 'default';
          setCornerHint(null);
        }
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
  }, [renderBoundingBoxesInScene]);

  // Wheel Gesture Listener for Shift + Scroll continuous smooth scaling
  useEffect(() => {
    const elem = containerRef.current;
    if (!elem) return;

    const handleWheel = (e) => {
      if (!e.shiftKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      const targetReg = hoveredRegion || (selectedRegionFilter !== 'all' ? selectedRegionFilter : null);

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
  }, [hoveredRegion, selectedRegionFilter, availableRegions, handleContinuousScale]);

  return (
    <div className="w-full h-full relative bg-[#030712] overflow-hidden select-none">
      {/* 3D Force Graph WebGL Canvas Host */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Floating Controls: Breadcrumbs & Selection Reset */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-2rem)]">
        {currentScope && (
          <div
            className={`flex items-center gap-2 p-1.5 px-3 rounded-xl bg-dark-950/90 text-white font-mono text-xs shadow-2xl backdrop-blur-md transition-all ${
              currentScope.startsWith('commit:')
                ? 'border border-purple-500/50 shadow-purple-950/50'
                : 'border border-cyan-500/40 shadow-cyan-950/50'
            }`}
          >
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
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto max-w-[420px]">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                const isCommitCrumb = crumb.id?.startsWith('commit:') || crumb.label?.startsWith('🌿');
                const labelText =
                  idx === 0
                    ? '🏠 Macro'
                    : isCommitCrumb
                    ? crumb.label.startsWith('🌿')
                      ? crumb.label
                      : `🌿 ${crumb.label}`
                    : `📁 ${crumb.label}`;

                return (
                  <React.Fragment key={crumb.id || idx}>
                    {idx > 0 && <span className="text-slate-500">/</span>}
                    <button
                      onClick={() => onNavigateBreadcrumb && onNavigateBreadcrumb(crumb)}
                      className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer truncate max-w-[130px] ${
                        isLast
                          ? isCommitCrumb
                            ? 'text-purple-300 font-bold bg-purple-500/20 border border-purple-500/40'
                            : 'text-cyan-300 font-bold bg-cyan-500/20 border border-cyan-500/30'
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

        {/* Clear Selection Button */}
        {selectedNode && (
          <button
            onClick={() => {
              if (onResetAllFilters) onResetAllFilters();
              onSelectNode(null);
            }}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-dark-950/90 border border-white/25 text-white text-xs font-mono font-medium shadow-2xl hover:bg-white/15 hover:border-white/40 transition-all backdrop-blur-md cursor-pointer"
          >
            <X className="w-4 h-4 text-slate-300" />
            <span>Desmarcar Nó</span>
          </button>
        )}

        {/* Unpin Fixed Nodes Button */}
        <button
          onClick={handleUnpinAllNodes}
          title="Soltar todas as posições fixadas manualmente por arraste"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-950/90 border border-white/20 text-slate-300 hover:text-white text-xs font-mono shadow-2xl hover:bg-white/10 transition-all backdrop-blur-md cursor-pointer"
        >
          <Move className="w-3.5 h-3.5 text-cyan-400" />
          <span>Soltar Fixações</span>
        </button>
      </div>

      {/* Floating Layer & Stratum Floor Controls (Top Right) */}
      <div className="absolute top-4 right-4 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-240px)] justify-end">
        {/* Floor Slicing Controls (Estratos Arquiteturais 3D Adaptativos) */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-dark-950/90 border border-white/15 text-white font-mono text-xs shadow-2xl backdrop-blur-md">
          <span className="text-[10px] text-slate-400 font-semibold px-2 uppercase tracking-wider flex items-center gap-1">
            <Layers className="w-3 h-3 text-cyan-400" />
            <span>Andares:</span>
          </span>
          <button
            onClick={() => handleSelectFloor('all')}
            className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedFloorFilter === 'all'
                ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/10'
            }`}
            title="Exibir todos os andares arquiteturais simultaneamente"
          >
            🏢 Todos
          </button>
          {activeLevels.map((lvl) => {
            const isSelected = selectedFloorFilter === lvl.level;
            const icon = lvl.level === 0 ? '⬆️' : lvl.level === 1 ? '⚙️' : '⬇️';
            const displayLabel = lvl.short_label || lvl.label.replace(/^Andar \d+:\s*/, '');
            const colorClass = lvl.level === 0
              ? (isSelected ? 'bg-sky-500/30 text-sky-200 border-sky-500/50 shadow-sm' : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10')
              : lvl.level === 1
              ? (isSelected ? 'bg-emerald-500/30 text-emerald-200 border-emerald-500/50 shadow-sm' : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10')
              : (isSelected ? 'bg-amber-500/30 text-amber-200 border-amber-500/50 shadow-sm' : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10');

            return (
              <button
                key={lvl.level}
                onClick={() => handleSelectFloor(lvl.level)}
                className={`px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${colorClass}`}
                title={`${lvl.label} (Y = ${lvl.level === 0 ? '+110' : lvl.level === 1 ? '0' : '-110'})${lvl.description ? ` - ${lvl.description}` : ''}`}
              >
                {icon} {displayLabel}
              </button>
            );
          })}
        </div>

        {/* Floating Layer Controls */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-dark-950/90 border border-white/15 text-white font-mono text-xs shadow-2xl backdrop-blur-md">
          {/* Switch to 2D Tactical Perspective */}
          {onViewModeChange && (
            <button
              onClick={() => onViewModeChange('2d')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-500/50 shadow-sm shadow-cyan-900/40 transition-all cursor-pointer"
              title="Alternar para a perspectiva tática 2D (Cytoscape)"
            >
              <span>🗺️ 2D Tático</span>
            </button>
          )}

          {/* Topologia Base */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 select-none cursor-default"
            title="Camada de Topologia Estrutural 3D (Sempre ativa)"
          >
            <span>🏢 Topologia</span>
          </div>

          {/* Churn Heatmap Toggle */}
          <button
            onClick={() => setShowHeatmap((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              showHeatmap
                ? 'bg-orange-500/30 text-orange-200 border-orange-500/50 shadow-sm shadow-orange-500/30'
                : 'text-slate-400 hover:text-white border-transparent hover:bg-white/10'
            }`}
            title="Ativar/Desativar anéis térmicos e auras de Churn em nós de risco"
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
            title="Exibir nós orbitais de commits históricos conectados aos nós do prisma 3D"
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
      </div>

      {/* Guia de Cores, Níveis & Símbolos no Prisma (3D Corner Legend) */}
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

      {/* Corner Resize Hint Banner */}
      {cornerHint && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-dark-950/95 border border-cyan-500/50 text-cyan-200 font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 animate-fade-in">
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
        <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-dark-950/90 border border-white/15 backdrop-blur-md font-mono text-xs shadow-2xl max-w-[calc(100%-220px)] animate-fade-in">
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
          >
            🌐 Todos ({graphData?.nodes?.length || 0})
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
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 bg-black/60 rounded-xl px-2 py-0.5 border border-white/10 ml-1 shadow-inner"
                >
                  <input
                    type="range"
                    min="0.4"
                    max="3.0"
                    step="0.02"
                    value={currentScale}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      handleContinuousScale(region.id, val);
                    }}
                    onPointerUp={handleScaleCommit}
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
          title="Expandir barra de territórios e controle de prismas 3D"
          className="absolute bottom-4 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-dark-950/90 border border-white/15 text-slate-300 hover:text-white backdrop-blur-md font-mono text-xs shadow-2xl hover:bg-dark-900 transition-all cursor-pointer group animate-fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_8px_#c084fc]" />
          <span className="text-[11px] font-semibold">🌐 Territórios & Prismas 3D</span>
          <span className="text-[10px] text-slate-400 font-mono">({availableRegions.length})</span>
          {hasCustomScales && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Escalas customizadas ativas" />
          )}
          <ChevronUp className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors ml-0.5" />
        </button>
      )}

      {/* Floating 3D Camera Controls (Bottom Right) */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2 p-1.5 rounded-2xl bg-dark-950/90 border border-white/15 backdrop-blur-md font-mono text-xs shadow-2xl">
        <button
          onClick={handleResetCamera}
          title="Recentralizar Câmera 3D"
          className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setAutoRotate(!autoRotate)}
          title="Alternar Rotação Cósmica Automática"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-[11px] font-semibold ${
            autoRotate
              ? 'bg-purple-600/30 text-purple-200 border-purple-500/50 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
          }`}
        >
          <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
          <span>{autoRotate ? 'Orbitando' : 'Órbita'}</span>
        </button>

        <button
          onClick={() => setShowParticles(!showParticles)}
          title="Ativar/Desativar Feixes Luminosos de Pontes"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-[11px] font-semibold ${
            showParticles
              ? 'bg-cyan-600/30 text-cyan-200 border-cyan-500/50 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Feixes</span>
        </button>
      </div>
    </div>
  );
};
