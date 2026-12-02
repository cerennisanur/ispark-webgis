"""İSPARK otoparkları uç noktaları (salt okunur)."""
from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.engine import Connection

from app.database import get_connection
from app.repositories.ispark_park_repository import IsparkParkRepository
from app.schemas.ispark_park import IsparkParkDetail
from app.services.ispark_park_service import IsparkParkService

router = APIRouter(prefix="/api/ispark-parks", tags=["İSPARK Otoparkları"])


def get_service(conn: Connection = Depends(get_connection)) -> IsparkParkService:
    """Bağımlılıkları kurar: bağlantı -> repository -> servis."""
    return IsparkParkService(IsparkParkRepository(conn))


@router.get("", summary="İSPARK otoparklarını GeoJSON olarak listele")
def list_ispark_parks(
    district_id: int | None = Query(None, description="İlçe ID'sine göre filtrele"),
    park_type: str | None = Query(None, description="Otopark tipine göre filtrele, ör. KAPALI OTOPARK"),
    service: IsparkParkService = Depends(get_service),
) -> dict:
    return service.get_geojson(district_id, park_type)


@router.get("/{park_id}", response_model=IsparkParkDetail, summary="İSPARK otoparkı detayı")
def get_ispark_park(
    park_id: int = Path(..., ge=1, description="Otoparkın veritabanı ID'si"),
    service: IsparkParkService = Depends(get_service),
) -> IsparkParkDetail:
    return service.get_detail(park_id)
