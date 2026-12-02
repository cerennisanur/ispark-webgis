"""İSPARK Web GIS REST API giriş noktası."""
from fastapi import FastAPI
from fastapi.responses import RedirectResponse

from app.routers import health

app = FastAPI(
    title="İSPARK Web GIS API",
    description="İSPARK ve kullanıcı otoparkları için REST API",
    version="0.1.0",
)

app.include_router(health.router)


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/docs")
