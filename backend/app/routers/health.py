"""Sağlık kontrolü: API ve veritabanı çalışıyor mu?"""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.database import get_connection

router = APIRouter(prefix="/api", tags=["Sağlık"])


@router.get("/health")
def health(conn: Connection = Depends(get_connection)):
    postgis_version = conn.execute(text("SELECT PostGIS_Version()")).scalar()
    return {"status": "ok", "postgis": postgis_version}
