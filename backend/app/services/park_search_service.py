"""Mekânsal arama servisleri."""
from enum import Enum

from app.repositories.park_search_repository import ParkSearchRepository


class ParkSource(str, Enum):
    ALL = "all"
    ISPARK = "ispark"
    USER = "user"


class ParkSearchService:
    def __init__(self, repository: ParkSearchRepository):
        self.repository = repository

    def find_nearby(
        self, lng: float, lat: float, radius: int, limit: int, source: ParkSource
    ) -> dict:
        return self.repository.find_nearby(
            lng=lng, lat=lat, radius=radius, limit=limit,
            include_ispark=source in (ParkSource.ALL, ParkSource.ISPARK),
            include_user=source in (ParkSource.ALL, ParkSource.USER),
        )
