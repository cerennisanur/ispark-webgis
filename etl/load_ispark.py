"""İSPARK otopark verisini API'den çekip ispark_parks tablosuna yükler.

Akış: API'den çek -> temizle -> ilçeye bağla (spatial join) -> veritabanına yaz

Önce: python -m etl.load_districts
Çalıştırma: python -m etl.load_ispark
"""
import logging

import geopandas as gpd
import pandas as pd
import requests
from sqlalchemy import text

from etl.db import get_engine

logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(message)s")
log = logging.getLogger(__name__)

API_URL = "https://api.ibb.gov.tr/ispark/Park"
METRIC_CRS = 32635        # UTM Zone 35N: metre bazlı hesaplar için
NEAREST_MAX_M = 500       # İlçe sınırına düşmeyen noktalar için en yakın ilçe toleransı (metre)
LNG_RANGE = (27.9, 30.0)  # İstanbul kabaca boylam aralığı
LAT_RANGE = (40.7, 41.7)  # İstanbul kabaca enlem aralığı

# API alan adı -> tablo kolon adı
COLUMN_MAP = {
    "parkID": "ispark_id",
    "parkName": "name",
    "lat": "lat",
    "lng": "lng",
    "capacity": "capacity",
    "emptyCapacity": "empty_capacity",
    "workHours": "work_hours",
    "parkType": "park_type",
    "freeTime": "free_time_min",
    "district": "district_raw",
    "isOpen": "is_open",
}

UPSERT_SQL = text("""
    INSERT INTO ispark_parks (
        ispark_id, name, park_type, capacity, empty_capacity, work_hours,
        free_time_min, is_open, district_raw, district_id, geom, synced_at
    ) VALUES (
        :ispark_id, :name, :park_type, :capacity, :empty_capacity, :work_hours,
        :free_time_min, :is_open, :district_raw, :district_id,
        ST_SetSRID(ST_MakePoint(:lng, :lat), 4326), now()
    )
    ON CONFLICT (ispark_id) DO UPDATE SET
        name           = EXCLUDED.name,
        park_type      = EXCLUDED.park_type,
        capacity       = EXCLUDED.capacity,
        empty_capacity = EXCLUDED.empty_capacity,
        work_hours     = EXCLUDED.work_hours,
        free_time_min  = EXCLUDED.free_time_min,
        is_open        = EXCLUDED.is_open,
        district_raw   = EXCLUDED.district_raw,
        district_id    = EXCLUDED.district_id,
        geom           = EXCLUDED.geom,
        synced_at      = now()
""")

# ---------------------------------------------------------------------------
# Yardımcı fonksiyonlar
# ---------------------------------------------------------------------------
_TR_MAP = str.maketrans("çğıöşüâîû", "cgiosuaiu")

# Aynı ilçenin eski/farklı adları
DISTRICT_ALIASES = {
    "eyup": "eyupsultan",
}


def normalize_district(value) -> str:
    s = normalize_tr(value)
    return DISTRICT_ALIASES.get(s, s)


def normalize_tr(value) -> str:
    """'ÜMRANİYE' ve 'Ümraniye' gibi yazımları karşılaştırılabilir hale getirir -> 'umraniye'."""
    if value is None or pd.isna(value):
        return ""
    s = str(value).strip().replace("İ", "i").replace("I", "ı").lower()
    return s.translate(_TR_MAP)


def to_int(v):
    return None if pd.isna(v) else int(v)


def to_str(v):
    return None if pd.isna(v) else str(v)


def to_bool(v):
    return None if pd.isna(v) else bool(v)


# ---------------------------------------------------------------------------
# 1) Çek (Extract)
# ---------------------------------------------------------------------------
def extract() -> pd.DataFrame:
    resp = requests.get(API_URL, timeout=30)
    resp.raise_for_status()
    df = pd.DataFrame(resp.json())
    log.info("API'den gelen kayıt: %d", len(df))

    missing = set(COLUMN_MAP) - set(df.columns)
    if missing:
        raise ValueError(f"API yanıtında beklenen alanlar yok: {missing}")
    return df[list(COLUMN_MAP)].rename(columns=COLUMN_MAP)


# ---------------------------------------------------------------------------
# 2) Temizle (Transform)
# ---------------------------------------------------------------------------
def clean(df: pd.DataFrame) -> gpd.GeoDataFrame:
    df = df.copy()

    # ID kontrolü ve tekrarlar
    df["ispark_id"] = pd.to_numeric(df["ispark_id"], errors="coerce")
    no_id = df["ispark_id"].isna()
    if no_id.any():
        log.warning("ID'si olmayan %d kayıt atlandı", no_id.sum())
        df = df[~no_id]
    df["ispark_id"] = df["ispark_id"].astype(int)

    dup = df["ispark_id"].duplicated(keep="first")
    if dup.any():
        log.warning("Tekrar eden %d parkID atlandı", dup.sum())
        df = df[~dup]

    # Koordinatlar: metin -> sayı ("41,02" gibi virgüllü yazımları da düzelt)
    for col in ("lat", "lng"):
        df[col] = pd.to_numeric(
            df[col].astype(str).str.replace(",", ".").str.strip(), errors="coerce"
        )

    # Enlem/boylam yer değiştirmiş mi?
    swapped = df["lat"].between(*LNG_RANGE) & df["lng"].between(*LAT_RANGE)
    if swapped.any():
        log.warning("Enlem/boylamı yer değiştirmiş %d kayıt düzeltildi", swapped.sum())
        df.loc[swapped, ["lat", "lng"]] = df.loc[swapped, ["lng", "lat"]].values

    # Boş, sıfır veya İstanbul dışı koordinatlar
    in_istanbul = df["lat"].between(*LAT_RANGE) & df["lng"].between(*LNG_RANGE)
    if (~in_istanbul).any():
        bad = df.loc[~in_istanbul, ["ispark_id", "name", "lat", "lng"]]
        log.warning("Koordinatı geçersiz %d kayıt atlandı:\n%s", len(bad), bad.head(10).to_string(index=False))
        df = df[in_istanbul]

    # Sayısal alanlar (negatif değerler geçersiz)
    for col in ("capacity", "empty_capacity", "free_time_min"):
        df[col] = pd.to_numeric(df[col], errors="coerce")
        neg = df[col] < 0
        if neg.any():
            log.warning("%s alanında negatif %d değer boş bırakıldı", col, neg.sum())
            df.loc[neg, col] = pd.NA

    # isOpen: 1/0 -> True/False
    df["is_open"] = pd.to_numeric(df["is_open"], errors="coerce").map({1: True, 0: False})

    # Metin alanları
    for col in ("name", "work_hours", "park_type", "district_raw"):
        df[col] = df[col].str.strip()
    no_name = df["name"].isna() | (df["name"] == "")
    df.loc[no_name, "name"] = "İSPARK " + df.loc[no_name, "ispark_id"].astype(str)

    # Point geometrisi (WGS84)
    gdf = gpd.GeoDataFrame(
        df, geometry=gpd.points_from_xy(df["lng"], df["lat"]), crs="EPSG:4326"
    )
    log.info("Temizlik sonrası kayıt: %d", len(gdf))
    return gdf


# ---------------------------------------------------------------------------
# 3) İlçeye bağla (Spatial Join)
# ---------------------------------------------------------------------------
def read_districts(engine) -> gpd.GeoDataFrame:
    districts = gpd.read_postgis("SELECT id, name, geom FROM districts", engine, geom_col="geom")
    if districts.empty:
        raise RuntimeError("districts tablosu boş. Önce: python -m etl.load_districts")
    return districts


def assign_districts(gdf: gpd.GeoDataFrame, districts: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    gdf = gdf.copy()

    # a) Nokta hangi ilçe poligonunun içinde?
    joined = gpd.sjoin(gdf[["geometry"]], districts, how="left", predicate="within")
    joined = joined[~joined.index.duplicated(keep="first")]
    gdf["district_id"] = joined["id"]
    gdf["district_name"] = joined["name"]

    # b) Hiçbir ilçeye düşmeyenler (kıyı, iskele vb.): metrik CRS'te en yakın ilçe
    unmatched = gdf["district_id"].isna()
    if unmatched.any():
        pts_m = gdf.loc[unmatched, ["geometry"]].to_crs(epsg=METRIC_CRS)
        districts_m = districts.to_crs(epsg=METRIC_CRS)
        near = gpd.sjoin_nearest(
            pts_m, districts_m, how="left", max_distance=NEAREST_MAX_M, distance_col="dist_m"
        )
        near = near[~near.index.duplicated(keep="first")]
        gdf.loc[near.index, "district_id"] = near["id"]
        gdf.loc[near.index, "district_name"] = near["name"]
        log.info(
            "İlçe sınırı dışında kalan %d nokta; %d tanesi %d m içindeki en yakın ilçeye atandı",
            unmatched.sum(), near["id"].notna().sum(), NEAREST_MAX_M,
        )

    still = gdf["district_id"].isna()
    if still.any():
        log.warning("İlçesi bulunamayan %d kayıt (district_id boş kalacak)", still.sum())

    # c) Veri kalitesi: API'nin verdiği ilçe ile konumdan bulunan ilçe uyuşuyor mu?
    has = gdf["district_id"].notna()
    mismatch = has & (
            gdf["district_raw"].map(normalize_district) != gdf["district_name"].map(normalize_district)
    )
    if mismatch.any():
        sample = gdf.loc[mismatch, ["ispark_id", "name", "district_raw", "district_name"]]
        log.warning(
            "API ilçesi ile konum ilçesi uyuşmayan %d kayıt:\n%s",
            mismatch.sum(), sample.head(15).to_string(index=False),
        )
    return gdf


# ---------------------------------------------------------------------------
# 4) Veritabanına yaz (Load)
# ---------------------------------------------------------------------------
def load(gdf: gpd.GeoDataFrame, engine) -> None:
    rows = [
        {
            "ispark_id": int(r.ispark_id),
            "name": r.name,
            "park_type": to_str(r.park_type),
            "capacity": to_int(r.capacity),
            "empty_capacity": to_int(r.empty_capacity),
            "work_hours": to_str(r.work_hours),
            "free_time_min": to_int(r.free_time_min),
            "is_open": to_bool(r.is_open),
            "district_raw": to_str(r.district_raw),
            "district_id": to_int(r.district_id),
            "lng": float(r.lng),
            "lat": float(r.lat),
        }
        for r in gdf.itertuples(index=False)
    ]
    with engine.begin() as conn:
        conn.execute(UPSERT_SQL, rows)
    log.info("ispark_parks tablosuna %d kayıt yazıldı", len(rows))


def main() -> None:
    engine = get_engine()
    districts = read_districts(engine)
    gdf = clean(extract())
    gdf = assign_districts(gdf, districts)
    load(gdf, engine)


if __name__ == "__main__":
    main()