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

## 012 – Harita kütüphanesi: Leaflet 1.9

- Ödevin izin verdiği dört kütüphane (ESRI JS API, Mapbox GL JS, MapLibre GL, Leaflet)
  arasından **Leaflet** seçildi.
- **Gerekçe:**
  - Veri boyutu küçük (~233 nokta); vektör karo veya WebGL gerektirmiyor.
  - Tek `<script>` satırıyla kurulum; API anahtarı veya derleme adımı yok.
  - GeoJSON'u doğrudan okuyabiliyor (`L.geoJSON`); API çıktısı dönüşümsüz kullanılıyor.
  - Kümeleme gibi ileri özellikler için olgun eklenti ekosistemi (ör. Leaflet.markercluster).
- Altlık harita: OpenStreetMap karoları (atıf sağ altta gösteriliyor).

## 013 – Frontend mimarisi: framework'süz ES modülleri

- React/Vue gibi bir framework kullanılmadı; HTML5, CSS3 ve tarayıcıların yerleşik
  ES modülleri (`import`/`export`) kullanıldı. Derleme adımı veya `npm` gerekmiyor.
- Kod görevlere göre modüllere ayrıldı:

  | Modül | Sorumluluk |
  |---|---|
  | `config.js` | API adresi ve harita ayarları |
  | `api.js` | REST API ile konuşan **tek** modül (`fetch`) |
  | `map.js` | Harita, altlık, zoom, ölçek, imleç koordinatı |
  | `layers.js` | İki GeoJSON katmanı ve yenilenmesi |
  | `layerPanel.js` | Katman açma/kapama, lejant, kayıt sayısı |
  | `popup.js` | Detay popup'ı, çift koordinat tablosu |
  | `picker.js` | Haritada konum seçme modu |
  | `form.js` | Modal form, alan doğrulaması, sunucu hatalarını gösterme |
  | `validation.js` | Doğrulama kuralları (Pydantic şemasıyla aynı) |
  | `confirm.js` | Onay penceresi |
  | `notify.js` | Bildirimler |
  | `main.js` | Modülleri birbirine bağlayan giriş noktası |

- **Harita ve form modülleri birbirini tanımıyor.** İletişim geri çağırmalarla
  (callback) `main.js` üzerinden kuruluyor. Örneğin `layers.js` yalnızca "otoparka
  tıklandı" bilgisini veriyor; popup açma kararını `main.js` veriyor.

## 014 – Kullanıcı deneyimi, doğrulama ve güvenlik

- Ekleme ve düzenleme aynı modal formu kullanıyor; modal için HTML5 `<dialog>`
  elemanı tercih edildi (Esc ile kapanma, arka plan karartma, odak yönetimi yerleşik).
- Yeni kayıt: "+ Otopark Ekle" → haritada konum seçme → form, koordinatlar dolu açılıyor.
  Seçilen konum haritada taslak işaretçiyle gösteriliyor.
- Doğrulama: alandan çıkınca ve gönderimde; hatalı alan düzeltildikçe mesaj anında
  kayboluyor. API'nin 422 yanıtları (ör. ilçe dışı nokta) ilgili alanın altına yazılıyor.
- Silme işleminde onay penceresi var; odak varsayılan olarak "Vazgeç" düğmesinde.
- **XSS koruması:** Kullanıcıdan gelen metinler (ad, açıklama) popup'ta HTML olarak
  yorumlanmadan, kaçışlanarak (`esc()`) veya `textContent` ile gösteriliyor.
- Hızlı art arda tıklamalarda eski isteğin yanıtı yenisinin üzerine yazılmıyor
  (istek sıra numarası).

## 015 – Responsive tasarım

- Harita `100vw × 100dvh` (full extent); `dvh` mobilde adres çubuğu payını hesaba katıyor.
- 768 px altında: katman paneli kapalı başlıyor, form ekranın altından açılan bir
  panele dönüşüyor, form alanları alt alta diziliyor, imleç koordinatı gizleniyor.
- Dokunmatik hedefler en az 32–44 px; form alanlarında 16 px yazı boyutu
  (iOS'ta odaklanınca otomatik yakınlaştırmayı önlüyor).
- İki katman renk ile birlikte **şekil** ile de ayrılıyor (daire / karo); renk
  ayrımı yapamayan kullanıcılar için.

## 016 – Seçmeli modül: A (Frontend & Web CBS)

A modülünün üç özelliği de uygulandı. Mevcut modüler yapı korunarak eklendi;
`api.js`, `form.js`, `popup.js` ve `validation.js` değişmedi.

### Mekânsal kümeleme
- **Leaflet.markercluster 1.5** kullanıldı. Her katmanın kendi küme grubu var; böylece
  İSPARK ve kullanıcı noktaları birbirine karışmıyor ve katman açma/kapama çalışıyor.
- Küme yarıçapı 50 px; zoom 17 ve üzerinde kümeleme kapanıyor (sokak ölçeği).
- Katman panelinden kümeleme açılıp kapatılabiliyor.
- Veri bir kez yükleniyor; tema, kümeleme veya filtre değiştiğinde API'ye yeni istek
  atılmadan eldeki veriden yeniden çiziliyor.

### Temalandırma
- Üç tema: **Katman** (kaynağa göre renk), **Otopark türü** (renk + SVG ikon),
  **Doluluk oranı** (yeşil < %50 ≤ sarı < %85 ≤ kırmızı, gri = veri yok).
- İSPARK (`AÇIK OTOPARK`, `KAPALI OTOPARK`, `YOL ÜSTÜ`) ve kullanıcı (`ACIK`, `KAPALI`,
  `YOL_USTU`) tür değerleri ortak bir koda eşleniyor (`normalizeParkType`).
- Şekil her temada kaynağı gösteriyor: **daire = İSPARK, kare = kullanıcı**. Renk ayrımı
  yapamayan kullanıcılar için renk tek başına anlam taşımıyor.
- Doluluk temasında küme rengi, içindeki otoparkların ortalama doluluğunu gösteriyor.
- Lejant seçilen temaya göre otomatik güncelleniyor.
- İkonlar inline SVG; dış ikon dosyası yok. Aynı görünümdeki işaretçiler aynı ikon
  nesnesini paylaşıyor (önbellek).
- **Sınırlılık:** Doluluk, ETL'in son çalıştırıldığı andaki değerdir; gerçek zamanlı değildir.
  Popup'ta "Veri güncelleme" tarihi gösteriliyor.

### Canlı mesafe filtresi
- Kullanıcı haritada bir merkez seçiyor; varsayılan yarıçap **1 km** (250 m – 3 km
  arasında kaydırıcıyla değiştirilebilir).
- Hangi otoparkların yarıçap içinde olduğuna **sunucu** karar veriyor:
  `GET /api/parks/nearby` → PostGIS `ST_DWithin` (geography) + `ST_Distance` ile sıralama.
  Böylece mesafe, Dünya'nın eğriliği hesaba katılarak metre cinsinden doğru hesaplanıyor.
- **Canlı güncelleme:** Merkez işaretçisi sürüklenebilir; daire ve yarıçap anında
  değişiyor, sonuçlar kullanıcı 250 ms durduğunda tek istekle güncelleniyor (debounce).
  Eski yanıtların yenilerin üzerine yazmaması için istek sıra numarası kullanılıyor.
- Sonuç panelinde mesafeye göre sıralı liste; bir satıra tıklayınca harita o otoparka
  gidiyor ve popup açılıyor. Katman panelindeki sayılar `görünen / toplam` biçiminde.
- Merkez API'nin kabul ettiği İstanbul aralığının dışındaysa istek gönderilmiyor;
  kullanıcıya açıklama gösteriliyor.
- Filtre açıkken otopark eklenir veya silinirse sonuçlar otomatik yenileniyor.
