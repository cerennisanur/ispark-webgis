# İSPARK Web GIS - ETL (bir kez çalışır: ilçeler + İSPARK otoparkları)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY etl/requirements.txt etl/requirements.txt
RUN pip install --no-cache-dir -r etl/requirements.txt

COPY etl ./etl
COPY data/boundaries ./data/boundaries

RUN useradd --create-home --uid 1000 appuser
USER appuser

# Sıra önemli: otoparklar ilçelere bağlanacağı için önce ilçeler
CMD ["sh", "-c", "python -m etl.load_districts && python -m etl.load_ispark"]
