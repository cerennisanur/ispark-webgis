"""İdari alan (ilçe) bazlı istatistik sorguları."""
from sqlalchemy import text
from sqlalchemy.engine import Connection, RowMapping

_DISTRICT_STATS_SQL = text("""
    WITH ip AS (
        SELECT district_id,
               count(*)            AS n,
               sum(capacity)       AS cap,
               sum(empty_capacity) AS empty
        FROM ispark_parks
        GROUP BY district_id
    ),
    up AS (
        SELECT district_id, count(*) AS n, sum(capacity) AS cap
        FROM user_parks
        GROUP BY district_id
    ),
    d AS (
        SELECT id, name, ST_Area(geom::geography) / 1e6 AS km2
        FROM districts
    )
    SELECT
        d.id                                    AS district_id,
        d.name                                  AS district,
        round(d.km2::numeric, 2)::float         AS area_km2,
        COALESCE(ip.n, 0)::int                  AS ispark_count,
        COALESCE(ip.cap, 0)::int                AS ispark_capacity,
        COALESCE(ip.empty, 0)::int              AS ispark_empty,
        CASE WHEN ip.cap > 0
             THEN round(100.0 * (ip.cap - ip.empty) / ip.cap)::int
        END                                     AS occupancy_pct,
        COALESCE(up.n, 0)::int                  AS user_count,
        COALESCE(up.cap, 0)::int                AS user_capacity,
        (COALESCE(ip.cap, 0) + COALESCE(up.cap, 0))::int AS total_capacity,
        round(((COALESCE(ip.cap, 0) + COALESCE(up.cap, 0)) / NULLIF(d.km2, 0))::numeric, 1)::float
                                                AS capacity_per_km2
    FROM d
    LEFT JOIN ip ON ip.district_id = d.id
    LEFT JOIN up ON up.district_id = d.id
    ORDER BY total_capacity DESC, d.name
""")


class StatsRepository:
    def __init__(self, conn: Connection):
        self.conn = conn

    def get_district_stats(self) -> list[RowMapping]:
        return list(self.conn.execute(_DISTRICT_STATS_SQL).mappings())
