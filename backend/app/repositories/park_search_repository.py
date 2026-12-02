"""İki otopark tablosunda birlikte mekânsal arama."""
from sqlalchemy import text
from sqlalchemy.engine import Connection

# ST_DWithin(geom::geography, ...) ifadesi şemadaki GIST((geom::geography)) indeksini kullanır.
_NEARBY_SQL = text("""
    WITH pt AS (
        SELECT ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography AS g
    ),
    candidates AS (
        SELECT 'ispark' AS source, p.id, p.name, p.park_type, p.capacity,
               p.empty_capacity, d.name AS district, p.geom,
               ST_Distance(p.geom::geography, pt.g) AS distance_m
        FROM ispark_parks p
        LEFT JOIN districts d ON d.id = p.district_id
        CROSS JOIN pt
        WHERE :include_ispark AND ST_DWithin(p.geom::geography, pt.g, :radius)

        UNION ALL

        SELECT 'user', u.id, u.name, u.park_type, u.capacity,
               NULL::int, d.name, u.geom,
               ST_Distance(u.geom::geography, pt.g)
        FROM user_parks u
        LEFT JOIN districts d ON d.id = u.district_id
        CROSS JOIN pt
        WHERE :include_user AND ST_DWithin(u.geom::geography, pt.g, :radius)
    ),
    nearest AS (
        SELECT * FROM candidates ORDER BY distance_m LIMIT :limit
    )
    SELECT json_build_object(
        'type', 'FeatureCollection',
        'center', json_build_object('lng', :lng, 'lat', :lat),
        'radius_m', :radius,
        'features', COALESCE(json_agg(
            json_build_object(
                'type', 'Feature',
                'geometry', ST_AsGeoJSON(n.geom)::json,
                'properties', json_build_object(
                    'source',         n.source,
                    'id',             n.id,
                    'name',           n.name,
                    'park_type',      n.park_type,
                    'capacity',       n.capacity,
                    'empty_capacity', n.empty_capacity,
                    'district',       n.district,
                    'distance_m',     round(n.distance_m::numeric, 1)
                )
            ) ORDER BY n.distance_m
        ), '[]'::json)
    )
    FROM nearest n
""")


class ParkSearchRepository:
    def __init__(self, conn: Connection):
        self.conn = conn

    def find_nearby(
        self, lng: float, lat: float, radius: int, limit: int,
        include_ispark: bool, include_user: bool,
    ) -> dict:
        params = {
            "lng": lng, "lat": lat, "radius": radius, "limit": limit,
            "include_ispark": include_ispark, "include_user": include_user,
        }
        return self.conn.execute(_NEARBY_SQL, params).scalar_one()
