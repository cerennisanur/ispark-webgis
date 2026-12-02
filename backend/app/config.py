"""Uygulama ayarları. Değerler proje kök dizinindeki .env dosyasından okunur."""
import os
from pathlib import Path

from dotenv import load_dotenv

# backend/app/config.py -> proje kök dizini iki üst klasör
ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")


class Settings:
    DB_USER: str = os.getenv("POSTGRES_USER", "")
    DB_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "")
    DB_HOST: str = os.getenv("POSTGRES_HOST", "localhost")
    DB_PORT: int = int(os.getenv("POSTGRES_PORT", "5432"))
    DB_NAME: str = os.getenv("POSTGRES_DB", "")


settings = Settings()
