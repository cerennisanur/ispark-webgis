"""Kullanıcı otoparkı istek/yanıt modelleri ve alan bazlı doğrulama kuralları."""
from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints, field_validator

from app.schemas.common import Coordinates


class ParkType(str, Enum):
    ACIK = "ACIK"
    KAPALI = "KAPALI"
    YOL_USTU = "YOL_USTU"


ParkName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]


class UserParkInput(BaseModel):
    """POST ve PUT isteklerinin gövdesi."""

    name: ParkName = Field(..., description="Otopark adı (3-200 karakter)")
    park_type: ParkType = Field(..., description="ACIK, KAPALI veya YOL_USTU")
    capacity: int = Field(..., ge=1, le=10000, description="Araç kapasitesi (1-10000)")
    description: str | None = Field(None, max_length=500, description="İsteğe bağlı açıklama")
    lat: float = Field(..., ge=40.7, le=41.7, description="Enlem (WGS84)")
    lng: float = Field(..., ge=27.9, le=30.0, description="Boylam (WGS84)")

    @field_validator("description")
    @classmethod
    def empty_description_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None

    model_config = {
        "json_schema_extra": {
            "example": {
                "name": "Kadıköy Rıhtım Açık Otoparkı",
                "park_type": "ACIK",
                "capacity": 120,
                "description": "Vapur iskelesine yürüme mesafesinde",
                "lat": 40.9909,
                "lng": 29.0270,
            }
        }
    }


class UserParkDetail(BaseModel):
    id: int
    name: str
    park_type: ParkType
    capacity: int
    description: str | None
    district: str | None
    created_at: datetime
    updated_at: datetime
    coordinates: Coordinates
