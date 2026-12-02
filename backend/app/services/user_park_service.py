"""Kullanıcı otoparkları için iş kuralları."""
from app.exceptions import BusinessRuleError, NotFoundError
from app.repositories.user_park_repository import UserParkRepository
from app.schemas.user_park import UserParkDetail, UserParkInput
from app.services.common import build_coordinates

RESOURCE = "Kullanıcı otoparkı"


class UserParkService:
    def __init__(self, repository: UserParkRepository):
        self.repository = repository

    # --- Okuma ---
    def get_geojson(self) -> dict:
        return self.repository.get_feature_collection()

    def get_detail(self, park_id: int) -> UserParkDetail:
        row = self.repository.get_by_id(park_id)
        if row is None:
            raise NotFoundError(RESOURCE, park_id)

        data = dict(row)
        coords = build_coordinates(
            data.pop("lng"), data.pop("lat"), data.pop("utm_x"), data.pop("utm_y")
        )
        return UserParkDetail(**data, coordinates=coords)

    # --- Yazma ---
    def create(self, data: UserParkInput) -> UserParkDetail:
        params = self._to_params(data)
        new_id = self.repository.create(params)
        return self.get_detail(new_id)

    def update(self, park_id: int, data: UserParkInput) -> UserParkDetail:
        params = self._to_params(data)
        if self.repository.update(park_id, params) is None:
            raise NotFoundError(RESOURCE, park_id)
        return self.get_detail(park_id)

    def delete(self, park_id: int) -> None:
        if not self.repository.delete(park_id):
            raise NotFoundError(RESOURCE, park_id)

    # --- Yardımcı ---
    def _to_params(self, data: UserParkInput) -> dict:
        """İş kuralı: nokta bir İstanbul ilçesinin içinde olmalı; ilçe otomatik atanır."""
        district_id = self.repository.find_district_id(data.lng, data.lat)
        if district_id is None:
            raise BusinessRuleError(
                field="lat",
                message="Seçilen nokta İstanbul ilçe sınırları içinde değil",
                error_type="outside_district",
            )
        return {
            "name": data.name,
            "park_type": data.park_type.value,
            "capacity": data.capacity,
            "description": data.description,
            "lat": data.lat,
            "lng": data.lng,
            "district_id": district_id,
        }
