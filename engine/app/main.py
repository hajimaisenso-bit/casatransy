"""Foundation only. No computational endpoints or real vehicle actions."""
from fastapi import FastAPI
app = FastAPI(title="CasaTransit engine foundation", docs_url=None, redoc_url=None, openapi_url=None)
@app.get("/health")
def health():
    return {"status": "ok", "environment": "simulation_only", "phase": "foundation", "capabilities": [], "modelsLoaded": False, "simulationReady": False, "realVehicleCommandsEnabled": False}
