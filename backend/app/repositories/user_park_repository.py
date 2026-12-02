"""user_parks tablosu için veri erişim katmanı. SQL sorguları yalnızca burada bulunur."""
from sqlalchemy import text
from sqlalchemy.engine import Connection, RowMapping

_POINT = "ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)"

_GEOJSON_SQL = text("""
    SELECT json_build_object(
        'type', 'FeatureCollection',
        'features', COALESCE(json_agg(
            json_build_object(
                'type', 'Feature',
                'geometry', ST_AsGeoJSON(u.geom)::json,
                'properties', json_build_object(
                    'id',          u.id,
                    'name',        u.name,
                    'park_type',   u.park_type,
                    'capacity',    u.capacity,
                    'description', u.description,
                    'district',    d.name,
                    'source',      'user'
                )
            ) ORDER BY u.id
        ), '[]'::json)
    )
    FROM user_parks u
    LEFT JOIN districts d ON d.id = u.district_id
""")

_DETAIL_SQL = text("""
    SELECT
        u.id, u.name, u.park_type, u.capacity, u.description,
        d.name AS district, u.created_at, u.updated_at,
        ST_X(u.geom) AS lng,
        ST_Y(u.geom) AS lat,
        ST_X(ST_Transform(u.geom, 32635)) AS utm_x,
        ST_Y(ST_Transform(u.geom, 32635)) AS utm_y
    FROM user_parks u
    LEFT JOIN districts d ON d.id = u.district_id
    WHERE u.id = :id
""")

_FIND_DISTRICT_SQL = text(f"""
    SELECT id FROM districts
    WHERE ST_Intersects(geom, {_POINT})
    LIMIT 1
""")

_INSERT_SQL = text(f"""
    INSERT INTO user_parks (name, park_type, capacity, description, district_id, geom)
    VALUES (:name, :park_type, :capacity, :description, :district_id, {_POINT})
    RETURNING id
""")

_UPDATE_SQL = text(f"""
    UPDATE user_parks
    SET name = :name,
        park_type = :park_type,
        capacity = :capacity,
        description = :description,
        district_id = :district_id,
        geom = {_POINT}
    WHERE id = :id
    RETURNING id
""")

_DELETE_SQL = text("DELETE FROM user_parks WHERE id = :id RETURNING id")


class UserParkRepository:
    def __init__(self, conn: Connection):
        self.conn = conn

    # --- Okuma ---
    def get_feature_collection(self) -> dict:
        return self.conn.execute(_GEOJSON_SQL).scalar_one()

    def get_by_id(self, park_id: int) -> RowMapping | None:
        return self.conn.execute(_DETAIL_SQL, {"id": park_id}).mappings().first()

    def find_district_id(self, lng: float, lat: float) -> int | None:
        return self.conn.execute(_FIND_DISTRICT_SQL, {"lng": lng, "lat": lat}).scalar_one_or_none()

    # --- Yazma ---
    def create(self, params: dict) -> int:
        new_id = self.conn.execute(_INSERT_SQL, params).scalar_one()
        self.conn.commit()
        return new_id

    def update(self, park_id: int, params: dict) -> int | None:
        updated_id = self.conn.execute(_UPDATE_SQL, {**params, "id": park_id}).scalar_one_or_none()
        self.conn.commit()
        return updated_id

    def delete(self, park_id: int) -> bool:
        deleted_id = self.conn.execute(_DELETE_SQL, {"id": park_id}).scalar_one_or_none()
        self.conn.commit()
        return deleted_id is not None
