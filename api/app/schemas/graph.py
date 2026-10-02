from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

NodeType = Literal["Project", "Module", "Feature", "Epic", "Requirement", "Step", "Task", "Entity", "Input", "Processing", "Output", "Database"]
NodeStatus = Literal["pending", "in_progress", "completed", "blocked"]
EdgeLayer = Literal["ast", "git", "markdown", "inferred"]


class FactorDetail(BaseModel):
    score: int = Field(default=10, ge=0, le=100)
    label: str = ""
    reasons: List[str] = Field(default_factory=list)


class ComplexityProfile(BaseModel):
    overall_score: int = Field(default=10, ge=0, le=100)
    risk_level: str = "Low"
    structural: FactorDetail = Field(default_factory=lambda: FactorDetail(score=10, label="Estrutura Sintática AST"))
    volatility: FactorDetail = Field(default_factory=lambda: FactorDetail(score=10, label="Volatilidade Git"))
    impact_surface: FactorDetail = Field(default_factory=lambda: FactorDetail(score=10, label="Superfície de Impacto"))
    business_context: FactorDetail = Field(default_factory=lambda: FactorDetail(score=10, label="Contexto de Negócio"))
    summary_reasons: List[str] = Field(default_factory=list)


class TopologicalChange(BaseModel):
    commit_hash: str
    change_type: Literal["ADDED", "REMOVED", "REDIRECTED", "MODIFIED"]
    from_symbol: Optional[str] = None
    to_symbol: Optional[str] = None
    description: str


class DocumentationDrift(BaseModel):
    has_drift: bool = False
    drift_level: Literal["none", "low", "warning", "high"] = "none"
    summary: str = "Sem divergências detectadas entre o código e a documentação."
    details: List[Dict[str, Any]] = Field(default_factory=list)


class Node(BaseModel):
    id: str
    name: str
    label: Optional[str] = None
    type: NodeType = "Feature"
    status: NodeStatus = "pending"
    description: str = ""
    level: int = 0
    metadata: Dict[str, Any] = Field(default_factory=dict)


class Edge(BaseModel):
    source: str
    target: str
    type: str = "relates_to"
    label: Optional[str] = None
    directed: bool = True
    source_layer: EdgeLayer = "ast"
    confidence: float = 1.0


class GraphStats(BaseModel):
    nodes_count: int = 0
    relationships_count: int = 0
    completed: int = 0
    in_progress: int = 0
    pending: int = 0
    blocked: int = 0
    completion_percentage: float = 0.0


class GraphResponse(BaseModel):
    database_id: str
    nodes: List[Node]
    edges: List[Edge]
    stats: GraphStats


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


class ProjectScanRequest(BaseModel):
    project_path: str
    project_id: Optional[str] = None
    force_reindex: bool = True


class SubgraphResponse(BaseModel):
    node: Optional[Dict[str, Any]] = None
    subgraph_nodes: List[Dict[str, Any]] = []
    subgraph_edges: List[Dict[str, Any]] = []
    git_commits: List[Dict[str, Any]] = []
    complexity_metrics: Dict[str, Any] = Field(default_factory=dict)
    complexity_profile: Optional[ComplexityProfile] = None
    topological_changes: List[TopologicalChange] = Field(default_factory=list)
    documentation_drift: Optional[DocumentationDrift] = None
    relationship_alterations: Dict[str, Any] = Field(default_factory=dict)
    cognitive_rules: List[Dict[str, Any]] = Field(default_factory=list)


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


class CognitiveContextResponse(BaseModel):
    project_id: str
    system_idea: str = ""
    purpose: str = ""
    domain: str = ""
    architecture_overview: str = ""
    main_modules: List[str] = Field(default_factory=list)
    technologies: List[str] = Field(default_factory=list)
    integrations: List[str] = Field(default_factory=list)
    boot_commands: List[str] = Field(default_factory=list)
    entry_points: List[str] = Field(default_factory=list)
    ast_entities: List[str] = Field(default_factory=list)
    cognitive_rules_count: int = 0
    cognitive_rules: List[Dict[str, Any]] = Field(default_factory=list)
    raw_markdown: str = ""



class AgentInvestigationRequest(BaseModel):
    question: Optional[str] = None


class AgentInvestigationResponse(BaseModel):
    project_id: str
    node_id: str
    node_name: str
    node_type: str = "Feature"
    criticality_diagnosis: str = ""
    technical_debt_risks: List[str] = Field(default_factory=list)
    refactoring_impact: str = ""
    business_context_alignment: str = ""
    multi_step_reasoning: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)

