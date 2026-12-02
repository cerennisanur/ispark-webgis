"""Birden fazla kaynakta kullanılan ortak Pydantic modelleri."""
from pydantic import BaseModel


class WGS84Coordinate(BaseModel):
    epsg: int = 4326
    lng: float
    lat: float
    unit: str = "derece"


class UTMCoordinate(BaseModel):
    epsg: int = 32635
    x: float
    y: float
    unit: str = "metre"


class Coordinates(BaseModel):
    """Bir noktanın hem coğrafi (WGS84) hem metrik (UTM 35N) koordinatı."""
    wgs84: WGS84Coordinate
    utm35n: UTMCoordinate
