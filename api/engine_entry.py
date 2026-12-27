"""
Dedicated entrypoint for packaging the DNA Graph backend as a self-contained
sidecar executable (PyInstaller) for the VS Code extension.
"""
import argparse
import os
import sys
import uvicorn

from app.main import app


def main() -> None:
    parser = argparse.ArgumentParser(description="DNA Graph Local Engine Sidecar")
    parser.add_argument("--host", default=os.environ.get("DNA_GRAPH_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("DNA_GRAPH_PORT", "8000")))
    args = parser.parse_args()

    uvicorn.run(
        app,
        host=args.host,
        port=args.port,
        log_level="info",
        access_log=False,
    )


if __name__ == "__main__":
    main()
