"""UniFeedback örnek veri üreticisi: database/seed.sql dosyasını yazar.
Tüm isimler ve olaylar kurgusaldır. Demo şifresi: UniFeedback2026"""
import uuid, bcrypt, random

random.seed(7)
SIFRE = bcrypt.hashpw(b'UniFeedback2026', bcrypt.gensalt(rounds=10)).decode()
NS = uuid.UUID('6f1c2a7e-0000-4000-8000-000000000000')
uid = lambda key: str(uuid.uuid5(NS, key))
q = lambda s: "NULL" if s is None else "'" + str(s).replace("'", "''") + "'"
out = ['-- UniFeedback örnek veri (kurgusal). seed.py tarafından üretildi.', 'BEGIN;', '']
ekle = out.append

# ---------- Akademik yapı ----------
BIRIMLER = [
    (1, 'Mühendislik Fakültesi', 'MF', 'fakulte'),
    (2, 'Fen-Edebiyat Fakültesi', 'FEF', 'fakulte'),
    (3, 'Sağlık Hizmetleri Meslek Yüksekokulu', 'SHMYO', 'meslek_yuksekokulu'),
    (4, 'Öğrenci İşleri Daire Başkanlığı', 'ÖİDB', 'idari'),
    (5, 'Bilgi İşlem Daire Başkanlığı', 'BİDB', 'idari'),
]
BOLUMLER = [
    (1, 1, 'Bilgisayar Mühendisliği', 'BM'),
    (2, 1, 'Elektrik-Elektronik Mühendisliği', 'EEM'),
    (3, 1, 'İnşaat Mühendisliği', 'İNŞ'),
    (4, 2, 'Matematik', 'MAT'),
    (5, 2, 'Türk Dili ve Edebiyatı', 'TDE'),
    (6, 3, 'Tıbbi Hizmetler ve Teknikler', 'THT'),
]
PROGRAMLAR = [
    (1, 1, 'Bilgisayar Mühendisliği', 'lisans', False),
    (2, 1, 'Bilgisayar Mühendisliği', 'lisans', True),
    (3, 2, 'Elektrik-Elektronik Mühendisliği', 'lisans', False),
    (4, 3, 'İnşaat Mühendisliği', 'lisans', False),
    (5, 4, 'Matematik', 'lisans', False),
    (6, 5, 'Türk Dili ve Edebiyatı', 'lisans', False),
    (7, 6, 'İlk ve Acil Yardım', 'onlisans', False),
]
for b in BIRIMLER:
    ekle(f"INSERT INTO birimler (id, ad, kisa_ad, tur) VALUES ({b[0]}, {q(b[1])}, {q(b[2])}, '{b[3]}');")
for b in BOLUMLER:
    ekle(f"INSERT INTO bolumler (id, birim_id, ad, kisa_ad) VALUES ({b[0]}, {b[1]}, {q(b[2])}, {q(b[3])});")
for p in PROGRAMLAR:
    ekle(f"INSERT INTO programlar (id, bolum_id, ad, derece, ikinci_ogretim) VALUES ({p[0]}, {p[1]}, {q(p[2])}, '{p[3]}', {str(p[4]).lower()});")
bolum_birim = {b[0]: b[1] for b in BOLUMLER}
program_bolum = {p[0]: p[1] for p in PROGRAMLAR}

# ---------- Gruplar ----------
gruplar = []  # (id, tur, ad, birim, bolum, program, duzey, sube)
gid = 1
gruplar.append((gid, 'universite', 'Üniversite Geneli', None, None, None, None, None)); G_UNI = gid
birim_grup, bolum_grup, program_grup, sinif_grup = {}, {}, {}, {}
for b in BIRIMLER:
    gid += 1; gruplar.append((gid, 'birim', b[1], b[0], None, None, None, None)); birim_grup[b[0]] = gid
for b in BOLUMLER:
    gid += 1; gruplar.append((gid, 'bolum', b[2] + ' Bölümü', b[1], b[0], None, None, None)); bolum_grup[b[0]] = gid
for p in PROGRAMLAR:
    ad = p[2] + (' (İÖ)' if p[4] else '') + (' Önlisans' if p[3] == 'onlisans' else ' Lisans')
    gid += 1; gruplar.append((gid, 'program', ad, bolum_birim[p[1]], p[1], p[0], None, None)); program_grup[p[0]] = gid
SINIFLAR = [  # (anahtar, program, düzey, şube)
    ('BM1A', 1, 1, 'A'), ('BM2A', 1, 2, 'A'), ('BM3A', 1, 3, 'A'), ('BM4A', 1, 4, 'A'), ('BM3B', 2, 3, 'B'),
    ('EEM3A', 3, 3, 'A'), ('İNŞ2A', 4, 2, 'A'), ('MAT2A', 5, 2, 'A'), ('TDE1A', 6, 1, 'A'), ('THT1A', 7, 1, 'A'),
]
kisa = {b[0]: b[3] for b in BOLUMLER}
for k, p, d, s in SINIFLAR:
    bol = program_bolum[p]
    gid += 1
    gruplar.append((gid, 'sinif', f'{kisa[bol]} {d}-{s} Sınıfı', bolum_birim[bol], bol, p, d, s)); sinif_grup[k] = gid
TOPLULUK = {}
for ad in ['Yazılım Kulübü', 'Robotik Topluluğu', 'Fotoğrafçılık Topluluğu']:
    gid += 1; gruplar.append((gid, 'topluluk', ad, None, None, None, None, None)); TOPLULUK[ad] = gid
for g in gruplar:
    ekle(f"INSERT INTO gruplar (id, tur, ad, birim_id, bolum_id, program_id, sinif_duzeyi, sube, akademik_yil) VALUES "
         f"({g[0]}, '{g[1]}', {q(g[2])}, {g[3] or 'NULL'}, {g[4] or 'NULL'}, {g[5] or 'NULL'}, {g[6] or 'NULL'}, {q(g[7])}, {q('2026-2027' if g[1] == 'sinif' else None)});")

# ---------- Kullanıcılar ----------
kullanicilar = {}  # anahtar -> dict

def kisi(key, ad, soyad, tip, email, unvan=None, no=None, program=None, bolum=None, sinif=None, topluluk=()):
    if program and not bolum:
        bolum = program_bolum[program]
    kullanicilar[key] = dict(id=uid(key), ad=ad, soyad=soyad, tip=tip, email=email, unvan=unvan, no=no,
                             program=program, bolum=bolum, sinif=sinif, topluluk=topluluk)

OGR = [  # anahtar, ad, soyad, sınıf, no, topluluklar
    ('ayse', 'Ayşe', 'Yılmaz', 'BM3A', '210201001', ('Robotik Topluluğu',)),
    ('mehmet', 'Mehmet', 'Demir', 'BM3A', '210201002', ('Yazılım Kulübü',)),
    ('zeynep', 'Zeynep', 'Koç', 'BM3A', '210201003', ()),
    ('emre', 'Emre', 'Şahin', 'BM3A', '210201004', ('Yazılım Kulübü',)),
    ('elif', 'Elif', 'Aydın', 'BM3A', '210201005', ('Fotoğrafçılık Topluluğu',)),
    ('burak', 'Burak', 'Çelik', 'BM3A', '210201006', ()),
    ('merve', 'Merve', 'Öz', 'BM3A', '210201007', ()),
    ('ahmet', 'Ahmet', 'Tekin', 'BM3A', '210201008', ('Robotik Topluluğu',)),
    ('yusuf', 'Yusuf', 'Erdem', 'BM2A', '220201011', ()),
    ('ece', 'Ece', 'Kılıç', 'BM2A', '220201012', ('Yazılım Kulübü',)),
    ('kaan', 'Kaan', 'Yurt', 'BM2A', '220201013', ()),
    ('can', 'Can', 'Arslan', 'BM4A', '200201021', ('Yazılım Kulübü',)),
    ('deniz', 'Deniz', 'Polat', 'BM4A', '200201022', ()),
    ('berk', 'Berk', 'Tunç', 'BM1A', '230201031', ()),
    ('sude', 'Sude', 'Er', 'BM1A', '230201032', ()),
    ('tolga', 'Tolga', 'Akın', 'BM3B', '210202041', ()),
    ('irem', 'İrem', 'Yalçın', 'EEM3A', '210301001', ('Robotik Topluluğu',)),
    ('oguz', 'Oğuz', 'Kara', 'EEM3A', '210301002', ()),
    ('melis', 'Melis', 'Ay', 'EEM3A', '210301003', ()),
    ('furkan', 'Furkan', 'Duman', 'İNŞ2A', '220401001', ()),
    ('buse', 'Buse', 'Gül', 'MAT2A', '220501001', ()),
    ('arda', 'Arda', 'Çınar', 'MAT2A', '220501002', ()),
    ('hira', 'Hira', 'Yavuz', 'TDE1A', '230601001', ('Fotoğrafçılık Topluluğu',)),
    ('ozan', 'Ozan', 'Kurt', 'THT1A', '230701001', ()),
]
sinif_program = {k: p for k, p, _, _ in SINIFLAR}
tr_ascii = str.maketrans('çğıöşüÇĞİÖŞÜ', 'cgiosuCGIOSU')
for key, ad, soyad, sinif, no, top in OGR:
    email = f"{ad}.{soyad}".lower().translate(tr_ascii) + '@ogr.bingol.edu.tr'
    kisi(key, ad, soyad, 'ogrenci', email, no=no, program=sinif_program[sinif], sinif=sinif, topluluk=top)

AKA = [  # anahtar, unvan, ad, soyad, bölüm, e-posta kullanıcı adı
    ('hozturk', 'Prof. Dr.', 'Hasan', 'Öztürk', 1, 'hozturk'),
    ('mkaya', 'Dr. Öğr. Üyesi', 'Murat', 'Kaya', 1, 'mkaya'),
    ('fgunes', 'Doç. Dr.', 'Fatma', 'Güneş', 1, 'fgunes'),
    ('sdogan', 'Dr. Öğr. Üyesi', 'Serkan', 'Doğan', 1, 'sdogan'),
    ('nyildiz', 'Doç. Dr.', 'Nur', 'Yıldız', 2, 'nyildiz'),
    ('caksoy', 'Dr. Öğr. Üyesi', 'Cem', 'Aksoy', 2, 'caksoy'),
    ('lsari', 'Prof. Dr.', 'Levent', 'Sarı', 3, 'lsari'),
    ('avural', 'Prof. Dr.', 'Ali', 'Vural', 1, 'avural'),
    ('gates', 'Prof. Dr.', 'Gül', 'Ateş', 4, 'gates'),
    ('ocelebi', 'Doç. Dr.', 'Ömer', 'Çelebi', 5, 'ocelebi'),
    ('zuslu', 'Prof. Dr.', 'Zehra', 'Uslu', 4, 'zuslu'),
    ('tkoc', 'Öğr. Gör.', 'Tuncay', 'Koç', 6, 'tkoc'),
    ('kaslan', 'Prof. Dr.', 'Kemal', 'Aslan', None, 'rektorluk'),
]
for key, unvan, ad, soyad, bolum, kad in AKA:
    kisi(key, ad, soyad, 'akademisyen', f'{kad}@bingol.edu.tr', unvan=unvan, bolum=bolum)
kisi('hbulut', 'Hatice', 'Bulut', 'idari_personel', 'hbulut@bingol.edu.tr', bolum=1)
kisi('skara', 'Selin', 'Kara', 'idari_personel', 'skara@bingol.edu.tr')
kisi('admin', 'Sistem', 'Yöneticisi', 'idari_personel', 'admin@bingol.edu.tr')

for k in kullanicilar.values():
    ekle(f"INSERT INTO kullanicilar (id, email, sifre_hash, ad, soyad, tip, unvan, ogrenci_no, program_id, bolum_id, olusturma) VALUES "
         f"('{k['id']}', {q(k['email'])}, {q(SIFRE)}, {q(k['ad'])}, {q(k['soyad'])}, '{k['tip']}', {q(k['unvan'])}, {q(k['no'])}, "
         f"{k['program'] or 'NULL'}, {k['bolum'] or 'NULL'}, now() - interval '120 days');")

# Grup üyelikleri
uyelik = set()
for key, k in kullanicilar.items():
    uyelik.add((G_UNI, key))
    if k['bolum']:
        uyelik.add((bolum_grup[k['bolum']], key)); uyelik.add((birim_grup[bolum_birim[k['bolum']]], key))
    if k['program']:
        uyelik.add((program_grup[k['program']], key))
    if k['sinif']:
        uyelik.add((sinif_grup[k['sinif']], key))
    for t in k['topluluk']:
        uyelik.add((TOPLULUK[t], key))
uyelik.add((birim_grup[4], 'skara'))
for g, key in sorted(uyelik):
    ekle(f"INSERT INTO grup_uyeleri (grup_id, kullanici_id, katilma) VALUES ({g}, '{kullanicilar[key]['id']}', now() - interval '100 days');")

# ---------- Rol atamaları ----------
rid = lambda kod: f"(SELECT id FROM roller WHERE kod = '{kod}')"
ATAMA = [  # kişi, rol, birim, bölüm, grup
    ('ayse', 'kalite_elcisi', None, 1, None),
    ('irem', 'kalite_elcisi', None, 2, None),
    ('buse', 'kalite_elcisi', None, 4, None),
    ('hozturk', 'bolum_baskani', None, 1, None),
    ('nyildiz', 'bolum_baskani', None, 2, None),
    ('gates', 'bolum_baskani', None, 4, None),
    ('ocelebi', 'bolum_baskani', None, 5, None),
    ('tkoc', 'bolum_baskani', None, 6, None),
    ('avural', 'birim_temsilcisi', 1, None, None),
    ('zuslu', 'birim_temsilcisi', 2, None, None),
    ('kaslan', 'rektorluk', None, None, None),
    ('hbulut', 'bolum_sekreteri', None, 1, None),
    ('skara', 'veri_giris_personeli', 4, None, None),
    ('admin', 'sistem_yoneticisi', None, None, None),
]
for kisi_, rol, bir, bol, grp in ATAMA:
    ekle(f"INSERT INTO rol_atamalari (kullanici_id, rol_id, birim_id, bolum_id, grup_id, atayan_id, baslangic) VALUES "
         f"('{kullanicilar[kisi_]['id']}', {rid(rol)}, {bir or 'NULL'}, {bol or 'NULL'}, {grp or 'NULL'}, '{kullanicilar['admin']['id']}', current_date - 90);")
# Öğrenci rolü: her öğrenciye kendi sınıf grubunda
for key, k in kullanicilar.items():
    if k['tip'] == 'ogrenci':
        ekle(f"INSERT INTO rol_atamalari (kullanici_id, rol_id, grup_id, baslangic) VALUES ('{k['id']}', {rid('ogrenci')}, {sinif_grup[k['sinif']]}, current_date - 120);")
    elif k['tip'] == 'akademisyen' and k['bolum']:
        ekle(f"INSERT INTO rol_atamalari (kullanici_id, rol_id, bolum_id, baslangic) VALUES ('{k['id']}', {rid('akademisyen')}, {k['bolum']}, current_date - 120);")
# Yetkiler
RY = {
    'sistem_yoneticisi': ['kullanici_ekle', 'kullanici_ice_aktar', 'birim_yonet', 'grup_yonet', 'rol_ata', 'kalite_elcisi_ata', 'rapor_gor'],
    'veri_giris_personeli': ['kullanici_ekle', 'kullanici_ice_aktar', 'grup_yonet'],
    'kalite_elcisi': ['gonderi_yanitla', 'gonderi_ilet', 'duyuru_yayinla'],
    'bolum_baskani': ['gonderi_yanitla', 'gonderi_ilet', 'duyuru_yayinla', 'kalite_elcisi_ata', 'rapor_gor'],
    'birim_temsilcisi': ['gonderi_yanitla', 'gonderi_ilet', 'duyuru_yayinla', 'rapor_gor'],
    'rektorluk': ['gonderi_yanitla', 'duyuru_yayinla', 'rapor_gor'],
    'bolum_sekreteri': ['duyuru_yayinla'],
}
for rol, ys in RY.items():
    for y in ys:
        ekle(f"INSERT INTO rol_yetkileri (rol_id, yetki_id) SELECT r.id, y.id FROM roller r, yetkiler y WHERE r.kod = '{rol}' AND y.kod = '{y}';")

# ---------- Etiketler ----------
ETIKETLER = ['lab', 'b-blok', 'bilgi-işlem', 'ders-programı', 'derslik', 'yemekhane', 'kantin', 'ders', 'kütüphane', 'staj',
             'ulaşım', 'ring', 'wifi', 'sınav', 'kaynak', 'topluluk', 'güvenlik', 'otopark']
for i, e in enumerate(ETIKETLER, 1):
    ekle(f"INSERT INTO etiketler (id, ad, olusturma) VALUES ({i}, {q(e)}, now() - interval '60 days');")
eid = {e: i for i, e in enumerate(ETIKETLER, 1)}

# ---------- Gönderiler ----------
# (kod, yazar, grup, tür, başlık, içerik, anonim, etiketler, kademe, durum, saat_önce, destek, olaylar, yanıt)
# olaylar: [(olay, yapan, rol, hedef, kademe, açıklama, saat_önce)]
G = []
def gonderi(**k):
    G.append(k)

def yazar_bolum(key):
    return kullanicilar[key]['bolum']

gonderi(kod='UF-1001', yazar='emre', grup=sinif_grup['BM3A'], tur='sikayet', anonim=True,
        baslik='B Blok 2. kat laboratuvarında bilgisayarların yarısı açılmıyor',
        icerik='Algoritma Analizi uygulamasında 30 öğrenciye 14 çalışan bilgisayar düşüyor. Sorun geçen dönemden beri devam ediyor ve dersin önemli bir kısmı kurulumla geçiyor.',
        etiket=['lab', 'b-blok', 'bilgi-işlem'], kademe=4, durum='iletildi', once=52, destek=14,
        olaylar=[('acildi', 'ayse', 'kalite_elcisi', None, 2, None, 50),
                 ('iletildi', 'ayse', 'kalite_elcisi', 'hozturk', 4, 'Sınıfta teyit edildi: 30 öğrenciye 14 çalışan cihaz var. Bilgi İşlem ile birlikte çözüm bekliyoruz.', 47)])
gonderi(kod='UF-1002', yazar='zeynep', grup=sinif_grup['BM3A'], tur='sikayet', anonim=False,
        baslik='Veritabanı Yönetimi ile Bilgisayar Ağları dersleri çakışıyor',
        icerik='İki ders de Perşembe 13:00’te. Dersi alttan alan öğrenciler iki derse birden giremiyor.',
        etiket=['ders-programı'], kademe=2, durum='acik', once=5, destek=9, olaylar=[])
gonderi(kod='UF-1003', yazar='burak', grup=sinif_grup['BM3A'], tur='sikayet', anonim=True,
        baslik='D-104 dersliğindeki projeksiyon cihazı görüntü vermiyor',
        icerik='İki haftadır projeksiyon çalışmıyor, dersler tahtada anlatılıyor.',
        etiket=['derslik'], kademe=2, durum='inceleniyor', once=3, destek=7,
        olaylar=[('acildi', 'ayse', 'kalite_elcisi', None, 2, None, 2)])
gonderi(kod='UF-1004', yazar='elif', grup=birim_grup[1], tur='oneri', anonim=False,
        baslik='Fakülte kantininde vejetaryen menü seçeneği olsun',
        icerik='Kantinde vejetaryen seçenek neredeyse yok. Haftanın birkaç günü de olsa bir seçenek eklenebilir.',
        etiket=['kantin', 'yemekhane'], kademe=2, durum='acik', once=8, destek=6, olaylar=[])
gonderi(kod='UF-1005', yazar='mehmet', grup=sinif_grup['BM3A'], tur='soru', anonim=False,
        baslik='Mobil Programlama proje teslim tarihi ertelendi mi?',
        icerik='Derste teslim tarihinin ertelenebileceği konuşulmuştu. Kesinleşti mi?',
        etiket=['ders'], kademe=2, durum='yanitlandi', once=30, destek=5,
        olaylar=[('acildi', 'ayse', 'kalite_elcisi', None, 2, None, 26)],
        yanit=('ayse', 'kalite_elcisi', 'grup', 'Dersin hocasıyla görüşüldü: teslim tarihi 20 Ocak’a ertelendi. Bölüm duyurusu da yayımlanacak.', 24))
gonderi(kod='UF-1006', yazar='ayse', grup=bolum_grup[1], tur='oneri', anonim=False,
        baslik='Final haftasında kütüphane 24 saat açık olsun',
        icerik='Final haftalarında kütüphanenin gece de açık olması çalışma alanı ihtiyacını büyük ölçüde karşılar.',
        etiket=['kütüphane', 'sınav'], kademe=6, durum='iletildi', once=170, destek=21,
        olaylar=[('acildi', 'hozturk', 'bolum_baskani', None, 4, None, 160),
                 ('iletildi', 'hozturk', 'bolum_baskani', 'avural', 5, 'Bölüm genelinde talep var, fakülte düzeyinde değerlendirilmeli.', 150),
                 ('iletildi', 'avural', 'birim_temsilcisi', 'kaslan', 6, 'Kütüphane Daire Başkanlığı ile birlikte ele alınması önerilir.', 30)])
gonderi(kod='UF-1007', yazar='can', grup=sinif_grup['BM4A'], tur='soru', anonim=False,
        baslik='Staj defteri nasıl teslim edilecek?',
        icerik='Staj defterini elden mi teslim ediyoruz, yoksa sisteme mi yüklüyoruz?',
        etiket=['staj'], kademe=4, durum='yanitlandi', once=96, destek=4,
        olaylar=[('iletildi', 'ayse', 'kalite_elcisi', 'hozturk', 4, 'Staj komisyonunun yanıtlaması uygun olur.', 90)],
        yanit=('hozturk', 'bolum_baskani', 'bolum', 'Staj defterleri imzalı olarak bölüm sekreterliğine elden teslim edilir; PDF kopyası staj komisyonuna e-postayla gönderilir.', 80))
gonderi(kod='UF-1008', yazar='yusuf', grup=G_UNI, tur='sikayet', anonim=False,
        baslik='Merkezi yemekhanede öğle saatlerinde kuyruk çok uzun',
        icerik='12:00–13:00 arasında kuyruk 40 dakikayı buluyor; ders arasında yemek yemek mümkün olmuyor.',
        etiket=['yemekhane'], kademe=5, durum='iletildi', once=72, destek=18,
        olaylar=[('iletildi', 'ayse', 'kalite_elcisi', 'hozturk', 4, 'Birçok sınıftan aynı şikâyet geliyor.', 68),
                 ('iletildi', 'hozturk', 'bolum_baskani', 'avural', 5, None, 40)])
gonderi(kod='UF-1009', yazar='kaan', grup=G_UNI, tur='sikayet', anonim=False,
        baslik='Kampüs ring seferleri 18:00’den sonra yetersiz',
        icerik='Akşam derslerinden sonra ring otobüsü 45 dakikada bir geliyor, durakta uzun süre bekleniyor.',
        etiket=['ulaşım', 'ring'], kademe=6, durum='iletildi', once=200, destek=25,
        olaylar=[('iletildi', 'ayse', 'kalite_elcisi', 'hozturk', 4, None, 190),
                 ('iletildi', 'hozturk', 'bolum_baskani', 'avural', 5, None, 150),
                 ('iletildi', 'avural', 'birim_temsilcisi', 'kaslan', 6, 'Tüm fakülteleri ilgilendiren bir ulaşım sorunu.', 100)])
gonderi(kod='UF-1010', yazar='deniz', grup=birim_grup[1], tur='sikayet', anonim=False,
        baslik='Mühendislik binasında kablosuz ağ sık sık kopuyor',
        icerik='Özellikle 3. katta bağlantı birkaç dakikada bir kesiliyor; çevrim içi sınavlarda sorun yaşanıyor.',
        etiket=['wifi', 'bilgi-işlem'], kademe=2, durum='acik', once=20, destek=11, olaylar=[])
gonderi(kod='UF-1011', yazar='oguz', grup=sinif_grup['EEM3A'], tur='sikayet', anonim=False,
        baslik='Elektronik laboratuvarında osiloskop sayısı yetersiz',
        icerik='Deneylerde 4 kişiye bir osiloskop düşüyor, ölçümler sırayla yapılıyor.',
        etiket=['lab'], kademe=2, durum='acik', once=12, destek=5, olaylar=[])
gonderi(kod='UF-1012', yazar='melis', grup=sinif_grup['EEM3A'], tur='oneri', anonim=False,
        baslik='Sinyaller ve Sistemler için ek uygulama saati',
        icerik='Dersin uygulama kısmı haftada bir saat; vize öncesi ek bir saat çok faydalı olur.',
        etiket=['ders'], kademe=4, durum='iletildi', once=60, destek=8,
        olaylar=[('iletildi', 'irem', 'kalite_elcisi', 'nyildiz', 4, 'Sınıfın çoğunluğu destekliyor.', 50)])
gonderi(kod='UF-1013', yazar='furkan', grup=sinif_grup['İNŞ2A'], tur='soru', anonim=False,
        baslik='Statik dersi için önerilen ek kaynak var mı?',
        icerik='Ders kitabı dışında çalışabileceğimiz çözümlü soru kaynakları önerilebilir mi?',
        etiket=['kaynak', 'ders'], kademe=5, durum='acik', once=15, destek=3, olaylar=[])
gonderi(kod='UF-1014', yazar='arda', grup=sinif_grup['MAT2A'], tur='soru', anonim=False,
        baslik='Lineer Cebir vize tarihi kesinleşti mi?',
        icerik='Takvimde iki farklı tarih görünüyor, hangisi geçerli?',
        etiket=['sınav'], kademe=2, durum='yanitlandi', once=40, destek=2,
        olaylar=[('acildi', 'buse', 'kalite_elcisi', None, 2, None, 38)],
        yanit=('buse', 'kalite_elcisi', 'kisiye_ozel', 'Bölüm sekreterliğiyle görüştüm; geçerli tarih 14 Kasım. Takvim düzeltilecek.', 36))
gonderi(kod='UF-1015', yazar='hira', grup=sinif_grup['TDE1A'], tur='oneri', anonim=False,
        baslik='Kütüphanedeki Türk Dili kaynakları güncellensin',
        icerik='Rafta bulunan sözlük ve dil bilgisi kaynaklarının çoğu eski baskı.',
        etiket=['kütüphane', 'kaynak'], kademe=4, durum='acik', once=26, destek=4, olaylar=[])
gonderi(kod='UF-1016', yazar='berk', grup=sinif_grup['BM1A'], tur='oneri', anonim=False,
        baslik='Programlamaya Giriş dersinin uygulama saatleri artırılsın',
        icerik='Teorik kısım yoğun, laboratuvarda pratik yapmak için daha fazla zamana ihtiyaç var.',
        etiket=['ders', 'lab'], kademe=2, durum='acik', once=10, destek=4, olaylar=[])
gonderi(kod='UF-1017', yazar='can', grup=TOPLULUK['Yazılım Kulübü'], tur='oneri', anonim=False,
        baslik='Yazılım Kulübü haftalık toplantıları için salon tahsisi',
        icerik='Kulübün çarşamba akşamları için düzenli bir salona ihtiyacı var.',
        etiket=['topluluk'], kademe=4, durum='cozuldu', once=300, destek=12,
        olaylar=[('iletildi', 'ayse', 'kalite_elcisi', 'hozturk', 4, None, 290)],
        yanit=('hozturk', 'bolum_baskani', 'grup', 'Z-12 salonu çarşamba 17:00–19:00 arasında kulübe ayrıldı.', 250))
gonderi(kod='UF-1018', yazar='sude', grup=G_UNI, tur='sikayet', anonim=True,
        baslik='Otopark girişindeki aydınlatma yetersiz',
        icerik='Akşam saatlerinde otopark girişi çok karanlık, yürüyerek geçmek güvenli değil.',
        etiket=['güvenlik', 'otopark'], kademe=2, durum='acik', once=6, destek=10, olaylar=[])
gonderi(kod='UF-1019', yazar='tolga', grup=sinif_grup['BM3B'], tur='sikayet', anonim=False,
        baslik='İkinci öğretim öğrencileri için kütüphane 17:00’de kapanıyor',
        icerik='İkinci öğretim derslerimiz 17:00’de başladığı için kütüphaneyi hiç kullanamıyoruz.',
        etiket=['kütüphane'], kademe=2, durum='acik', once=4, destek=7, olaylar=[])

YORUMLAR = {
    'UF-1001': [('mehmet', False, 'Dün üç kişi bir bilgisayarda çalıştık.', 45), ('zeynep', False, 'Arka sıradaki bilgisayarlar hiç açılmıyor.', 40)],
    'UF-1002': [('emre', False, 'Aynı durumdayım, iki dersi de almam gerekiyor.', 4)],
    'UF-1008': [('ece', False, 'Ek bir dağıtım hattı açılsa sorun büyük ölçüde çözülür.', 60)],
    'UF-1009': [('can', False, 'Akşam 19:00 sonrası neredeyse hiç sefer yok.', 180), ('deniz', True, 'Kış aylarında beklemek çok zor oluyor.', 170)],
    'UF-1018': [('berk', False, 'Katılıyorum, özellikle yaya geçidi tarafı karanlık.', 5)],
}

uyeler_bolum = {}
for key, k in kullanicilar.items():
    if k['tip'] == 'ogrenci':
        uyeler_bolum.setdefault(k['bolum'], []).append(key)
tum_ogr = [k for k, v in kullanicilar.items() if v['tip'] == 'ogrenci']

for i, g in enumerate(G, 1):
    y = kullanicilar[g['yazar']]
    bol = y['bolum']; bir = bolum_birim[bol]
    ekle(f"INSERT INTO gonderiler (id, kod, yazar_id, grup_id, bolum_id, birim_id, tur, baslik, icerik, anonim, kademe, durum, atanan_id, olusturma, guncelleme) VALUES "
         f"({i}, '{g['kod']}', '{y['id']}', {g['grup']}, {bol}, {bir}, '{g['tur']}', {q(g['baslik'])}, {q(g['icerik'])}, {str(g['anonim']).lower()}, {g['kademe']}, '{g['durum']}', NULL, "
         f"now() - interval '{g['once']} hours', now() - interval '{min([g['once']] + [o[6] for o in g['olaylar']] + ([g['yanit'][4]] if g.get('yanit') else []))} hours');")
    for e in g['etiket']:
        ekle(f"INSERT INTO gonderi_etiketleri (gonderi_id, etiket_id) VALUES ({i}, {eid[e]});")
    havuz = [x for x in (uyeler_bolum.get(bol, []) if g['grup'] not in (G_UNI,) else tum_ogr) if x != g['yazar']]
    if len(havuz) < g['destek']:
        havuz = [x for x in tum_ogr if x != g['yazar']]
    destekci = random.sample(havuz, min(g['destek'], len(havuz)))
    for d in destekci:
        ekle(f"INSERT INTO gonderi_destekleri (gonderi_id, kullanici_id, tarih) VALUES ({i}, '{kullanicilar[d]['id']}', now() - interval '{random.randint(1, g['once'])} hours');")
    for t in set([g['yazar']] + destekci[:3]):
        ekle(f"INSERT INTO gonderi_takipcileri (gonderi_id, kullanici_id, tarih) VALUES ({i}, '{kullanicilar[t]['id']}', now() - interval '{g['once']} hours');")
    ekle(f"INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, kademe, tarih) VALUES ({i}, 'paylasildi', '{y['id']}', 1, now() - interval '{g['once']} hours');")
    if g['destek'] >= 10:
        ekle(f"INSERT INTO surec_adimlari (gonderi_id, olay, kademe, aciklama, tarih) VALUES ({i}, 'destek_esigi', 1, '10 destek eşiği aşıldı', now() - interval '{max(1, g['once'] - 2)} hours');")
    for olay, yapan, rol, hedef, kad, acik, once in g['olaylar']:
        ekle(f"INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, yapan_rol_id, hedef_id, kademe, aciklama, tarih) VALUES "
             f"({i}, '{olay}', '{kullanicilar[yapan]['id']}', {rid(rol)}, {q(kullanicilar[hedef]['id']) if hedef else 'NULL'}, {kad}, {q(acik)}, now() - interval '{once} hours');")
        if olay == 'iletildi' and hedef:
            ekle(f"INSERT INTO bildirimler (kullanici_id, gonderi_id, metin, okundu, tarih) VALUES ('{kullanicilar[hedef]['id']}', {i}, {q('Size yeni bir ileti yönlendirildi: ' + g['baslik'])}, {str(once > 48).lower()}, now() - interval '{once} hours');")
            ekle(f"INSERT INTO bildirimler (kullanici_id, gonderi_id, metin, okundu, tarih) VALUES ('{y['id']}', {i}, {q('Gönderiniz bir üst kademeye iletildi: ' + g['baslik'])}, {str(once > 48).lower()}, now() - interval '{once} hours');")
    if g.get('yanit'):
        yy, rol, kapsam, metin, once = g['yanit']
        ekle(f"INSERT INTO yanitlar (gonderi_id, yazan_id, rol_id, kapsam, metin, tarih) VALUES ({i}, '{kullanicilar[yy]['id']}', {rid(rol)}, '{kapsam}', {q(metin)}, now() - interval '{once} hours');")
        ekle(f"INSERT INTO surec_adimlari (gonderi_id, olay, yapan_id, yapan_rol_id, kademe, tarih) VALUES ({i}, '{'cozuldu' if g['durum'] == 'cozuldu' else 'yanitlandi'}', '{kullanicilar[yy]['id']}', {rid(rol)}, {g['kademe']}, now() - interval '{once} hours');")
        ekle(f"INSERT INTO bildirimler (kullanici_id, gonderi_id, metin, okundu, tarih) VALUES ('{y['id']}', {i}, {q('Gönderiniz yanıtlandı: ' + g['baslik'])}, {str(once > 48).lower()}, now() - interval '{once} hours');")
    for (yk, anon, metin, once) in YORUMLAR.get(g['kod'], []):
        ekle(f"INSERT INTO yorumlar (gonderi_id, yazan_id, anonim, metin, tarih) VALUES ({i}, '{kullanicilar[yk]['id']}', {str(anon).lower()}, {q(metin)}, now() - interval '{once} hours');")
    if g['kademe'] == 2 and g['durum'] in ('acik',) and g['once'] < 30:
        ke = {1: 'ayse', 2: 'irem', 4: 'buse'}.get(bol)
        if ke and ke != g['yazar']:
            ekle(f"INSERT INTO bildirimler (kullanici_id, gonderi_id, metin, okundu, tarih) VALUES ('{kullanicilar[ke]['id']}', {i}, {q('Bölümünüzden yeni bir gönderi var: ' + g['baslik'])}, false, now() - interval '{g['once']} hours');")

# ---------- Duyurular ----------
DUY = [
    ('hozturk', 'bolum_baskani', bolum_grup[1], 'Güz dönemi vize sınav programı yayımlandı', 'Vize sınav programı bölüm web sayfasında yayımlandı. Çakışma durumunda kalite elçiniz aracılığıyla bildirim yapabilirsiniz.', 3),
    ('kaslan', 'rektorluk', G_UNI, 'Yemekhane menü anketi başladı', 'Bahar dönemi yemekhane menüsünün belirlenmesi için anket 10 Ocak’a kadar açıktır.', 26),
    ('avural', 'birim_temsilcisi', birim_grup[1], 'Mühendislik Fakültesi kariyer günleri 8 Ocak’ta', 'Sektör temsilcilerinin katılacağı kariyer günleri konferans salonunda yapılacaktır.', 50),
    ('nyildiz', 'bolum_baskani', bolum_grup[2], 'Laboratuvar çalışma saatleri güncellendi', 'Elektronik laboratuvarı hafta içi 09:00–19:00 arasında açıktır.', 30),
]
for y, rol, grp, bas, ic, once in DUY:
    ekle(f"INSERT INTO duyurular (yayinlayan_id, rol_id, grup_id, baslik, icerik, tarih) VALUES ('{kullanicilar[y]['id']}', {rid(rol)}, {grp}, {q(bas)}, {q(ic)}, now() - interval '{once} hours');")

ekle('')
ekle("SELECT setval(pg_get_serial_sequence('birimler','id'), (SELECT max(id) FROM birimler));")
ekle("SELECT setval(pg_get_serial_sequence('bolumler','id'), (SELECT max(id) FROM bolumler));")
ekle("SELECT setval(pg_get_serial_sequence('programlar','id'), (SELECT max(id) FROM programlar));")
ekle("SELECT setval(pg_get_serial_sequence('gruplar','id'), (SELECT max(id) FROM gruplar));")
ekle("SELECT setval(pg_get_serial_sequence('etiketler','id'), (SELECT max(id) FROM etiketler));")
ekle("SELECT setval(pg_get_serial_sequence('gonderiler','id'), (SELECT max(id) FROM gonderiler));")
ekle('COMMIT;')
print('\n'.join(out))
