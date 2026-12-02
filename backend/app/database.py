"""Veritabanı bağlantısı. Diğer katmanlar bağlantıyı buradan alır."""
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.engine import URL, Connection

from app.config import settings

engine = create_engine(
    URL.create(
        drivername="postgresql+psycopg2",
        username=settings.DB_USER,
        password=settings.DB_PASSWORD,
        host=settings.DB_HOST,
        port=settings.DB_PORT,
        database=settings.DB_NAME,
    ),
    pool_pre_ping=True,
)


def get_connection() -> Iterator[Connection]:
    """Her istek için bir bağlantı açar, istek bitince kapatır."""
    with engine.connect() as conn:
        yield conn
