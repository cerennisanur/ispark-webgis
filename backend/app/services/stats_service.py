"""İstatistik servisleri."""
from app.repositories.stats_repository import StatsRepository
from app.schemas.stats import DistrictStat


class StatsService:
    def __init__(self, repository: StatsRepository):
        self.repository = repository

    def get_district_stats(self) -> list[DistrictStat]:
        return [DistrictStat(**row) for row in self.repository.get_district_stats()]
