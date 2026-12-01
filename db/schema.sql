CREATE EXTENSION IF NOT EXISTS postgis;

-- İdari sınırlar
CREATE TABLE districts (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    geom        geometry(MultiPolygon, 4326) NOT NULL
);

CREATE TABLE neighborhoods (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    district_id INTEGER NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
    geom        geometry(MultiPolygon, 4326) NOT NULL,
    UNIQUE (district_id, name)
);

-- Resmi İSPARK verisi (yalnızca ETL yazar)
CREATE TABLE ispark_parks (
    id              SERIAL PRIMARY KEY,
    ispark_id       INTEGER NOT NULL UNIQUE,          -- API'deki parkID
    name            VARCHAR(200) NOT NULL,
    park_type       VARCHAR(50),
    capacity        INTEGER CHECK (capacity >= 0),
    empty_capacity  INTEGER CHECK (empty_capacity >= 0),
    work_hours      VARCHAR(100),
    free_time_min   INTEGER CHECK (free_time_min >= 0),
    is_open         BOOLEAN,
    district_raw    VARCHAR(100),                     -- API'nin verdiği ilçe adı
    district_id     INTEGER REFERENCES districts(id), -- spatial join sonucu
    neighborhood_id INTEGER REFERENCES neighborhoods(id),
    geom            geometry(Point, 4326) NOT NULL,
    synced_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Kullanıcı otoparkları (REST API ile CRUD)
CREATE TABLE user_parks (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL CHECK (length(trim(name)) >= 3),
    park_type       VARCHAR(20) NOT NULL
                    CHECK (park_type IN ('ACIK', 'KAPALI', 'YOL_USTU')),
    capacity        INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 10000),
    description     TEXT,
    district_id     INTEGER REFERENCES districts(id),
    neighborhood_id INTEGER REFERENCES neighborhoods(id),
    geom            geometry(Point, 4326) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Nokta kabaca İstanbul sınırları içinde olmalı
    CONSTRAINT chk_user_parks_istanbul CHECK (
        ST_X(geom) BETWEEN 27.9 AND 30.0 AND
        ST_Y(geom) BETWEEN 40.7 AND 41.7
    )
);

-- Mekânsal indeksler
CREATE INDEX idx_districts_geom       ON districts     USING GIST (geom);
CREATE INDEX idx_neighborhoods_geom   ON neighborhoods USING GIST (geom);
CREATE INDEX idx_ispark_parks_geom    ON ispark_parks  USING GIST (geom);
CREATE INDEX idx_user_parks_geom      ON user_parks    USING GIST (geom);

-- Metre bazlı sorgular (ST_DWithin) için geography indeksi
CREATE INDEX idx_ispark_parks_geog ON ispark_parks USING GIST ((geom::geography));
CREATE INDEX idx_user_parks_geog   ON user_parks   USING GIST ((geom::geography));

-- updated_at otomatik güncelleme
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_user_parks_updated
    BEFORE UPDATE ON user_parks
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();