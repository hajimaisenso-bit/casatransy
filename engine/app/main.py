"""Local simulation-only control boundary."""
from fastapi import FastAPI, HTTPException
from .execution import configuration, router
app = FastAPI(title="CasaTransit engine", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(router)

@app.get("/health")
def health():
    try:
        configuration()
        configured = True
    except HTTPException:
        configured = False
    return {"ready": configured, "engineBuild": "73B-local-v1", "supportedContractVersions": [1], "status": "ok", "environment": "simulation_only", "phase": "execution" if configured else "foundation", "capabilities": ["verified-73B"] if configured else [], "modelsLoaded": False, "simulationReady": configured, "realVehicleCommandsEnabled": False}
