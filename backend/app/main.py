"""İSPARK Web GIS REST API giriş noktası."""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from app.config import settings
from app.exceptions import BusinessRuleError, NotFoundError
from app.routers import health, ispark_parks, parks, stats, user_parks

app = FastAPI(
    title="İSPARK Web GIS API",
    description="İSPARK ve kullanıcı otoparkları için REST API",
    version="1.0.0",
)

# Yalnızca .env'de tanımlı frontend adreslerine izin ver
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)

app.include_router(health.router)
app.include_router(ispark_parks.router)
app.include_router(user_parks.router)
app.include_router(parks.router)
app.include_router(stats.router)


@app.exception_handler(NotFoundError)
def not_found_handler(request: Request, exc: NotFoundError):
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(BusinessRuleError)
def business_rule_handler(request: Request, exc: BusinessRuleError):
    # Pydantic doğrulama hatalarıyla aynı biçimde döner; frontend tek tip işler
    return JSONResponse(
        status_code=422,
        content={"detail": [{"loc": ["body", exc.field], "msg": exc.message, "type": exc.error_type}]},
    )


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse(url="/docs")
