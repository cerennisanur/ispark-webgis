"""İSPARK otoparkları için iş kuralları."""
from app.exceptions import NotFoundError
from app.repositories.ispark_park_repository import IsparkParkRepository
from app.schemas.ispark_park import IsparkParkDetail
from app.services.common import build_coordinates


class IsparkParkService:
    def __init__(self, repository: IsparkParkRepository):
        self.repository = repository

    def get_geojson(self, district_id: int | None = None, park_type: str | None = None) -> dict:
        return self.repository.get_feature_collection(district_id, park_type)

    def get_detail(self, park_id: int) -> IsparkParkDetail:
        row = self.repository.get_by_id(park_id)
        if row is None:
            raise NotFoundError("İSPARK otoparkı", park_id)

        data = dict(row)
        coords = build_coordinates(
            data.pop("lng"), data.pop("lat"), data.pop("utm_x"), data.pop("utm_y")
        )
        return IsparkParkDetail(**data, coordinates=coords)
