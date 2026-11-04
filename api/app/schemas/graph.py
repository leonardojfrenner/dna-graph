from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

NodeType = str
NodeStatus = Literal["pending", "in_progress", "completed", "blocked"]

class Node(BaseModel):
    id: str
    name: str
    label: Optional[str] = None
    type: NodeType = "Feature"
    status: NodeStatus = "pending"
    description: str = ""
    level: int = 0
    region: Optional[str] = "backend"
    region_label: Optional[str] = None
    region_color: Optional[str] = None
    region_centroid: Optional[Dict[str, Any]] = None
    box_id: Optional[str] = None
    scope_level: Optional[str] = "macro"  # 'macro' | 'meso' | 'micro'
    parent_id: Optional[str] = None
    file_path: Optional[str] = None
    signature: Optional[str] = None
    symbol_type: Optional[str] = None
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    is_atomic: Optional[bool] = False
    is_container: Optional[bool] = False
    is_ghost: Optional[bool] = False
    hierarchy: Optional[Dict[str, Any]] = None
    metrics: Optional[Dict[str, Any]] = Field(default_factory=dict)
    x: Optional[float] = None
    y: Optional[float] = None
    z: Optional[float] = None
    fx: Optional[float] = None
    fy: Optional[float] = None
    fz: Optional[float] = None
    epistemic_state: Optional[str] = "observed"  # 'observed', 'inferred', 'corroborated'
    is_cognitive: Optional[bool] = False
    node_category: Optional[str] = "code_entity"  # 'code_entity', 'architectural_concept', 'business_knowledge'
    evidence_reference: Optional[str] = None
    justification: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)

class Edge(BaseModel):
    id: Optional[str] = None
    source: str
    target: str
    type: str = "relates_to"
    label: Optional[str] = None
    directed: bool = True
    weight: Optional[int] = 1
    is_bridge: Optional[bool] = False
    is_cross_region: Optional[bool] = False
    cross_regions: Optional[List[str]] = Field(default_factory=list)
    confidence_level: Optional[int] = 1  # 1: Confirmada, 2: Inferida, 3: Potencial, 4: Zona de Incerteza
    confidence_label: Optional[str] = "Confirmada"
    evidence_text: Optional[str] = None
    epistemic_state: Optional[str] = "observed"  # 'observed', 'inferred', 'corroborated', 'contradicted', 'invalidated', 'unknown'
    is_cognitive: Optional[bool] = False
    confidence_score: Optional[float] = 1.0
    justification: Optional[str] = None
    evidence_reference: Optional[str] = None
    cycle_id: Optional[str] = None

class GraphStats(BaseModel):
    nodes_count: int = 0
    relationships_count: int = 0
    completed: int = 0
    in_progress: int = 0
    pending: int = 0
    blocked: int = 0
    completion_percentage: float = 0.0
    regions: Optional[Dict[str, int]] = Field(default_factory=dict)
    regions_list: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    bounding_boxes_count: Optional[int] = 0
    cognitive_relations_count: Optional[int] = 0
    inferred_relations_count: Optional[int] = 0
    corroborated_relations_count: Optional[int] = 0
    cognitive_nodes_count: Optional[int] = 0

class LevelDefinition(BaseModel):
    level: int
    label: str
    short_label: Optional[str] = None
    y_offset: float = 0.0
    color: Optional[str] = None
    description: Optional[str] = None

class GraphResponse(BaseModel):
    database_id: str
    nodes: List[Node]
    edges: List[Edge]
    stats: GraphStats
    bounding_boxes: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    levels: Optional[List[Dict[str, Any]]] = Field(default_factory=list)

class DatabaseInfo(BaseModel):
    id: str
    filename: str
    title: str
    status: Literal["processed", "unprocessed", "processing", "error"] = "unprocessed"
    last_processed: Optional[str] = None
    node_count: int = 0
    relationship_count: int = 0
    completion_percentage: float = 0.0
    file_size_bytes: int = 0
    error_message: Optional[str] = None

class StatusUpdateRequest(BaseModel):
    status: NodeStatus

class NodeDetailResponse(BaseModel):
    node: Node
    depends_on: List[Node] = []
    blocks: List[Node] = []
    sub_nodes: List[Node] = []
    parent_node: Optional[Node] = None

class HealthResponse(BaseModel):
    status: str = "ok"
    api: str = "connected"
    llm_configured: bool
    model: str
    databases_count: int

class ProjectLinkRequest(BaseModel):
    project_path: str

class ProjectConfigResponse(BaseModel):
    project_path: str
    project_name: str
    databases: List[DatabaseInfo] = []

class ExpandTopologyRequest(BaseModel):
    node_id: str
    visible_node_ids: List[str] = Field(default_factory=list)

class CollapseTopologyRequest(BaseModel):
    node_id: str
    visible_node_ids: List[str] = Field(default_factory=list)

class TopologyMacroResponse(BaseModel):
    project_id: str
    nodes: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]
    stats: Dict[str, Any]
    bounding_boxes: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    levels: Optional[List[Dict[str, Any]]] = Field(default_factory=list)

class TopologyExpandResponse(BaseModel):
    expanded_node_id: str
    new_nodes: List[Dict[str, Any]]
    new_edges: List[Dict[str, Any]]
    edges_to_remove: List[str]

class TopologyCollapseResponse(BaseModel):
    collapsed_node_id: str
    edges_to_restore: List[Dict[str, Any]]

class TopologyImpactResponse(BaseModel):
    root_id: str
    nodes: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]
    stats: Dict[str, Any]
    bounding_boxes: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    levels: Optional[List[Dict[str, Any]]] = Field(default_factory=list)

class TopologyScopeResponse(BaseModel):
    project_id: str
    component_id: str
    breadcrumbs: List[Dict[str, Any]]
    nodes: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]
    stats: Dict[str, Any]
    bounding_boxes: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    levels: Optional[List[Dict[str, Any]]] = Field(default_factory=list)

class GitSubgraphRequest(BaseModel):
    visible_file_paths: List[str] = Field(default_factory=list)
    limit_per_file: int = 3
    max_total_commits: int = 15
    branch: Optional[str] = None

class GitSubgraphResponse(BaseModel):
    commits: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]
    co_commit_edges: List[Dict[str, Any]] = []
    inner_nodes: List[Dict[str, Any]] = Field(default_factory=list)
    inner_edges: List[Dict[str, Any]] = Field(default_factory=list)
    branch: Optional[str] = None
    current_branch: Optional[str] = None
    branches: List[Dict[str, Any]] = Field(default_factory=list)

class CommitDiffResponse(BaseModel):
    commit_hash: str
    relative_path: Optional[str] = None
    diff: str
    author: Optional[str] = None
    date: Optional[str] = None
    message: Optional[str] = None

class CognitiveSynthesizeRequest(BaseModel):
    layer: Optional[str] = None  # Se None, sintetiza todas ('overview', 'domains', 'architecture', 'components')

class CognitiveMemoryItem(BaseModel):
    layer: str
    relative_path: str
    file_path: Optional[str] = None
    exists: bool = False
    lines_count: int = 0
    size_bytes: int = 0
    wiki_links_count: int = 0
    content_hash: Optional[str] = None
    last_updated: Optional[str] = None
    error: Optional[str] = None

class CognitiveSynthesizeResponse(BaseModel):
    project_id: str
    layers: Dict[str, Any]
    total_layers: int
    successful_layers: int

class CognitiveLayerContentResponse(BaseModel):
    layer: str
    relative_path: str
    frontmatter: Dict[str, Any] = Field(default_factory=dict)
    body: str
    full_content: str
    wiki_links: List[str] = Field(default_factory=list)

# Schemas do Ciclo Cognitivo Iterativo (Fase 5 - Mente Cognitiva Universal)
class CognitiveCycleStartRequest(BaseModel):
    region_id: str
    region_name: Optional[str] = None
    objective: Optional[str] = None
    max_rounds: int = 3
    budget_tokens: int = 16000

class CognitiveCycleResponse(BaseModel):
    id: str
    project_id: str
    region_id: str
    region_name: str
    objective: str
    status: str
    current_round: int
    max_rounds: int
    budget_tokens: int
    tokens_used: int
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

class CognitiveRoundResponse(BaseModel):
    id: str
    cycle_id: str
    round_number: int
    objective: str
    questions: List[str] = Field(default_factory=list)
    evidences: List[Dict[str, Any]] = Field(default_factory=list)
    understanding: Dict[str, Any] = Field(default_factory=dict)
    evaluation: Dict[str, Any] = Field(default_factory=dict)
    new_questions: List[str] = Field(default_factory=list)
    decision: str
    decision_reason: str
    tokens_used: int = 0
    duration_ms: int = 0

class CognitiveCycleDetailResponse(BaseModel):
    cycle: Dict[str, Any]
    rounds: List[Dict[str, Any]] = Field(default_factory=list)
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    knowledge: Optional[Dict[str, Any]] = None

class CognitiveRegionKnowledgeResponse(BaseModel):
    project_id: str
    region_id: str
    region_name: str
    summary: str
    consolidated_markdown: str
    facts: List[str] = Field(default_factory=list)
    inferences: List[str] = Field(default_factory=list)
    unknown: List[str] = Field(default_factory=list)
    open_questions: List[str] = Field(default_factory=list)
    last_cycle_id: Optional[str] = None
    rounds_count: int = 0
    maturity_level: str = "initial"
    updated_at: Optional[str] = None

class CognitiveLearnAllRequest(BaseModel):
    max_regions: int = 5
    rounds_per_region: int = 2

class CognitiveLearnAllResponse(BaseModel):
    status: str
    project_id: str
    regions_learned: int
    regions: Dict[str, Any]
    moc_file: str

class NodeRiskData(BaseModel):
    node_id: str
    relative_path: Optional[str] = None
    total_risk: float = 0.0          # 0.0 a 100.0
    ast_risk: float = 0.0            # Centralidade e fan-in
    git_risk: float = 0.0            # Churn, recência, fix_ratio e tendência
    cognitive_risk: float = 0.0      # Anti-patterns da mente cognitiva
    unknown_risk: float = 0.0        # Lacunas abertas
    risk_level: str = "low"          # "low" | "medium" | "high" | "critical"
    heat_color: str = "#38bdf8"      # hex color correspondente
    core_temp: float = 0.1           # 0.0 a 1.0
    blur_radius: float = 1.0         # 1.0 a 4.0
    unknown_count: int = 0
    risk_reasons: List[str] = Field(default_factory=list)
    fix_ratio: Optional[float] = None
    trend: Optional[float] = None
    first_commit_at: Optional[str] = None
    last_committed_at: Optional[str] = None
    commit_count: int = 0
    recency: Optional[float] = None

class EdgeStressData(BaseModel):
    source: str
    target: str
    stress_level: float = 0.0        # 0.0 a 1.0
    particle_speed: float = 0.02     # Velocidade base
    color: str = "#94a3b8"           # Cor da aresta de tensão
    is_hot: bool = False
    has_structural_edge: bool = True
    strength: Optional[float] = None

class CoCommitRiskPair(BaseModel):
    file_a: str
    file_b: str
    source: str
    target: str
    co_commit_count: int = 0
    co_count: int = 0
    strength: Optional[float] = None
    has_structural_edge: bool = False

class MacroRegionRisk(BaseModel):
    region_id: str
    region_label: str
    average_risk: float = 0.0
    risk_level: str = "low"
    heat_color: str = "#38bdf8"
    hotspots_count: int = 0

class CognitiveRiskFieldResponse(BaseModel):
    project_id: str
    lens: str = "all"                # "all" | "governance" | "resilience" | "opacity" | "git"
    nodes: Dict[str, NodeRiskData] = Field(default_factory=dict)
    edges: List[EdgeStressData] = Field(default_factory=list)
    co_commits: List[CoCommitRiskPair] = Field(default_factory=list)
    macro_regions: Dict[str, MacroRegionRisk] = Field(default_factory=dict)
    top_hotspots: List[NodeRiskData] = Field(default_factory=list)
    max_risk_score: float = 0.0
    average_project_risk: float = 0.0

# =========================================================================
# Schemas para Enriquecimento Cognitivo da Topologia
# =========================================================================

class CognitiveRelationItem(BaseModel):
    id: int
    project_id: str
    source_id: str
    target_id: str
    relation_type: str
    epistemic_state: str             # 'observed', 'inferred', 'corroborated', 'contradicted', 'invalidated', 'unknown'
    confidence_score: float
    justification: str
    evidence_reference: Optional[str] = None
    cycle_id: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

class CognitiveNodeItem(BaseModel):
    id: str
    project_id: str
    name: str
    node_category: str              # 'code_entity', 'architectural_concept', 'business_knowledge'
    description: str
    region: str
    file_path: Optional[str] = None
    epistemic_state: str            # 'observed', 'inferred', 'corroborated'
    evidence_reference: Optional[str] = None
    cycle_id: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

class CognitiveEnrichmentResponse(BaseModel):
    project_id: str
    relations: List[CognitiveRelationItem] = []
    nodes: List[CognitiveNodeItem] = []
    summary: Dict[str, Any] = Field(default_factory=dict)

class CognitiveRelationStatusUpdate(BaseModel):
    status: str  # 'corroborated' or 'invalidated'
    evidence_reference: Optional[str] = None
    reason: Optional[str] = None

# =========================================================================
# Schemas para Diálogo Cognitivo & Resolução de Lacunas (Foco 3D)
# =========================================================================

class ResolveGapRequest(BaseModel):
    gap_text: str
    resolution_text: str
    resolution_type: str = "architect_input"  # "architect_input" | "investigation"
    node_id: Optional[str] = None

class ResolveGapResponse(BaseModel):
    status: str = "resolved"
    region_id: str
    remaining_gaps_count: int = 0
    new_risk_score: float = 0.0
    delta_risk: float = 0.0
    message: str = ""

class NodeChatRequest(BaseModel):
    message: str
    lens: str = "all"
    history: List[Dict[str, str]] = Field(default_factory=list)

class NodeChatResponse(BaseModel):
    reply: str
    node_id: str
    highlight_nodes: List[str] = Field(default_factory=list)
    highlight_edges: List[str] = Field(default_factory=list)
    suggested_actions: List[Dict[str, Any]] = Field(default_factory=list)
    new_risk_score: Optional[float] = None

class SurgicalInvestigateRequest(BaseModel):
    gap_text: str
    target_method: Optional[str] = None

class SurgicalInvestigateResponse(BaseModel):
    verdict: str = "fact_proven"  # "fact_proven" | "inconclusive"
    evidence_text: str
    code_snippet: Optional[str] = None
    line_number: Optional[int] = None


# =========================================================================
# Schemas para ELYS — Inteligência Contextual (Ctrl+K) & Prisma de Investigação
# =========================================================================

class ElysPreventiveIssue(BaseModel):
    title: str
    what_can_go_wrong: str
    why_it_is_a_risk: str
    affected_part: str
    affected_node_id: Optional[str] = None
    evidence: str
    epistemic_type: str = "hypothesis"  # "proven" | "hypothesis"
    confidence: str = "Média"           # "Alta" | "Média" | "Baixa"
    suggestion: str

class ElysContextRequest(BaseModel):
    node_id: Optional[str] = None
    question: Optional[str] = None
    history: List[Dict[str, str]] = Field(default_factory=list)

class ElysContextResponse(BaseModel):
    mode: str = "global"                # "global" | "node"
    target_id: Optional[str] = None
    target_name: str = "Projeto Global"
    target_type: str = "project"
    purpose_summary: str = ""
    how_it_works: List[str] = Field(default_factory=list)
    upstream_dependents: List[Dict[str, Any]] = Field(default_factory=list)
    downstream_dependencies: List[Dict[str, Any]] = Field(default_factory=list)
    key_flows: List[str] = Field(default_factory=list)
    recent_git_impact: Optional[str] = None
    preventive_issues: List[ElysPreventiveIssue] = Field(default_factory=list)
    answer: Optional[str] = None
    suggested_topic: Optional[str] = None
    highlight_nodes: List[str] = Field(default_factory=list)

class ElysDiscoveredRelation(BaseModel):
    source_id: str
    source_name: str
    target_id: str
    target_name: str
    relation_kind: str                  # "direct_ast" | "indirect_path" | "shared_data" | "temporal_git" | "behavioral_inference"
    epistemic_type: str = "observed"    # "observed" | "inferred"
    confidence: str = "Alta"            # "Alta" | "Média"
    title: str
    explanation: str
    evidence: str
    intermediaries: List[str] = Field(default_factory=list)

class ElysPrismInvestigationRequest(BaseModel):
    node_ids: List[str] = Field(default_factory=list)
    question: Optional[str] = None

class ElysPrismInvestigationResponse(BaseModel):
    node_count: int = 0
    synthesis: str = ""
    discovered_relations: List[ElysDiscoveredRelation] = Field(default_factory=list)
    shared_entities: List[str] = Field(default_factory=list)
    potential_risks: List[ElysPreventiveIssue] = Field(default_factory=list)
    answer: Optional[str] = None






