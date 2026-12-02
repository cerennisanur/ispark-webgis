"""İstatistik yanıt modelleri."""
from pydantic import BaseModel


class DistrictStat(BaseModel):
    district_id: int
    district: str
    area_km2: float
    ispark_count: int
    ispark_capacity: int
    ispark_empty: int
    occupancy_pct: int | None
    user_count: int
    user_capacity: int
    total_capacity: int
    capacity_per_km2: float | None
