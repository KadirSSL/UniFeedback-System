-- UniFeedback PostgreSQL şeması (sema.py tarafından üretildi)

CREATE TYPE kullanici_tipi AS ENUM ('ogrenci', 'akademisyen', 'idari_personel');
CREATE TYPE birim_turu AS ENUM ('fakulte', 'yuksekokul', 'meslek_yuksekokulu', 'enstitu', 'idari');
CREATE TYPE program_derecesi AS ENUM ('onlisans', 'lisans', 'yuksek_lisans', 'doktora');
CREATE TYPE grup_turu AS ENUM ('sinif', 'program', 'bolum', 'birim', 'universite', 'topluluk');
CREATE TYPE gonderi_turu AS ENUM ('soru', 'oneri', 'sikayet');
CREATE TYPE gonderi_durumu AS ENUM ('acik', 'inceleniyor', 'iletildi', 'yanitlandi', 'cozuldu', 'kapatildi');
CREATE TYPE donut_kapsami AS ENUM ('kisiye_ozel', 'grup', 'bolum', 'birim', 'universite');
CREATE TYPE surec_olayi AS ENUM ('paylasildi', 'destek_esigi', 'acildi', 'iletildi', 'yanitlandi', 'cozuldu', 'kapatildi');

-- Öğrenci, akademisyen ve idari personel
CREATE TABLE kullanicilar (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email varchar(160) NOT NULL UNIQUE,
  sifre_hash varchar(255),
  ad varchar(80) NOT NULL,
  soyad varchar(80) NOT NULL,
  tip kullanici_tipi NOT NULL,
  unvan varchar(60),
  ogrenci_no varchar(20) UNIQUE,
  program_id int,
  bolum_id int,
  aktif boolean NOT NULL DEFAULT true,
  olusturma timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  CHECK (email ILIKE '%bingol.edu.tr')
);

-- "Outlook ile devam et" (Microsoft) bağlantısı
CREATE TABLE harici_hesaplar (
  id bigserial NOT NULL,
  kullanici_id uuid NOT NULL,
  saglayici varchar(30) NOT NULL,
  saglayici_kimlik varchar(120) NOT NULL,
  email varchar(160) NOT NULL,
  son_giris timestamptz,
  PRIMARY KEY (id),
  UNIQUE (saglayici, saglayici_kimlik)
);

-- JWT yenileme (refresh) tokenları
CREATE TABLE yenileme_tokenlari (
  id bigserial NOT NULL,
  kullanici_id uuid NOT NULL,
  token_hash varchar(255) NOT NULL UNIQUE,
  bitis timestamptz NOT NULL,
  iptal boolean NOT NULL DEFAULT false,
  PRIMARY KEY (id)
);

-- Kademeli roller ve personel rolleri
CREATE TABLE roller (
  id smallserial NOT NULL,
  kod varchar(40) NOT NULL UNIQUE,
  ad varchar(80) NOT NULL,
  kademe smallint,
  PRIMARY KEY (id),
  CHECK (kademe BETWEEN 1 AND 6)
);

-- İşlem bazlı yetkiler (privilege)
CREATE TABLE yetkiler (
  id smallserial NOT NULL,
  kod varchar(60) NOT NULL UNIQUE,
  aciklama varchar(200) NOT NULL,
  PRIMARY KEY (id)
);

-- Hangi rol hangi yetkiye sahip
CREATE TABLE rol_yetkileri (
  rol_id smallint NOT NULL,
  yetki_id smallint NOT NULL,
  PRIMARY KEY (rol_id, yetki_id)
);

-- Kişiye rol verilmesi (kapsamıyla)
CREATE TABLE rol_atamalari (
  id bigserial NOT NULL,
  kullanici_id uuid NOT NULL,
  rol_id smallint NOT NULL,
  birim_id int,
  bolum_id int,
  grup_id int,
  atayan_id uuid,
  baslangic date NOT NULL,
  bitis date,
  PRIMARY KEY (id),
  CHECK (num_nonnulls(birim_id, bolum_id, grup_id) <= 1)
);

-- Fakülte, yüksekokul, enstitü, idari birim
CREATE TABLE birimler (
  id serial NOT NULL,
  ad varchar(150) NOT NULL UNIQUE,
  kisa_ad varchar(40) NOT NULL,
  tur birim_turu NOT NULL,
  PRIMARY KEY (id)
);

-- Birime bağlı bölümler
CREATE TABLE bolumler (
  id serial NOT NULL,
  birim_id int NOT NULL,
  ad varchar(150) NOT NULL,
  kisa_ad varchar(20) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE (birim_id, ad)
);

-- Bölüme bağlı eğitim programları
CREATE TABLE programlar (
  id serial NOT NULL,
  bolum_id int NOT NULL,
  ad varchar(150) NOT NULL,
  derece program_derecesi NOT NULL,
  ikinci_ogretim boolean NOT NULL DEFAULT false,
  PRIMARY KEY (id),
  UNIQUE (bolum_id, ad, ikinci_ogretim)
);

-- Sınıflar dahil tüm gruplar
CREATE TABLE gruplar (
  id serial NOT NULL,
  tur grup_turu NOT NULL,
  ad varchar(150) NOT NULL,
  birim_id int,
  bolum_id int,
  program_id int,
  sinif_duzeyi smallint,
  sube varchar(5),
  akademik_yil varchar(9),
  acik boolean NOT NULL DEFAULT true,
  olusturma timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  CHECK (tur <> 'sinif' OR (program_id IS NOT NULL AND sinif_duzeyi IS NOT NULL))
);

-- Kullanıcı–grup üyelikleri
CREATE TABLE grup_uyeleri (
  grup_id int NOT NULL,
  kullanici_id uuid NOT NULL DEFAULT gen_random_uuid(),
  katilma timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (grup_id, kullanici_id)
);

-- Soru / öneri / şikâyet
CREATE TABLE gonderiler (
  id bigserial NOT NULL,
  kod varchar(12) NOT NULL UNIQUE,
  yazar_id uuid NOT NULL,
  grup_id int NOT NULL,
  bolum_id int,
  birim_id int,
  tur gonderi_turu NOT NULL,
  baslik varchar(150) NOT NULL,
  icerik text NOT NULL,
  anonim boolean NOT NULL DEFAULT false,
  kademe smallint NOT NULL,
  durum gonderi_durumu NOT NULL,
  atanan_id uuid,
  olusturma timestamptz NOT NULL DEFAULT now(),
  guncelleme timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  CHECK (kademe BETWEEN 1 AND 6)
);

-- Gönderi görselleri / dosyaları
CREATE TABLE gonderi_ekleri (
  id bigserial NOT NULL,
  gonderi_id bigint NOT NULL,
  dosya_yolu varchar(300) NOT NULL,
  mime_turu varchar(60) NOT NULL,
  boyut int NOT NULL,
  PRIMARY KEY (id)
);

-- #konu etiketleri (#lab, #yemekhane…)
CREATE TABLE etiketler (
  id serial NOT NULL,
  ad varchar(40) NOT NULL UNIQUE,
  olusturma timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id),
  CHECK (ad ~ '^[a-z0-9çğıöşü-]{2,40}$')
);

-- Gönderi–etiket bağlantısı
CREATE TABLE gonderi_etiketleri (
  gonderi_id bigint NOT NULL,
  etiket_id int NOT NULL,
  PRIMARY KEY (gonderi_id, etiket_id)
);

-- Destek (oy) kayıtları
CREATE TABLE gonderi_destekleri (
  gonderi_id bigint NOT NULL,
  kullanici_id uuid NOT NULL DEFAULT gen_random_uuid(),
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gonderi_id, kullanici_id)
);

-- Takip edenler
CREATE TABLE gonderi_takipcileri (
  gonderi_id bigint NOT NULL,
  kullanici_id uuid NOT NULL DEFAULT gen_random_uuid(),
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gonderi_id, kullanici_id)
);

-- Gönderi yorumları
CREATE TABLE yorumlar (
  id bigserial NOT NULL,
  gonderi_id bigint NOT NULL,
  yazan_id uuid NOT NULL,
  anonim boolean NOT NULL DEFAULT false,
  metin text NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

-- Yetkili yanıtları (dönüt kapsamıyla)
CREATE TABLE yanitlar (
  id bigserial NOT NULL,
  gonderi_id bigint NOT NULL,
  yazan_id uuid NOT NULL,
  rol_id smallint NOT NULL,
  kapsam donut_kapsami NOT NULL,
  metin text NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

-- İletim zinciri ve süreç geçmişi
CREATE TABLE surec_adimlari (
  id bigserial NOT NULL,
  gonderi_id bigint NOT NULL,
  olay surec_olayi NOT NULL,
  yapan_id uuid,
  yapan_rol_id smallint,
  hedef_id uuid,
  kademe smallint NOT NULL,
  aciklama text,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

-- Gruplara yayınlanan duyurular
CREATE TABLE duyurular (
  id bigserial NOT NULL,
  yayinlayan_id uuid NOT NULL,
  rol_id smallint NOT NULL,
  grup_id int NOT NULL,
  baslik varchar(150) NOT NULL,
  icerik text NOT NULL,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

-- Kullanıcı bildirimleri
CREATE TABLE bildirimler (
  id bigserial NOT NULL,
  kullanici_id uuid NOT NULL,
  gonderi_id bigint,
  metin varchar(300) NOT NULL,
  okundu boolean NOT NULL DEFAULT false,
  tarih timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE kullanicilar ADD FOREIGN KEY (program_id) REFERENCES programlar (id) ON DELETE RESTRICT;
ALTER TABLE kullanicilar ADD FOREIGN KEY (bolum_id) REFERENCES bolumler (id) ON DELETE RESTRICT;
ALTER TABLE harici_hesaplar ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE CASCADE;
ALTER TABLE yenileme_tokenlari ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE CASCADE;
ALTER TABLE rol_yetkileri ADD FOREIGN KEY (rol_id) REFERENCES roller (id) ON DELETE CASCADE;
ALTER TABLE rol_yetkileri ADD FOREIGN KEY (yetki_id) REFERENCES yetkiler (id) ON DELETE CASCADE;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (rol_id) REFERENCES roller (id) ON DELETE RESTRICT;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (birim_id) REFERENCES birimler (id) ON DELETE RESTRICT;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (bolum_id) REFERENCES bolumler (id) ON DELETE RESTRICT;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (grup_id) REFERENCES gruplar (id) ON DELETE RESTRICT;
ALTER TABLE rol_atamalari ADD FOREIGN KEY (atayan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE bolumler ADD FOREIGN KEY (birim_id) REFERENCES birimler (id) ON DELETE RESTRICT;
ALTER TABLE programlar ADD FOREIGN KEY (bolum_id) REFERENCES bolumler (id) ON DELETE RESTRICT;
ALTER TABLE gruplar ADD FOREIGN KEY (birim_id) REFERENCES birimler (id) ON DELETE RESTRICT;
ALTER TABLE gruplar ADD FOREIGN KEY (bolum_id) REFERENCES bolumler (id) ON DELETE RESTRICT;
ALTER TABLE gruplar ADD FOREIGN KEY (program_id) REFERENCES programlar (id) ON DELETE RESTRICT;
ALTER TABLE grup_uyeleri ADD FOREIGN KEY (grup_id) REFERENCES gruplar (id) ON DELETE CASCADE;
ALTER TABLE grup_uyeleri ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE CASCADE;
ALTER TABLE gonderiler ADD FOREIGN KEY (yazar_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE gonderiler ADD FOREIGN KEY (grup_id) REFERENCES gruplar (id) ON DELETE RESTRICT;
ALTER TABLE gonderiler ADD FOREIGN KEY (bolum_id) REFERENCES bolumler (id) ON DELETE RESTRICT;
ALTER TABLE gonderiler ADD FOREIGN KEY (birim_id) REFERENCES birimler (id) ON DELETE RESTRICT;
ALTER TABLE gonderiler ADD FOREIGN KEY (atanan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE gonderi_ekleri ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE gonderi_etiketleri ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE gonderi_etiketleri ADD FOREIGN KEY (etiket_id) REFERENCES etiketler (id) ON DELETE RESTRICT;
ALTER TABLE gonderi_destekleri ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE gonderi_destekleri ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE CASCADE;
ALTER TABLE gonderi_takipcileri ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE gonderi_takipcileri ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE CASCADE;
ALTER TABLE yorumlar ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE yorumlar ADD FOREIGN KEY (yazan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE yanitlar ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE yanitlar ADD FOREIGN KEY (yazan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE yanitlar ADD FOREIGN KEY (rol_id) REFERENCES roller (id) ON DELETE CASCADE;
ALTER TABLE surec_adimlari ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE CASCADE;
ALTER TABLE surec_adimlari ADD FOREIGN KEY (yapan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE surec_adimlari ADD FOREIGN KEY (yapan_rol_id) REFERENCES roller (id) ON DELETE RESTRICT;
ALTER TABLE surec_adimlari ADD FOREIGN KEY (hedef_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE duyurular ADD FOREIGN KEY (yayinlayan_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE duyurular ADD FOREIGN KEY (rol_id) REFERENCES roller (id) ON DELETE RESTRICT;
ALTER TABLE duyurular ADD FOREIGN KEY (grup_id) REFERENCES gruplar (id) ON DELETE RESTRICT;
ALTER TABLE bildirimler ADD FOREIGN KEY (kullanici_id) REFERENCES kullanicilar (id) ON DELETE RESTRICT;
ALTER TABLE bildirimler ADD FOREIGN KEY (gonderi_id) REFERENCES gonderiler (id) ON DELETE RESTRICT;

CREATE INDEX ON gonderiler (grup_id, olusturma DESC);
CREATE INDEX ON gonderiler (bolum_id, kademe, durum);
CREATE INDEX ON gonderi_etiketleri (etiket_id);
CREATE INDEX ON gonderiler (durum, kademe);
CREATE INDEX ON gonderiler (atanan_id) WHERE atanan_id IS NOT NULL;
CREATE INDEX ON yorumlar (gonderi_id, tarih);
CREATE INDEX ON surec_adimlari (gonderi_id, tarih);
CREATE INDEX ON bildirimler (kullanici_id, okundu, tarih DESC);
CREATE INDEX ON rol_atamalari (kullanici_id) WHERE bitis IS NULL;
CREATE INDEX ON grup_uyeleri (kullanici_id);
CREATE INDEX ON duyurular (grup_id, tarih DESC);

-- Başlangıç verisi: roller ve yetkiler
INSERT INTO roller (kod, ad, kademe) VALUES ('ogrenci', 'Öğrenci', 1);
INSERT INTO roller (kod, ad, kademe) VALUES ('kalite_elcisi', 'Kalite Elçisi', 2);
INSERT INTO roller (kod, ad, kademe) VALUES ('danisman', 'Danışman', 3);
INSERT INTO roller (kod, ad, kademe) VALUES ('akademisyen', 'Akademisyen', 3);
INSERT INTO roller (kod, ad, kademe) VALUES ('bolum_temsilcisi', 'Bölüm Temsilcisi', 3);
INSERT INTO roller (kod, ad, kademe) VALUES ('bolum_baskani', 'Bölüm Başkanı', 4);
INSERT INTO roller (kod, ad, kademe) VALUES ('birim_temsilcisi', 'Birim Temsilcisi', 5);
INSERT INTO roller (kod, ad, kademe) VALUES ('rektorluk', 'Rektörlük', 6);
INSERT INTO roller (kod, ad, kademe) VALUES ('bolum_sekreteri', 'Bölüm Sekreteri', NULL);
INSERT INTO roller (kod, ad, kademe) VALUES ('birim_sekreteri', 'Birim Sekreteri', NULL);
INSERT INTO roller (kod, ad, kademe) VALUES ('ogrenci_isleri', 'Öğrenci İşleri Personeli', NULL);
INSERT INTO roller (kod, ad, kademe) VALUES ('veri_giris_personeli', 'Veri Giriş Personeli', NULL);
INSERT INTO roller (kod, ad, kademe) VALUES ('sistem_yoneticisi', 'Sistem Yöneticisi', NULL);
INSERT INTO yetkiler (kod, aciklama) VALUES ('kullanici_ekle', 'Kullanıcı ekleme ve düzenleme');
INSERT INTO yetkiler (kod, aciklama) VALUES ('kullanici_ice_aktar', 'Öğrenci listesini toplu içe aktarma');
INSERT INTO yetkiler (kod, aciklama) VALUES ('birim_yonet', 'Birim, bölüm ve program tanımlama');
INSERT INTO yetkiler (kod, aciklama) VALUES ('grup_yonet', 'Sınıf ve grup oluşturma, üye ekleme');
INSERT INTO yetkiler (kod, aciklama) VALUES ('rol_ata', 'Rol atama (bölüm başkanı, danışman, temsilci)');
INSERT INTO yetkiler (kod, aciklama) VALUES ('kalite_elcisi_ata', 'Kalite elçisi atama');
INSERT INTO yetkiler (kod, aciklama) VALUES ('gonderi_yanitla', 'Gönderiye yanıt verme');
INSERT INTO yetkiler (kod, aciklama) VALUES ('gonderi_ilet', 'Gönderiyi üst kademeye iletme');
INSERT INTO yetkiler (kod, aciklama) VALUES ('duyuru_yayinla', 'Duyuru yayınlama');
INSERT INTO yetkiler (kod, aciklama) VALUES ('rapor_gor', 'İstatistik ve raporları görme');

