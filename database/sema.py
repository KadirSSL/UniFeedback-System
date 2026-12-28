"""UniFeedback veritabanı şeması: tek kaynaktan hem SQL (PostgreSQL) hem ER diyagramı (Graphviz) üretir."""
import sys

# (kolon, tip, ozellik)  ozellik: PK, FK:tablo, UQ, NN (not null), '' (null olabilir)
ENUMLAR = {
    'kullanici_tipi': ['ogrenci', 'akademisyen', 'idari_personel'],
    'birim_turu': ['fakulte', 'yuksekokul', 'meslek_yuksekokulu', 'enstitu', 'idari'],
    'program_derecesi': ['onlisans', 'lisans', 'yuksek_lisans', 'doktora'],
    'grup_turu': ['sinif', 'program', 'bolum', 'birim', 'universite', 'topluluk'],
    'gonderi_turu': ['soru', 'oneri', 'sikayet'],
    'gonderi_durumu': ['acik', 'inceleniyor', 'iletildi', 'yanitlandi', 'cozuldu', 'kapatildi'],
    'donut_kapsami': ['kisiye_ozel', 'grup', 'bolum', 'birim', 'universite'],
    'surec_olayi': ['paylasildi', 'destek_esigi', 'acildi', 'iletildi', 'yanitlandi', 'cozuldu', 'kapatildi'],
}

GRUPLAR = {
    'kimlik': ('Kimlik doğrulama ve yetki', '#1E4E8C', '#E8EEF7'),
    'org': ('Akademik yapı', '#A07800', '#FBF3D0'),
    'grup': ('Gruplar (sınıf, program, topluluk…)', '#17663A', '#E3F4E9'),
    'gonderi': ('Geri bildirim süreci', '#B4232A', '#FDE8E8'),
    'iletisim': ('Duyuru ve bildirim', '#5B4BB7', '#EEEBFA'),
}

T = {}  # tablo -> (grup, aciklama, kolonlar, ek_sql)


def tablo(ad, grup, aciklama, kolonlar, ek=None):
    T[ad] = (grup, aciklama, kolonlar, ek or [])


# ---------------- KİMLİK VE YETKİ ----------------
tablo('kullanicilar', 'kimlik', 'Öğrenci, akademisyen ve idari personel', [
    ('id', 'uuid', 'PK'),
    ('email', 'varchar(160)', 'UQ NN'),
    ('sifre_hash', 'varchar(255)', ''),
    ('ad', 'varchar(80)', 'NN'),
    ('soyad', 'varchar(80)', 'NN'),
    ('tip', 'kullanici_tipi', 'NN'),
    ('unvan', 'varchar(60)', ''),
    ('ogrenci_no', 'varchar(20)', 'UQ'),
    ('program_id', 'int', 'FK:programlar'),
    ('bolum_id', 'int', 'FK:bolumler'),
    ('aktif', 'boolean', 'NN'),
    ('olusturma', 'timestamptz', 'NN'),
], ["CHECK (email ILIKE '%bingol.edu.tr')"])

tablo('harici_hesaplar', 'kimlik', '"Outlook ile devam et" (Microsoft) bağlantısı', [
    ('id', 'bigserial', 'PK'),
    ('kullanici_id', 'uuid', 'FK:kullanicilar NN'),
    ('saglayici', 'varchar(30)', 'NN'),
    ('saglayici_kimlik', 'varchar(120)', 'NN'),
    ('email', 'varchar(160)', 'NN'),
    ('son_giris', 'timestamptz', ''),
], ['UNIQUE (saglayici, saglayici_kimlik)'])

tablo('yenileme_tokenlari', 'kimlik', 'JWT yenileme (refresh) tokenları', [
    ('id', 'bigserial', 'PK'),
    ('kullanici_id', 'uuid', 'FK:kullanicilar NN'),
    ('token_hash', 'varchar(255)', 'UQ NN'),
    ('bitis', 'timestamptz', 'NN'),
    ('iptal', 'boolean', 'NN'),
])

tablo('roller', 'kimlik', 'Kademeli roller ve personel rolleri', [
    ('id', 'smallserial', 'PK'),
    ('kod', 'varchar(40)', 'UQ NN'),
    ('ad', 'varchar(80)', 'NN'),
    ('kademe', 'smallint', ''),
], ['CHECK (kademe BETWEEN 1 AND 6)'])

tablo('yetkiler', 'kimlik', 'İşlem bazlı yetkiler (privilege)', [
    ('id', 'smallserial', 'PK'),
    ('kod', 'varchar(60)', 'UQ NN'),
    ('aciklama', 'varchar(200)', 'NN'),
])

tablo('rol_yetkileri', 'kimlik', 'Hangi rol hangi yetkiye sahip', [
    ('rol_id', 'smallint', 'PK FK:roller'),
    ('yetki_id', 'smallint', 'PK FK:yetkiler'),
])

tablo('rol_atamalari', 'kimlik', 'Kişiye rol verilmesi (kapsamıyla)', [
    ('id', 'bigserial', 'PK'),
    ('kullanici_id', 'uuid', 'FK:kullanicilar NN'),
    ('rol_id', 'smallint', 'FK:roller NN'),
    ('birim_id', 'int', 'FK:birimler'),
    ('bolum_id', 'int', 'FK:bolumler'),
    ('grup_id', 'int', 'FK:gruplar'),
    ('atayan_id', 'uuid', 'FK:kullanicilar'),
    ('baslangic', 'date', 'NN'),
    ('bitis', 'date', ''),
], ['CHECK (num_nonnulls(birim_id, bolum_id, grup_id) <= 1)'])

# ---------------- AKADEMİK YAPI ----------------
tablo('birimler', 'org', 'Fakülte, yüksekokul, enstitü, idari birim', [
    ('id', 'serial', 'PK'),
    ('ad', 'varchar(150)', 'UQ NN'),
    ('kisa_ad', 'varchar(40)', 'NN'),
    ('tur', 'birim_turu', 'NN'),
])

tablo('bolumler', 'org', 'Birime bağlı bölümler', [
    ('id', 'serial', 'PK'),
    ('birim_id', 'int', 'FK:birimler NN'),
    ('ad', 'varchar(150)', 'NN'),
    ('kisa_ad', 'varchar(20)', 'NN'),
], ['UNIQUE (birim_id, ad)'])

tablo('programlar', 'org', 'Bölüme bağlı eğitim programları', [
    ('id', 'serial', 'PK'),
    ('bolum_id', 'int', 'FK:bolumler NN'),
    ('ad', 'varchar(150)', 'NN'),
    ('derece', 'program_derecesi', 'NN'),
    ('ikinci_ogretim', 'boolean', 'NN'),
], ['UNIQUE (bolum_id, ad, ikinci_ogretim)'])

# ---------------- GRUPLAR ----------------
tablo('gruplar', 'grup', 'Sınıflar dahil tüm gruplar', [
    ('id', 'serial', 'PK'),
    ('tur', 'grup_turu', 'NN'),
    ('ad', 'varchar(150)', 'NN'),
    ('birim_id', 'int', 'FK:birimler'),
    ('bolum_id', 'int', 'FK:bolumler'),
    ('program_id', 'int', 'FK:programlar'),
    ('sinif_duzeyi', 'smallint', ''),
    ('sube', 'varchar(5)', ''),
    ('akademik_yil', 'varchar(9)', ''),
    ('acik', 'boolean', 'NN'),
    ('olusturma', 'timestamptz', 'NN'),
], ["CHECK (tur <> 'sinif' OR (program_id IS NOT NULL AND sinif_duzeyi IS NOT NULL))"])

tablo('grup_uyeleri', 'grup', 'Kullanıcı–grup üyelikleri', [
    ('grup_id', 'int', 'PK FK:gruplar'),
    ('kullanici_id', 'uuid', 'PK FK:kullanicilar'),
    ('katilma', 'timestamptz', 'NN'),
])

# ---------------- GERİ BİLDİRİM ----------------
tablo('gonderiler', 'gonderi', 'Soru / öneri / şikâyet', [
    ('id', 'bigserial', 'PK'),
    ('kod', 'varchar(12)', 'UQ NN'),
    ('yazar_id', 'uuid', 'FK:kullanicilar NN'),
    ('grup_id', 'int', 'FK:gruplar NN'),
    ('bolum_id', 'int', 'FK:bolumler'),
    ('birim_id', 'int', 'FK:birimler'),
    ('tur', 'gonderi_turu', 'NN'),
    ('baslik', 'varchar(150)', 'NN'),
    ('icerik', 'text', 'NN'),
    ('anonim', 'boolean', 'NN'),
    ('kademe', 'smallint', 'NN'),
    ('durum', 'gonderi_durumu', 'NN'),
    ('atanan_id', 'uuid', 'FK:kullanicilar'),
    ('olusturma', 'timestamptz', 'NN'),
    ('guncelleme', 'timestamptz', 'NN'),
], ['CHECK (kademe BETWEEN 1 AND 6)'])

tablo('gonderi_ekleri', 'gonderi', 'Gönderi görselleri / dosyaları', [
    ('id', 'bigserial', 'PK'),
    ('gonderi_id', 'bigint', 'FK:gonderiler NN'),
    ('dosya_yolu', 'varchar(300)', 'NN'),
    ('mime_turu', 'varchar(60)', 'NN'),
    ('boyut', 'int', 'NN'),
])

tablo('etiketler', 'gonderi', '#konu etiketleri (#lab, #yemekhane…)', [
    ('id', 'serial', 'PK'),
    ('ad', 'varchar(40)', 'UQ NN'),
    ('olusturma', 'timestamptz', 'NN'),
], ["CHECK (ad ~ '^[a-z0-9çğıöşü-]{2,40}$')"])

tablo('gonderi_etiketleri', 'gonderi', 'Gönderi–etiket bağlantısı', [
    ('gonderi_id', 'bigint', 'PK FK:gonderiler'),
    ('etiket_id', 'int', 'PK FK:etiketler'),
])

tablo('gonderi_destekleri', 'gonderi', 'Destek (oy) kayıtları', [
    ('gonderi_id', 'bigint', 'PK FK:gonderiler'),
    ('kullanici_id', 'uuid', 'PK FK:kullanicilar'),
    ('tarih', 'timestamptz', 'NN'),
])

tablo('gonderi_takipcileri', 'gonderi', 'Takip edenler', [
    ('gonderi_id', 'bigint', 'PK FK:gonderiler'),
    ('kullanici_id', 'uuid', 'PK FK:kullanicilar'),
    ('tarih', 'timestamptz', 'NN'),
])

tablo('yorumlar', 'gonderi', 'Gönderi yorumları', [
    ('id', 'bigserial', 'PK'),
    ('gonderi_id', 'bigint', 'FK:gonderiler NN'),
    ('yazan_id', 'uuid', 'FK:kullanicilar NN'),
    ('anonim', 'boolean', 'NN'),
    ('metin', 'text', 'NN'),
    ('tarih', 'timestamptz', 'NN'),
])

tablo('yanitlar', 'gonderi', 'Yetkili yanıtları (dönüt kapsamıyla)', [
    ('id', 'bigserial', 'PK'),
    ('gonderi_id', 'bigint', 'FK:gonderiler NN'),
    ('yazan_id', 'uuid', 'FK:kullanicilar NN'),
    ('rol_id', 'smallint', 'FK:roller NN'),
    ('kapsam', 'donut_kapsami', 'NN'),
    ('metin', 'text', 'NN'),
    ('tarih', 'timestamptz', 'NN'),
])

tablo('surec_adimlari', 'gonderi', 'İletim zinciri ve süreç geçmişi', [
    ('id', 'bigserial', 'PK'),
    ('gonderi_id', 'bigint', 'FK:gonderiler NN'),
    ('olay', 'surec_olayi', 'NN'),
    ('yapan_id', 'uuid', 'FK:kullanicilar'),
    ('yapan_rol_id', 'smallint', 'FK:roller'),
    ('hedef_id', 'uuid', 'FK:kullanicilar'),
    ('kademe', 'smallint', 'NN'),
    ('aciklama', 'text', ''),
    ('tarih', 'timestamptz', 'NN'),
])

# ---------------- İLETİŞİM ----------------
tablo('duyurular', 'iletisim', 'Gruplara yayınlanan duyurular', [
    ('id', 'bigserial', 'PK'),
    ('yayinlayan_id', 'uuid', 'FK:kullanicilar NN'),
    ('rol_id', 'smallint', 'FK:roller NN'),
    ('grup_id', 'int', 'FK:gruplar NN'),
    ('baslik', 'varchar(150)', 'NN'),
    ('icerik', 'text', 'NN'),
    ('tarih', 'timestamptz', 'NN'),
])

tablo('bildirimler', 'iletisim', 'Kullanıcı bildirimleri', [
    ('id', 'bigserial', 'PK'),
    ('kullanici_id', 'uuid', 'FK:kullanicilar NN'),
    ('gonderi_id', 'bigint', 'FK:gonderiler'),
    ('metin', 'varchar(300)', 'NN'),
    ('okundu', 'boolean', 'NN'),
    ('tarih', 'timestamptz', 'NN'),
])

INDEXLER = [
    'CREATE INDEX ON gonderiler (grup_id, olusturma DESC);',
    'CREATE INDEX ON gonderiler (bolum_id, kademe, durum);',
    'CREATE INDEX ON gonderi_etiketleri (etiket_id);',
    'CREATE INDEX ON gonderiler (durum, kademe);',
    'CREATE INDEX ON gonderiler (atanan_id) WHERE atanan_id IS NOT NULL;',
    'CREATE INDEX ON yorumlar (gonderi_id, tarih);',
    'CREATE INDEX ON surec_adimlari (gonderi_id, tarih);',
    'CREATE INDEX ON bildirimler (kullanici_id, okundu, tarih DESC);',
    'CREATE INDEX ON rol_atamalari (kullanici_id) WHERE bitis IS NULL;',
    'CREATE INDEX ON grup_uyeleri (kullanici_id);',
    'CREATE INDEX ON duyurular (grup_id, tarih DESC);',
]

ROLLER = [
    ('ogrenci', 'Öğrenci', 1), ('kalite_elcisi', 'Kalite Elçisi', 2), ('danisman', 'Danışman', 3),
    ('akademisyen', 'Akademisyen', 3), ('bolum_temsilcisi', 'Bölüm Temsilcisi', 3),
    ('bolum_baskani', 'Bölüm Başkanı', 4), ('birim_temsilcisi', 'Birim Temsilcisi', 5),
    ('rektorluk', 'Rektörlük', 6), ('bolum_sekreteri', 'Bölüm Sekreteri', None),
    ('birim_sekreteri', 'Birim Sekreteri', None), ('ogrenci_isleri', 'Öğrenci İşleri Personeli', None),
    ('veri_giris_personeli', 'Veri Giriş Personeli', None), ('sistem_yoneticisi', 'Sistem Yöneticisi', None),
]

YETKILER = [
    ('kullanici_ekle', 'Kullanıcı ekleme ve düzenleme'),
    ('kullanici_ice_aktar', 'Öğrenci listesini toplu içe aktarma'),
    ('birim_yonet', 'Birim, bölüm ve program tanımlama'),
    ('grup_yonet', 'Sınıf ve grup oluşturma, üye ekleme'),
    ('rol_ata', 'Rol atama (bölüm başkanı, danışman, temsilci)'),
    ('kalite_elcisi_ata', 'Kalite elçisi atama'),
    ('gonderi_yanitla', 'Gönderiye yanıt verme'),
    ('gonderi_ilet', 'Gönderiyi üst kademeye iletme'),
    ('duyuru_yayinla', 'Duyuru yayınlama'),
    ('rapor_gor', 'İstatistik ve raporları görme'),
]


def kolon_sql(k, tip, oz, tablo_ad):
    parca = [k, tip]
    if 'NN' in oz.split() or ('PK' in oz.split()):
        parca.append('NOT NULL')
    if 'UQ' in oz.split():
        parca.append('UNIQUE')
    if tip == 'uuid' and 'PK' in oz.split():
        parca.append('DEFAULT gen_random_uuid()')
    if tip == 'boolean':
        parca.append('DEFAULT ' + ('true' if k in ('aktif', 'acik') else 'false'))
    if tip == 'timestamptz' and k in ('olusturma', 'guncelleme', 'tarih', 'katilma'):
        parca.append('DEFAULT now()')
    return ' '.join(parca)


def sql():
    out = ['-- UniFeedback PostgreSQL şeması (sema.py tarafından üretildi)', '']
    for e, v in ENUMLAR.items():
        out.append(f"CREATE TYPE {e} AS ENUM ({', '.join(repr(x) for x in v)});")
    out.append('')
    for ad, (_, acik, kol, ek) in T.items():
        satirlar = [kolon_sql(k, tip, oz, ad) for k, tip, oz in kol]
        pk = [k for k, _, oz in kol if 'PK' in oz.split()]
        satirlar.append(f"PRIMARY KEY ({', '.join(pk)})")
        satirlar += ek
        out.append(f'-- {acik}')
        out.append(f'CREATE TABLE {ad} (\n  ' + ',\n  '.join(satirlar) + '\n);')
        out.append('')
    # Döngüsel referanslar yüzünden FK'ler tablolardan sonra eklenir
    for ad, (_, _, kol, _) in T.items():
        for k, _, oz in kol:
            for p in oz.split():
                if p.startswith('FK:'):
                    hedef = p[3:]
                    hpk = [x for x, _, o in T[hedef][2] if 'PK' in o.split()][0]
                    silme = 'CASCADE' if (ad.startswith(('gonderi_', 'grup_uyeleri', 'rol_yetkileri', 'yorumlar', 'yanitlar', 'surec_', 'harici_', 'yenileme_')) and k in ('gonderi_id', 'grup_id', 'rol_id', 'yetki_id', 'kullanici_id')) else 'RESTRICT'
                    out.append(f'ALTER TABLE {ad} ADD FOREIGN KEY ({k}) REFERENCES {hedef} ({hpk}) ON DELETE {silme};')
    out.append('')
    out += INDEXLER
    out.append('')
    out.append('-- Başlangıç verisi: roller ve yetkiler')
    for kod, ad, kad in ROLLER:
        out.append(f"INSERT INTO roller (kod, ad, kademe) VALUES ('{kod}', '{ad}', {kad if kad else 'NULL'});")
    for kod, ac in YETKILER:
        out.append(f"INSERT INTO yetkiler (kod, aciklama) VALUES ('{kod}', '{ac}');")
    return '\n'.join(out) + '\n'


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


KONUM = {
    # x, y (inç, sol-alt orijin)
    'birimler': (2.2, 22.0), 'bolumler': (2.2, 18.6), 'programlar': (2.2, 15.0),
    'gruplar': (2.2, 9.6), 'grup_uyeleri': (6.4, 4.2),
    'rol_atamalari': (6.6, 18.4), 'etiketler': (24.0, 4.0), 'gonderi_etiketleri': (24.0, 8.6), 'roller': (10.8, 21.6), 'yetkiler': (19.6, 23.0), 'rol_yetkileri': (15.2, 23.2),
    'kullanicilar': (10.8, 12.4), 'harici_hesaplar': (6.6, 12.6), 'yenileme_tokenlari': (6.6, 8.4),
    'gonderiler': (15.4, 13.2), 'gonderi_ekleri': (15.4, 6.2), 'gonderi_destekleri': (19.6, 4.0), 'gonderi_takipcileri': (15.4, 2.6),
    'yanitlar': (19.6, 18.6), 'surec_adimlari': (19.6, 13.8), 'yorumlar': (19.6, 8.8),
    'duyurular': (10.8, 4.6), 'bildirimler': (10.8, 0.8),
}


def dot():
    o = [
        'graph ER {',
        '  graph [layout=neato, splines=true, overlap=true, pad=0.6, bgcolor="white", fontname="Inter", outputorder=edgesfirst];',
        '  node [shape=plain, fontname="Inter"];',
        '  edge [penwidth=1.4, fontname="Inter"];',
    ]
    # başlık ve lejant
    leg = ['<TABLE BORDER="0" CELLSPACING="6" CELLPADDING="4">',
           '<TR><TD ALIGN="LEFT" COLSPAN="10"><FONT POINT-SIZE="34"><B>UniFeedback · Veritabanı Şeması</B></FONT></TD></TR>',
           '<TR><TD ALIGN="LEFT" COLSPAN="10"><FONT POINT-SIZE="15" COLOR="#475569">PostgreSQL 16 · NestJS + TypeORM · Birim → Bölüm → Program → Sınıf (grup) · 23 tablo</FONT></TD></TR><TR>']
    for g, (gad, renk, acik) in GRUPLAR.items():
        leg.append(f'<TD BGCOLOR="{renk}" WIDTH="18" HEIGHT="18"> </TD><TD ALIGN="LEFT"><FONT POINT-SIZE="13">{esc(gad)}</FONT></TD>')
    leg.append('</TR><TR><TD ALIGN="LEFT" COLSPAN="10"><FONT POINT-SIZE="12" COLOR="#64748B">PK: birincil anahtar · FK: yabancı anahtar · UQ: benzersiz · * zorunlu alan · çizgi: FK ilişkisi (bir ——&lt; çok)</FONT></TD></TR></TABLE>')
    o.append(f'  baslik [pos="7.6,25.4!", label=<{"".join(leg)}>];')
    for ad, (tg, aciklama, kol, _) in T.items():
        gad, renk, acik = GRUPLAR[tg]
        r = [f'<TABLE BORDER="1.5" COLOR="{renk}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="5" BGCOLOR="white" STYLE="rounded">',
             f'<TR><TD COLSPAN="3" BGCOLOR="{renk}" ALIGN="LEFT"><FONT COLOR="white" POINT-SIZE="15"><B>{ad}</B></FONT></TD></TR>',
             f'<TR><TD COLSPAN="3" ALIGN="LEFT" BGCOLOR="{acik}"><FONT POINT-SIZE="10.5" COLOR="#475569">{esc(aciklama)}</FONT></TD></TR>']
        for k, tip, oz in kol:
            ps = oz.split()
            anahtar = ' '.join(x for x in ['PK' if 'PK' in ps else '', 'FK' if any(p.startswith('FK:') for p in ps) else '', 'UQ' if 'UQ' in ps else ''] if x)
            zorunlu = '*' if ('NN' in ps or 'PK' in ps) else ''
            kad = f'<B>{k}</B>' if 'PK' in ps else k
            son = f'<FONT POINT-SIZE="10" COLOR="{renk}"><B>{anahtar}</B></FONT>' if anahtar else ' '
            r.append(f'<TR><TD ALIGN="LEFT" PORT="{k}"><FONT POINT-SIZE="12.5">{kad}{zorunlu}</FONT></TD>'
                     f'<TD ALIGN="LEFT"><FONT POINT-SIZE="11" COLOR="#64748B">{esc(tip)}</FONT></TD>'
                     f'<TD ALIGN="RIGHT">{son}</TD></TR>')
        r.append('</TABLE>')
        x, y = KONUM[ad]
        o.append(f'  {ad} [pos="{x},{y}!", label=<{"".join(r)}>];')
    for ad, (_, _, kol, _) in T.items():
        for k, _, oz in kol:
            for p in oz.split():
                if p.startswith('FK:'):
                    hedef = p[3:]
                    hpk = [x for x, _, o2 in T[hedef][2] if 'PK' in o2.split()][0]
                    renk = GRUPLAR[T[hedef][0]][1]
                    o.append(f'  {hedef}:{hpk} -- {ad}:{k} [color="{renk}99", dir=both, arrowtail=tee, arrowhead=crow];')
    o.append('}')
    return '\n'.join(o)


if __name__ == '__main__':
    if sys.argv[1] == 'sql':
        print(sql())
    else:
        print(dot())
