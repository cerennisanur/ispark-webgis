"""Kullanıcı otoparkları uç noktaları (CRUD)."""
from fastapi import APIRouter, Depends, Path, Response, status
from sqlalchemy.engine import Connection

from app.database import get_connection
from app.repositories.user_park_repository import UserParkRepository
from app.schemas.user_park import UserParkDetail, UserParkInput
from app.services.user_park_service import UserParkService

router = APIRouter(prefix="/api/user-parks", tags=["Kullanıcı Otoparkları"])

ParkId = Path(..., ge=1, description="Otoparkın veritabanı ID'si")


def get_service(conn: Connection = Depends(get_connection)) -> UserParkService:
    """Bağımlılıkları kurar: bağlantı -> repository -> servis."""
    return UserParkService(UserParkRepository(conn))


@router.get("", summary="Kullanıcı otoparklarını GeoJSON olarak listele")
def list_user_parks(service: UserParkService = Depends(get_service)) -> dict:
    return service.get_geojson()


@router.get("/{park_id}", response_model=UserParkDetail, summary="Kullanıcı otoparkı detayı")
def get_user_park(park_id: int = ParkId, service: UserParkService = Depends(get_service)):
    return service.get_detail(park_id)


@router.post(
    "", response_model=UserParkDetail, status_code=status.HTTP_201_CREATED,
    summary="Yeni kullanıcı otoparkı ekle",
)
def create_user_park(data: UserParkInput, service: UserParkService = Depends(get_service)):
    return service.create(data)


@router.put("/{park_id}", response_model=UserParkDetail, summary="Kullanıcı otoparkını güncelle")
def update_user_park(
    data: UserParkInput, park_id: int = ParkId, service: UserParkService = Depends(get_service)
):
    return service.update(park_id, data)


@router.delete("/{park_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Kullanıcı otoparkını sil")
def delete_user_park(park_id: int = ParkId, service: UserParkService = Depends(get_service)):
    service.delete(park_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
