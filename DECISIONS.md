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
