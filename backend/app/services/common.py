"""Servisler arasında paylaşılan yardımcı fonksiyonlar."""
from app.schemas.common import Coordinates, UTMCoordinate, WGS84Coordinate


def build_coordinates(lng: float, lat: float, utm_x: float, utm_y: float) -> Coordinates:
    """Veritabanından gelen ham değerleri çift koordinat modeline çevirir."""
    return Coordinates(
        wgs84=WGS84Coordinate(lng=round(lng, 6), lat=round(lat, 6)),
        utm35n=UTMCoordinate(x=round(utm_x, 2), y=round(utm_y, 2)),
    )
