/** Backend'in döndürdüğü veri tipleri (NestJS API ile birebir) */

export type GonderiTuru = 'soru' | 'oneri' | 'sikayet';
export type GonderiDurumu = 'acik' | 'inceleniyor' | 'iletildi' | 'yanitlandi' | 'cozuldu' | 'kapatildi';
export type DonutKapsami = 'kisiye_ozel' | 'grup' | 'bolum' | 'birim' | 'universite';

export interface RolAtamasi {
  atamaId: number;
  kod: string;
  ad: string;
  kademe: number | null;
  birimId: number | null;
  bolumId: number | null;
  grupId: number | null;
  kapsamAdi: string;
}

export interface Profil {
  kullanici: {
    id: string;
    email: string;
    ad: string;
    soyad: string;
    tip: 'ogrenci' | 'akademisyen' | 'idari_personel';
    unvan: string | null;
    ogrenciNo: string | null;
    programAdi: string | null;
    ikinciOgretim: boolean | null;
    bolumAdi: string | null;
    birimAdi: string | null;
    sinifAdi: string | null;
  };
  roller: RolAtamasi[];
  yetkiler: string[];
}

export interface GonderiOzet {
  id: string;
  kod: string;
  tur: GonderiTuru;
  baslik: string;
  ozet: string;
  anonim: boolean;
  kademe: number;
  durum: GonderiDurumu;
  olusturma: string;
  guncelleme: string;
  grupId: number;
  grupAdi: string;
  yazarAdi: string | null;
  benim: boolean;
  destekSayisi: number;
  yorumSayisi: number;
  destekledim: boolean;
  etiketler: string[];
}

export interface Sayfa<T> {
  toplam: number;
  offset: number;
  limit: number;
  kayitlar: T[];
}

export interface GonderiDetay extends GonderiOzet {
  icerik: string;
  takipte: boolean;
  yorumlar: { id: string; metin: string; tarih: string; yazarAdi: string | null }[];
  yanitlar: { id: string; metin: string; kapsam: DonutKapsami; tarih: string; rolAdi: string; yazanAdi: string }[];
  gecmis: { olay: string; kademe: number; aciklama: string | null; tarih: string; rolAdi: string | null }[];
  ekler: { id: string; dosyaYolu: string; mimeTuru: string }[];
  islem: null | {
    kapsamlar: DonutKapsami[];
    hedef: { kademe: number; rol: string; kisi: string } | null;
  };
}

export interface Grup {
  id: number;
  tur: 'sinif' | 'program' | 'bolum' | 'birim' | 'universite' | 'topluluk';
  ad: string;
  acik: boolean;
  uyeSayisi: number;
  yeniGonderi: number;
  uye: boolean;
}

export interface GrupDetay extends Grup {
  kaliteElcisi: string | null;
  etiketler: { ad: string; sayi: number }[];
}

export interface Bildirim {
  id: string;
  metin: string;
  okundu: boolean;
  tarih: string;
  gonderiKod: string | null;
}

export interface Duyuru {
  id: string;
  baslik: string;
  icerik: string;
  tarih: string;
  rolAdi: string;
  grupAdi: string;
}
