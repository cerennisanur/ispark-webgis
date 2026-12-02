"""ispark_parks tablosu için veri erişim katmanı. SQL sorguları yalnızca burada bulunur."""
from sqlalchemy import text
from sqlalchemy.engine import Connection, RowMapping

# Doluluk oranı (%): kapasitesi olan otoparklar için hesaplanır
_OCCUPANCY_SQL = """
    CASE WHEN p.capacity > 0 AND p.empty_capacity IS NOT NULL
         THEN round(100.0 * (p.capacity - p.empty_capacity) / p.capacity)::int
    END
"""

_GEOJSON_SQL = text(f"""
    SELECT json_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(json_agg(
            json_build_object(
                'type', 'Feature',
                'geometry', ST_AsGeoJSON(p.geom)::json,
                'properties', json_build_object(
                    'id',             p.id,
                    'ispark_id',      p.ispark_id,
                    'name',           p.name,
                    'park_type',      p.park_type,
                    'capacity',       p.capacity,
                    'empty_capacity', p.empty_capacity,
                    'occupancy_pct',  {_OCCUPANCY_SQL},
                    'work_hours',     p.work_hours,
                    'free_time_min',  p.free_time_min,
                    'is_open',        p.is_open,
                    'district',       d.name,
                    'source',         'ispark'
                )
            ) ORDER BY p.id
        ), '[]'::json)
    )
    FROM ispark_parks p
    LEFT JOIN districts d ON d.id = p.district_id
    WHERE (CAST(:district_id AS integer) IS NULL OR p.district_id = :district_id)
      AND (CAST(:park_type AS text) IS NULL OR p.park_type = :park_type)
""")

_DETAIL_SQL = text(f"""
    SELECT
        p.id, p.ispark_id, p.name, p.park_type, p.capacity, p.empty_capacity,
        {_OCCUPANCY_SQL} AS occupancy_pct,
        p.work_hours, p.free_time_min, p.is_open,
        d.name AS district, p.district_raw, p.synced_at,
        ST_X(p.geom) AS lng,
        ST_Y(p.geom) AS lat,
        ST_X(ST_Transform(p.geom, 32635)) AS utm_x,
        ST_Y(ST_Transform(p.geom, 32635)) AS utm_y
    FROM ispark_parks p
    LEFT JOIN districts d ON d.id = p.district_id
    WHERE p.id = :id
""")


class IsparkParkRepository:
    def __init__(self, conn: Connection):
        self.conn = conn

    def get_feature_collection(self, district_id: int | None, park_type: str | None) -> dict:
        params = {"district_id": district_id, "park_type": park_type}
        return self.conn.execute(_GEOJSON_SQL, params).scalar_one()

    def get_by_id(self, park_id: int) -> RowMapping | None:
        return self.conn.execute(_DETAIL_SQL, {"id": park_id}).mappings().first()
