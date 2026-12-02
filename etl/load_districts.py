"""İlçe sınırlarını (OSM, admin_level=6) districts tablosuna yükler.

Çalıştırma (proje kök dizininden):
    python -m etl.load_districts
"""
import logging
from pathlib import Path

import geopandas as gpd
from sqlalchemy import text

from etl.db import get_engine

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(message)s")
log = logging.getLogger(__name__)

SOURCE = Path("data/boundaries/ilce_sinirlari_osm.geojson")
EXPECTED_DISTRICTS = 39

UPSERT_SQL = text("""
    INSERT INTO districts (name, geom)
    VALUES (:name, ST_Multi(ST_GeomFromWKB(decode(:wkb, 'hex'), 4326)))
    ON CONFLICT (name) DO UPDATE SET geom = EXCLUDED.geom
""")


def extract(path: Path) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(path)
    log.info("Okunan kayıt: %d", len(gdf))
    return gdf


def transform(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    # 1) Yalnızca ilçe poligonları (etiket noktalarını at)
    is_district = gdf["admin_level"].astype(str) == "6"
    is_polygon = gdf.geom_type.isin(["Polygon", "MultiPolygon"])
    gdf = gdf[is_district & is_polygon].copy()
    log.info("Filtre sonrası ilçe poligonu: %d", len(gdf))

    # 2) CRS kontrolü
    if gdf.crs is None or gdf.crs.to_epsg() != 4326:
        log.warning("CRS %s -> EPSG:4326 dönüştürülüyor", gdf.crs)
        gdf = gdf.to_crs(epsg=4326)

    # 3) İlçe adı: önce Türkçe ad, yoksa genel ad
    gdf["name"] = gdf["name:tr"].fillna(gdf["name"]).str.strip()

    # 4) Geometri geçerlilik kontrolü
    invalid = ~gdf.is_valid
    if invalid.any():
        log.warning("%d geçersiz geometri buffer(0) ile düzeltiliyor", invalid.sum())
        gdf.loc[invalid, "geometry"] = gdf.loc[invalid, "geometry"].buffer(0)

    # 5) Tekrar eden ad kontrolü
    dup = gdf["name"].duplicated(keep="first")
    if dup.any():
        log.warning("Tekrar eden ilçe adları atlandı: %s", gdf.loc[dup, "name"].tolist())
        gdf = gdf[~dup]

    if len(gdf) != EXPECTED_DISTRICTS:
        log.warning("Beklenen %d ilçe, bulunan %d", EXPECTED_DISTRICTS, len(gdf))

    return gdf[["name", "geometry"]]


def load(gdf: gpd.GeoDataFrame, engine) -> None:
    rows = [{"name": n, "wkb": g.wkb_hex} for n, g in zip(gdf["name"], gdf.geometry)]
    with engine.begin() as conn:
        conn.execute(UPSERT_SQL, rows)
    log.info("districts tablosuna %d kayıt yazıldı", len(rows))


def main() -> None:
    engine = get_engine()
    gdf = transform(extract(SOURCE))
    load(gdf, engine)


if __name__ == "__main__":
    main()