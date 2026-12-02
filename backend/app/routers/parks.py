"""İki otopark katmanını birlikte kullanan mekânsal arama uç noktaları."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from app.database import get_connection
from app.repositories.park_search_repository import ParkSearchRepository
from app.services.park_search_service import ParkSearchService, ParkSource

router = APIRouter(prefix="/api/parks", tags=["Mekânsal Arama"])


def get_service(conn: Connection = Depends(get_connection)) -> ParkSearchService:
    return ParkSearchService(ParkSearchRepository(conn))


@router.get("/nearby", summary="Bir noktanın yakınındaki otoparklar (mesafeye göre sıralı)")
def nearby_parks(
    lat: float = Query(..., ge=40.7, le=41.7, description="Merkez enlem (WGS84)"),
    lng: float = Query(..., ge=27.9, le=30.0, description="Merkez boylam (WGS84)"),
    radius: int = Query(1000, ge=50, le=10000, description="Yarıçap (metre)"),
    limit: int = Query(20, ge=1, le=100, description="En fazla kaç sonuç"),
    source: ParkSource = Query(ParkSource.ALL, description="all, ispark veya user"),
    service: ParkSearchService = Depends(get_service),
) -> dict:
    return service.find_nearby(lng, lat, radius, limit, source)
