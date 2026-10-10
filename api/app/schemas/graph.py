from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

NodeType = Literal["Project", "Module", "Feature", "Epic", "Requirement", "Step", "Task", "Entity"]
NodeStatus = Literal["pending", "in_progress", "completed", "blocked"]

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

