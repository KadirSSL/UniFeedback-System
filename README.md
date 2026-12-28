UniFeedback-System
 <br>
Üniversite öğrencileri ve birimleri arasında hiyerarşik talep, şikayet, öneri ve duyuru takibini sağlayan kademeli kampus forum platformu.


<details>
<summary><b> İletişim Yapısı</b></summary>
 <br>

 <img width="688" height="682" alt="Ekran görüntüsü 2026-11-05 110521" src="https://github.com/user-attachments/assets/7457ce5f-5d0c-4991-b1ed-5eaec8552230" />

</details>
<br>

<details>
<summary><b> Üniversite Hiyerarşik Yapısı - Temsili </b></summary>
 <br>

<img width="1032" height="698" alt="image" src="https://github.com/user-attachments/assets/09f81f53-06ed-40d7-93a5-6e0e7a611abc" />

</details>
<br>

---

## Proje yapısı

```
UniFeedback-System/
├── projects/
│   ├── user-app/      Kullanıcı uygulaması (öğrenci + yetkililer)   http://localhost:4200
│   ├── admin-panel/   Yönetim paneli (atamalar, gruplar, kullanıcılar)  http://localhost:4300
│   └── shared/        İki uygulamanın ortak kodu (API istemcisi, oturum, tipler, stiller)
├── backend/           NestJS REST API (TypeScript)                  http://localhost:3000/api
└── database/          PostgreSQL şeması (schema.sql) ve örnek veri (seed.sql)
```

Veri akışı: `Angular → HTTP (JSON) → NestJS API → PostgreSQL`. Arayüzde sabit veri yoktur; her şey API'den gelir.

## Kurulum

Gerekenler: [Node.js](https://nodejs.org) 20.19+ (LTS) ve [PostgreSQL](https://www.postgresql.org/download/) 16+.

1. PostgreSQL'de boş bir veritabanı oluşturun: `CREATE DATABASE unifeedback;`
2. Backend:
   ```bash
   cd backend
   copy .env.example .env        # macOS/Linux: cp .env.example .env
   # .env içindeki DATABASE_URL satırına kendi PostgreSQL kullanıcı adı ve şifrenizi yazın
   npm install
   npm run db:kur                # tabloları ve örnek veriyi yükler (mevcut tabloları siler)
   npm run start:dev             # http://localhost:3000/api
   ```
3. Arayüzler (repo kök klasöründe, ayrı terminallerde):
   ```bash
   npm install
   npm run start:user            # http://localhost:4200
   npm run start:admin           # http://localhost:4300
   ```

Örnek hesaplar ve sistemin işleyişi proje dokümanında anlatılır.

## Outlook ile giriş

"Outlook ile devam et", Microsoft Entra ID (eski adıyla Azure AD) üzerinden çalışır. Etkinleştirmek için üniversitenin Bilgi İşlem birimi Entra ID'de bir uygulama kaydı oluşturur ve `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET` değerleri `backend/.env` dosyasına yazılır. Bu değerler boşken buton bilgilendirme mesajı gösterir; e-posta ve şifre ile giriş çalışmaya devam eder.
