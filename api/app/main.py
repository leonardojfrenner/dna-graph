import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api.routes import health, databases
from app.core.config import settings

app = FastAPI(
    title="GraphRAG Project Planner API",
    description="API REST para visualização e desmembramento de projetos de software via GraphRAG",
    version="1.0.0"
)

# Enable CORS for local dev frontend and VS Code Webview
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def verify_session_token(request: Request, call_next):
    """
    When DNA_GRAPH_SESSION_TOKEN is set (embedded VS Code sidecar mode),
    require matching X-DNA-Graph-Token header on all API endpoints except /health and CORS preflight.
    """
    expected_token = os.environ.get("DNA_GRAPH_SESSION_TOKEN", "").strip()
    if expected_token and request.method != "OPTIONS" and request.url.path != "/health":
        provided = request.headers.get("X-DNA-Graph-Token", "").strip()
        if provided != expected_token:
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid or missing DNA Graph session token."},
            )
    return await call_next(request)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    origin = request.headers.get("origin") or "*"
    return JSONResponse(
        status_code=500,
        content={"detail": f"{type(exc).__name__}: {exc}"},
        headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        },
    )


app.include_router(health.router)
app.include_router(databases.router)

@app.get("/")
def read_root():
    return {
        "title": "GraphRAG Project Planner API",
        "docs": "/docs",
        "health": "/health",
        "model": settings.get_model_name(),
        "llm_ready": settings.is_llm_configured()
    }
