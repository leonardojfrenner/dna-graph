from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import health, databases, projects
from app.core.config import settings

app = FastAPI(
    title="GraphRAG & Cognitive Code Indexer API",
    description="API REST para visualização, análise de complexidade sintática (Tree-sitter) e histórico de commits de repositórios de código reais",
    version="2.0.0"
)

# Enable CORS for local dev frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(projects.router)
app.include_router(databases.router)


@app.get("/")
def read_root():
    return {
        "title": "GraphRAG & Cognitive Code Indexer API",
        "docs": "/docs",
        "health": "/health",
        "model": settings.get_model_name(),
        "llm_ready": settings.is_llm_configured()
    }
