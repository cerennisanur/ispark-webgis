"""İstatistik uç noktaları."""
from fastapi import APIRouter, Depends
from sqlalchemy.engine import Connection

from app.database import get_connection
from app.repositories.stats_repository import StatsRepository
from app.schemas.stats import DistrictStat
from app.services.stats_service import StatsService

router = APIRouter(prefix="/api/stats", tags=["İstatistik"])


def get_service(conn: Connection = Depends(get_connection)) -> StatsService:
    return StatsService(StatsRepository(conn))


@router.get(
    "/districts", response_model=list[DistrictStat],
    summary="İlçe bazında otopark sayısı, kapasite ve doluluk",
)
def district_stats(service: StatsService = Depends(get_service)):
    return service.get_district_stats()
