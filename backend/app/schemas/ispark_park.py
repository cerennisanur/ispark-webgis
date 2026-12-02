"""İSPARK otoparkı yanıt modelleri."""
from datetime import datetime

from pydantic import BaseModel

from app.schemas.common import Coordinates


class IsparkParkDetail(BaseModel):
    id: int
    ispark_id: int
    name: str
    park_type: str | None
    capacity: int | None
    empty_capacity: int | None
    occupancy_pct: int | None
    work_hours: str | None
    free_time_min: int | None
    is_open: bool | None
    district: str | None
    district_raw: str | None
    synced_at: datetime
    coordinates: Coordinates
