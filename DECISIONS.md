# Teknik Kararlar

## 001 – Veritabanı: PostgreSQL 16 + PostGIS 3.4 (Docker)
- Mekânsal sorgular için PostGIS seçildi.
- Docker ile kurulum tek komutla tekrarlanabilir.
- Şifreler .env dosyasında; repoya yalnızca .env.example giriyor.

## 002 – Yerel port: 5433
- Geliştirme bilgisayarında kurulu bir PostgreSQL 5432 portunu kullanıyor.
- Çakışmayı önlemek için Docker'daki PostGIS dışarıya 5433 portundan açıldı (`.env` içinde `POSTGRES_PORT=5433`).

## İlk veri kontrolü
- **Bulgular:**
  - Toplam kayıt: 234
  - Boş değer: 0 (tüm alanlar dolu)
  - Tekrarlanan satır: 0
- **Karar:** Eksik veya tekrar eden kayıt olmadığı için hiçbir kayıt silinmedi.

## 003 - İlk veri kontrolü
- **Bulgular:**
  - Toplam kayıt: 234
  - Boş değer: 0 (tüm alanlar dolu)
  - Tekrarlanan satır: 0
- **Karar:** Eksik veya tekrar eden kayıt olmadığı için hiçbir kayıt silinmedi.

## 008 – REST API: FastAPI + katmanlı mimari

- Frontend veritabanına doğrudan erişmiyor; tüm işlemler REST API üzerinden JSON ile yapılıyor.
- **FastAPI** seçildi: Pydantic ile otomatik doğrulama, `/docs` adresinde otomatik
  Swagger arayüzü ve ETL ile aynı dil (Python).
- Kod üç katmana ayrıldı (tek sorumluluk ilkesi):
  - `routers/`: HTTP isteğini alır, servisi çağırır; SQL veya iş kuralı içermez.
  - `services/`: iş kuralları (kayıt yoksa `NotFoundError`, nokta ilçe dışındaysa `BusinessRuleError`).
  - `repositories/`: SQL sorguları yalnızca burada.
- Katmanlar bağımlılık enjeksiyonuyla birbirine bağlanıyor (`Depends(get_service)`):
  servis, repository'yi kendisi oluşturmuyor, dışarıdan alıyor.
- Servis katmanı FastAPI'ye bağımlı değil; hatalar `main.py`'deki exception
  handler'larla HTTP koduna çevriliyor (404, 422).

## 009 – Veri doğrulama: üç katman

1. **Frontend formu:** kullanıcıya anında geri bildirim (Adım 5).
2. **API (Pydantic):** alan bazlı kurallar (ad 3–200 karakter, kapasite 1–10000,
   tip `ACIK`/`KAPALI`/`YOL_USTU`, koordinat İstanbul aralığında).
   İş kuralı: nokta bir ilçe poligonunun içinde olmalı; ilçe `ST_Intersects`
   ile otomatik atanıyor.
3. **Veritabanı:** CHECK, NOT NULL ve FOREIGN KEY kısıtları (son savunma hattı).
- İş kuralı hataları da Pydantic hatalarıyla aynı biçimde (422, `detail[].loc`)
  döndürülüyor; frontend tüm hataları tek bir kodla işleyebiliyor.

## 010 – GeoJSON üretimi ve mekânsal sorgular SQL'de

- Harita katmanları için GeoJSON FeatureCollection, PostGIS'in `ST_AsGeoJSON` ve
  `json_agg` fonksiyonlarıyla tek bir SQL sorgusunda üretiliyor.
- Detay yanıtlarında koordinat hem EPSG:4326 hem EPSG:32635 olarak veriliyor;
  dönüşüm `ST_Transform` ile veritabanında yapılıyor.
- Yakındaki otoparklar: `ST_DWithin` (geography) ile yarıçap filtresi, ardından
  `ST_Distance` ile metre cinsinden sıralama. İki tablo `UNION ALL` ile birlikte taranıyor.
- İlçe istatistikleri: alan `ST_Area(geom::geography)` ile km² olarak hesaplanıyor.
- **Sorgu planı notu:** `EXPLAIN ANALYZE` çıktısında küçük tablo boyutu (~233 satır)
  nedeniyle PostgreSQL sıralı taramayı (`Seq Scan`) seçiyor. Bu beklenen bir durum;
  veri büyüdükçe `GIST((geom::geography))` indeksi devreye girecektir.

## 011 – CORS

- Tarayıcının farklı porttan çalışan frontend'in isteklerini engellememesi için
  CORS ara katmanı eklendi.
- Herkese izin vermek (`*`) yerine yalnızca `.env` içindeki `CORS_ORIGINS`
  listesindeki adreslere izin veriliyor.
