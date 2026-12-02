# İSPARK Web GIS

İstanbul'daki İSPARK otoparklarını İBB Açık Veri Portalı'ndan alıp harita üzerinde gösteren,
kullanıcının yeni otoparklar ekleyip düzenleyebildiği uçtan uca bir Web CBS uygulaması.

**Teknolojiler:** PostgreSQL 16 + PostGIS 3.4 · Python (GeoPandas, Shapely, FastAPI) · Leaflet · Docker Compose

---

## İçindekiler

1. [Özellikler](#özellikler)
2. [Mimari](#mimari)
3. [Gereksinimler](#gereksinimler)
4. [Kurulum (Linux)](#kurulum-linux)
5. [Servisler ve ortam değişkenleri](#servisler-ve-ortam-değişkenleri)
6. [Kullanım](#kullanım)
7. [API uç noktaları](#api-uç-noktaları)
8. [Verinin güncellenmesi (ETL)](#verinin-güncellenmesi-etl)
9. [Proje yapısı](#proje-yapısı)
10. [Docker olmadan yerel geliştirme](#docker-olmadan-yerel-geliştirme)
11. [Sık kullanılan komutlar](#sık-kullanılan-komutlar)
12. [Sorun giderme](#sorun-giderme)
13. [Veri kaynakları ve lisanslar](#veri-kaynakları-ve-lisanslar)

Teknik kararlar ve gerekçeleri için: **[DECISIONS.md](DECISIONS.md)**

---

## Özellikler

### Harita ve arayüz
- Tam ekran (full extent), mobil uyumlu Leaflet haritası
- **İki katman:** resmi İSPARK otoparkları (daire) ve kullanıcı otoparkları (kare); katman paneli ile açılıp kapatılabilir
- **Detay popup'ı:** kapasite, boş yer, doluluk oranı, tip, ilçe, çalışma saatleri
- **Çift koordinat sistemi:** her nokta için WGS84 (EPSG:4326, derece) ve UTM Zone 35N (EPSG:32635, metre)
- **Modal form** ile ekleme ve güncelleme; haritaya tıklayınca koordinat forma otomatik dolar
- **Alan bazlı doğrulama:** frontend + API (Pydantic) + veritabanı (CHECK kısıtları)
- Onay pencereli silme

### Seçmeli modül A – Frontend & Web CBS
- **Mekânsal kümeleme:** zoom seviyesine göre dinamik küme (Leaflet.markercluster)
- **Temalandırma:** otopark türüne (açık / kapalı / yol üstü) veya doluluk oranına göre semboloji, dinamik lejant
- **Canlı mesafe filtresi:** haritada seçilen merkezin 1 km (250 m – 3 km ayarlanabilir) çevresindeki otoparklar; merkez sürüklendikçe sonuçlar güncellenir

### Veri ve backend
- İSPARK web servisinden JSON veri çekme, GeoPandas ile temizleme ve Point geometrisine dönüştürme
- İlçe sınırlarıyla **spatial join**; API'nin verdiği ilçe ile konumdan bulunan ilçenin karşılaştırılması (veri kalitesi raporu)
- Orijinal İSPARK verisi ve kullanıcı kayıtları **ayrı tablolarda**
- Katmanlı REST API (router → service → repository); veritabanına doğrudan erişim yok
- Filtreleme, ilçe istatistikleri ve yakındaki otopark araması PostGIS SQL sorgularıyla (`ST_DWithin`, `ST_Distance`, `ST_Area`, `ST_Transform`)
- Tüm sistem tek komutla: `docker compose up --build`

---

## Mimari

```
                    ┌─────────────────────────────┐
  Tarayıcı ───────► │ frontend  (nginx, :8080)    │  HTML5 / CSS3 / ES modülleri + Leaflet
     │              └─────────────────────────────┘
     │ fetch (JSON / GeoJSON)
     ▼
┌─────────────────────────────┐          ┌──────────────────────────────┐
│ api  (FastAPI, :8001)       │ ───SQL──►│ db  (PostgreSQL 16 +         │
│ routers → services →        │          │      PostGIS 3.4, :5433)     │
│ repositories                │          └──────────────────────────────┘
└─────────────────────────────┘                        ▲
                                                       │ upsert
┌─────────────────────────────┐                        │
│ etl  (Python, bir kez)      │ ───────────────────────┘
│ İSPARK API + ilçe sınırları │ ◄── https://api.ibb.gov.tr/ispark/Park
└─────────────────────────────┘
```

Başlangıç sırası: `db` hazır olunca → `etl` (veriyi yükleyip çıkar) ve `api`; `api` hazır olunca → `frontend`.

---

## Gereksinimler

| Gereksinim | Sürüm / Not |
|---|---|
| İşletim sistemi | Linux (Ubuntu 22.04+ / Debian 12+ önerilir). Ubuntu (WSL2) üzerinde test edildi. |
| Docker Engine | 24 veya üzeri |
| Docker Compose | v2 (`docker compose` komutu) |
| Git | Herhangi bir güncel sürüm |
| Boş portlar | `5433` (veritabanı), `8001` (API), `8080` (harita) |
| Disk | ~2 GB (Docker imajları) |
| İnternet | İSPARK API'si, harita altlığı (OpenStreetMap) ve Leaflet (unpkg CDN) için gerekli |

### Docker kurulu mu?

```bash
docker --version          # Docker version 24.x veya üzeri
docker compose version    # Docker Compose version v2.x
```

Kurulu değilse resmi kurulum kılavuzunu izleyin: <https://docs.docker.com/engine/install/>

Docker komutlarını `sudo` olmadan çalıştırmak için kullanıcınızı `docker` grubuna ekleyin, ardından oturumu kapatıp açın:

```bash
sudo usermod -aG docker $USER
```

---

## Kurulum (Linux)

### 1. Depoyu klonlayın

```bash
git clone https://github.com/cerennisanur/ispark-webgis.git
cd ispark-webgis
```

### 2. Ortam değişkenlerini hazırlayın

```bash
cp .env.example .env
```

`.env` dosyasını açıp en azından **şifreyi** değiştirin:

```bash
nano .env      # POSTGRES_PASSWORD=degistir_beni  ->  kendi şifreniz
```

Diğer değerler varsayılan haliyle çalışır. Değişkenlerin açıklaması: [Servisler ve ortam değişkenleri](#servisler-ve-ortam-değişkenleri).

### 3. Sistemi başlatın

```bash
docker compose up --build -d
```

İlk çalıştırmada imajlar oluşturulduğu için birkaç dakika sürebilir. Bu komut sırasıyla:

1. PostGIS veritabanını başlatır ve şemayı (`db/schema.sql`) kurar,
2. ETL ile 39 ilçe sınırını ve İSPARK otoparklarını yükler,
3. REST API'yi ve harita arayüzünü başlatır.

### 4. Kontrol edin

```bash
docker compose ps -a
```

Beklenen durum:

| Servis | STATUS |
|---|---|
| `db` | `Up (healthy)` |
| `etl` | `Exited (0)` — veriyi yükleyip başarıyla kapandı |
| `api` | `Up (healthy)` |
| `frontend` | `Up` |

ETL çıktısı:

```bash
docker compose logs etl | grep INFO
# INFO | districts tablosuna 39 kayıt yazıldı
# INFO | ispark_parks tablosuna 233 kayıt yazıldı     (sayı API'ye göre değişebilir)
```

### 5. Uygulamayı açın

| Adres | İçerik |
|---|---|
| <http://localhost:8080> | Harita arayüzü |
| <http://localhost:8001/docs> | API dokümantasyonu ve test arayüzü (Swagger) |
| <http://localhost:8001/api/health> | API sağlık kontrolü |

---

## Servisler ve ortam değişkenleri

### Servisler (`docker-compose.yml`)

| Servis | İmaj | Port (ana makine) | Görev |
|---|---|---|---|
| `db` | `postgis/postgis:16-3.4` | `5433` → 5432 | Veritabanı; veri `pgdata` volume'ünde kalıcı |
| `etl` | `python:3.12-slim` | – | İlçe sınırları + İSPARK verisini yükler, bir kez çalışıp çıkar |
| `api` | `python:3.12-slim` | `8001` | FastAPI REST API |
| `frontend` | `nginx:1.27-alpine` | `8080` → 80 | Statik harita arayüzü |

Container'lar birbirine Docker ağı üzerinden `db:5432` ile bağlanır. `5433` yalnızca ana makineden
(DBeaver, QGIS vb.) bağlanmak içindir.

### Ortam değişkenleri (`.env`)

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `POSTGRES_DB` | `ispark` | Veritabanı adı |
| `POSTGRES_USER` | `ispark` | Veritabanı kullanıcısı |
| `POSTGRES_PASSWORD` | `degistir_beni` | Veritabanı şifresi (**boş bırakılamaz**) |
| `POSTGRES_HOST` | `localhost` | Docker dışından bağlanırken sunucu (container'larda otomatik `db`) |
| `POSTGRES_PORT` | `5433` | Veritabanının ana makinede açıldığı port |
| `API_PORT` | `8001` | API'nin ana makinede açıldığı port |
| `FRONTEND_PORT` | `8080` | Haritanın ana makinede açıldığı port |
| `CORS_ORIGINS` | `http://localhost:8080,...` | API'ye istek atabilecek frontend adresleri (virgülle ayrılmış) |

> **Not:** `API_PORT` değiştirilirse `frontend/js/config.js` içindeki `API_BASE_URL` de güncellenmelidir.
> `FRONTEND_PORT` değiştirilirse yeni adres `CORS_ORIGINS` listesine eklenmelidir.

---

## Kullanım

| İşlem | Nasıl? |
|---|---|
| Otopark detayı | Bir noktaya tıklayın. Popup'ta detaylar ve WGS84 / UTM 35N koordinatları görünür. |
| Katmanları açma/kapama | Sağ üstteki **Katmanlar** panelinden |
| Kümeleme | Katman panelindeki **Kümeleme** kutusu |
| Temalandırma | Katman panelinde **Temalandırma**: Katman / Otopark türü / Doluluk oranı |
| Yeni otopark | **+ Otopark Ekle** → haritada konuma tıklayın → formu doldurun → **Kaydet** |
| Düzenleme | Kullanıcı otoparkının popup'ında **Düzenle** |
| Silme | Kullanıcı otoparkının popup'ında **Sil** → onaylayın |
| Mesafe filtresi | **Mesafe filtresi** → haritada merkeze tıklayın. Merkezi sürükleyin veya yarıçapı kaydırıcıyla değiştirin; sonuçlar canlı güncellenir. |

İSPARK verisi salt okunurdur; yalnızca kullanıcı otoparkları eklenip düzenlenebilir ve silinebilir.

---

## API uç noktaları

Etkileşimli dokümantasyon: <http://localhost:8001/docs>

| Yöntem | Uç nokta | Açıklama |
|---|---|---|
| `GET` | `/api/health` | API ve PostGIS sağlık kontrolü |
| `GET` | `/api/ispark-parks` | İSPARK otoparkları (GeoJSON FeatureCollection). Filtre: `district_id`, `park_type` |
| `GET` | `/api/ispark-parks/{id}` | İSPARK otoparkı detayı + çift koordinat |
| `GET` | `/api/user-parks` | Kullanıcı otoparkları (GeoJSON FeatureCollection) |
| `GET` | `/api/user-parks/{id}` | Kullanıcı otoparkı detayı + çift koordinat |
| `POST` | `/api/user-parks` | Yeni kullanıcı otoparkı → `201 Created` |
| `PUT` | `/api/user-parks/{id}` | Kullanıcı otoparkını güncelle |
| `DELETE` | `/api/user-parks/{id}` | Kullanıcı otoparkını sil → `204 No Content` |
| `GET` | `/api/parks/nearby` | Yakındaki otoparklar, mesafeye göre sıralı (GeoJSON) |
| `GET` | `/api/stats/districts` | İlçe bazında otopark sayısı, kapasite, doluluk, km² başına kapasite |

### `/api/parks/nearby` parametreleri

| Parametre | Zorunlu | Aralık / Değerler | Varsayılan |
|---|---|---|---|
| `lat` | Evet | 40.7 – 41.7 | – |
| `lng` | Evet | 27.9 – 30.0 | – |
| `radius` | Hayır | 50 – 10000 (metre) | 1000 |
| `limit` | Hayır | 1 – 100 | 20 |
| `source` | Hayır | `all`, `ispark`, `user` | `all` |

### Kullanıcı otoparkı doğrulama kuralları (`POST` / `PUT`)

| Alan | Kural |
|---|---|
| `name` | Zorunlu, 3–200 karakter |
| `park_type` | Zorunlu: `ACIK`, `KAPALI` veya `YOL_USTU` |
| `capacity` | Zorunlu, 1–10000 tam sayı |
| `description` | İsteğe bağlı, en fazla 500 karakter |
| `lat`, `lng` | Zorunlu, İstanbul aralığında; nokta bir ilçe poligonunun içinde olmalı (ilçe otomatik atanır) |

Kurallara uymayan isteklere `422` döner; yanıt hangi alanın neden hatalı olduğunu belirtir.

### Örnekler

```bash
# Yeni otopark ekle
curl -X POST http://localhost:8001/api/user-parks \
  -H "Content-Type: application/json" \
  -d '{"name":"Kadıköy Rıhtım Açık Otoparkı","park_type":"ACIK","capacity":120,"lat":40.9909,"lng":29.0270}'

# Taksim'in 1 km çevresindeki otoparklar
curl "http://localhost:8001/api/parks/nearby?lat=41.0369&lng=28.9850&radius=1000"

# İlçe istatistikleri
curl http://localhost:8001/api/stats/districts
```

---

## Verinin güncellenmesi (ETL)

ETL, `docker compose up` sırasında bir kez çalışır. İSPARK verisini (ör. boş kapasite) güncellemek için tekrar çalıştırın:

```bash
docker compose run --rm etl
```

Yükleme **upsert** ile yapıldığı için kayıtlar çoğalmaz, güncellenir. Kullanıcı otoparkları etkilenmez.

ETL adımları:

1. **İlçeler** (`etl/load_districts.py`): `data/boundaries/ilce_sinirlari_osm.geojson` → `admin_level=6` poligonları filtrele → geometri geçerliliği ve CRS kontrolü → `districts`
2. **Otoparklar** (`etl/load_ispark.py`): İSPARK API → koordinatları sayıya çevir, bozuk/İstanbul dışı/tekrar eden kayıtları ayıkla → Point geometrisi → ilçe poligonlarıyla spatial join (sınır dışı noktalar için EPSG:32635'te 500 m içindeki en yakın ilçe) → API ilçesi ile konum ilçesini karşılaştır ve uyuşmazlıkları logla → `ispark_parks`

---

## Proje yapısı

```
ispark-webgis/
├── backend/                     REST API (FastAPI)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py              Uygulama, router'lar, CORS, hata işleyiciler
│       ├── config.py            .env ayarları
│       ├── database.py          Veritabanı bağlantısı
│       ├── exceptions.py        NotFoundError (404), BusinessRuleError (422)
│       ├── routers/             HTTP katmanı (controller)
│       ├── services/            İş kuralları
│       ├── repositories/        SQL sorguları (yalnızca burada)
│       └── schemas/             Pydantic modelleri ve doğrulama kuralları
├── etl/                         Veri yükleme (Python + GeoPandas)
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── db.py
│   ├── load_districts.py
│   └── load_ispark.py
├── frontend/                    Harita arayüzü (HTML5, CSS3, ES modülleri, Leaflet)
│   ├── Dockerfile
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── main.js              Giriş noktası: modülleri birbirine bağlar
│       ├── config.js            API adresi, harita ayarları
│       ├── api.js               REST API ile konuşan tek modül
│       ├── map.js               Harita ve temel kontroller
│       ├── layers.js            İki katman, kümeleme, tema, filtre
│       ├── layerPanel.js        Katman paneli ve lejant
│       ├── theme.js             Semboloji (tür / doluluk), SVG ikonlar
│       ├── popup.js             Detay popup'ı, çift koordinat
│       ├── form.js              Modal form
│       ├── validation.js        Frontend doğrulama kuralları
│       ├── picker.js            Haritada konum seçme
│       ├── distanceFilter.js    Canlı mesafe filtresi
│       ├── confirm.js           Onay penceresi
│       └── notify.js            Bildirimler
├── db/
│   └── schema.sql               Tablolar, kısıtlar, ilişkiler, mekânsal indeksler (DDL)
├── data/
│   └── boundaries/              İlçe sınırları (OpenStreetMap)
├── docker-compose.yml
├── .env.example
├── DECISIONS.md                 Mimari karar notları
└── README.md
```

### Veritabanı tabloları

| Tablo | İçerik | Yazan |
|---|---|---|
| `ispark_parks` | Resmi İSPARK otoparkları | Yalnızca ETL |
| `user_parks` | Kullanıcının eklediği otoparklar | REST API |
| `districts` | 39 ilçe sınırı (MultiPolygon) | ETL |
| `neighborhoods` | Mahalle sınırları (şemada hazır, şu an boş) | – |

Tüm geometriler EPSG:4326 olarak saklanır; her geometri kolonunda GIST indeksi, metre bazlı
sorgular için ayrıca `geography` GIST indeksi vardır. Ayrıntılar: [`db/schema.sql`](db/schema.sql)

---

## Docker olmadan yerel geliştirme

Yalnızca veritabanını Docker'da çalıştırıp API'yi ve frontend'i elle başlatmak için:

```bash
# 1. Python ortamı (Ubuntu'da gerekirse: sudo apt install python3-venv)
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt -r etl/requirements.txt

# 2. Yalnızca veritabanı
docker compose up -d db

# 3. ETL (proje kök dizininden)
python -m etl.load_districts
python -m etl.load_ispark

# 4. API (ayrı terminal; docker compose ile API zaten çalışıyorsa bu adımı atlayın)
cd backend
uvicorn app.main:app --reload --port 8001  # http://localhost:8001/docs

# 5. Frontend (ayrı terminal, proje kök dizininden)
cd frontend
python3 -m http.server 5500            # http://localhost:5500
```

Bu modda ETL ve API, `.env` dosyasındaki `POSTGRES_HOST=localhost` ve `POSTGRES_PORT=5433` ile bağlanır.

---

## Sık kullanılan komutlar

| Komut | Ne yapar? |
|---|---|
| `docker compose up --build -d` | Sistemi oluştur ve arka planda başlat |
| `docker compose ps -a` | Servislerin durumu |
| `docker compose logs -f api` | API loglarını canlı izle |
| `docker compose run --rm etl` | İSPARK verisini güncelle |
| `docker compose stop` | Durdur (veri korunur) |
| `docker compose down` | Container'ları kaldır (veri korunur) |
| `docker compose down -v` | Container'ları **ve veritabanını** sil (temiz başlangıç) |
| `docker compose exec db psql -U ispark -d ispark` | Veritabanı konsolu |

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| `port is already allocated` | 5433, 8001 veya 8080 portunu başka bir uygulama kullanıyor. `.env` içinde `POSTGRES_PORT`, `API_PORT` veya `FRONTEND_PORT` değerini değiştirin. |
| `db` başlamıyor, logda şifre hatası | `.env` içinde `POSTGRES_PASSWORD` boş olmamalı. |
| `etl` durumu `Exited (1)` | `docker compose logs etl` ile hatayı inceleyin. En sık neden: İSPARK API'sine erişilemiyor (internet). Bağlantı gelince `docker compose run --rm etl`. |
| Harita açılıyor ama katmanlar boş, panelde `!` | Tarayıcı konsolunda (F12) CORS hatası varsa frontend adresini `CORS_ORIGINS` listesine ekleyip `docker compose up -d api` ile API'yi yeniden başlatın. |
| Şemadaki değişiklik veritabanına yansımıyor | `schema.sql` yalnızca veritabanı ilk oluşturulurken çalışır. `docker compose down -v && docker compose up --build -d` (veri silinir, ETL yeniden yükler). |
| Harita altlığı veya ikonlar görünmüyor | OpenStreetMap ve unpkg.com için internet erişimi gerekir. |

---

## Veri kaynakları ve lisanslar

| Veri / Yazılım | Kaynak | Lisans |
|---|---|---|
| İSPARK otoparkları | [İBB Açık Veri Portalı](https://data.ibb.gov.tr/) – `https://api.ibb.gov.tr/ispark/Park` | İBB Açık Veri Portalı kullanım koşulları |
| İlçe sınırları | © [OpenStreetMap](https://www.openstreetmap.org/copyright) katkıcıları (Overpass API) | ODbL 1.0 |
| Harita altlığı | © OpenStreetMap katkıcıları | ODbL 1.0 |
| Leaflet 1.9 | <https://leafletjs.com> | BSD-2-Clause |
| Leaflet.markercluster 1.5 | <https://github.com/Leaflet/Leaflet.markercluster> | MIT |
