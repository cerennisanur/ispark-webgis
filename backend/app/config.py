"""Uygulama ayarları. Değerler proje kök dizinindeki .env dosyasından okunur."""
import os
from pathlib import Path

from dotenv import load_dotenv

# backend/app/config.py -> proje kök dizini iki üst klasör
ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")

_DEFAULT_CORS = "http://localhost:5500,http://127.0.0.1:5500"


class Settings:
    DB_USER: str = os.getenv("POSTGRES_USER", "")
    DB_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "")
    DB_HOST: str = os.getenv("POSTGRES_HOST", "localhost")
    DB_PORT: int = int(os.getenv("POSTGRES_PORT", "5432"))
    DB_NAME: str = os.getenv("POSTGRES_DB", "")

    # Frontend'in API'ye istek atabileceği adresler (virgülle ayrılmış)
    CORS_ORIGINS: list[str] = [
        o.strip() for o in os.getenv("CORS_ORIGINS", _DEFAULT_CORS).split(",") if o.strip()
    ]


settings = Settings()
