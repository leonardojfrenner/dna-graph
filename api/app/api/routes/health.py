from fastapi import APIRouter
from app.core.config import settings
from app.schemas.graph import HealthResponse
from app.services.rag_service import RAGService

router = APIRouter()

@router.get("/health", response_model=HealthResponse)
def get_health():
    dbs = RAGService.list_databases()
    return HealthResponse(
        status="ok",
        api="connected",
        llm_configured=settings.is_llm_configured(),
        model=settings.get_model_name(),
        databases_count=len(dbs)
    )
