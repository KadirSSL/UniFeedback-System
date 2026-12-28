import { DonutKapsami, GonderiDurumu, GonderiTuru } from './api-tipleri';

export const TUR_ADLARI: Record<GonderiTuru, string> = { soru: 'Soru', oneri: 'Öneri', sikayet: 'Şikâyet' };

export const KAPSAM_ADLARI: Record<DonutKapsami, string> = {
  kisiye_ozel: 'Yalnızca gönderi sahibi',
  grup: 'Gönderinin paylaşıldığı grup',
  bolum: 'Bölüm geneli',
  birim: 'Birim geneli',
  universite: 'Üniversite geneli',
};

const KADEME_YERI: Record<number, string> = {
  1: 'Paylaşıldı',
  2: 'Kalite elçisinde',
  4: 'Bölüm başkanında',
  5: 'Birim temsilcisinde',
  6: 'Rektörlükte',
};

/** Yetkili rollerin kodları (gelen kutusu olanlar) */
export const YETKILI_ROLLER = ['kalite_elcisi', 'bolum_baskani', 'birim_temsilcisi', 'rektorluk'];

/** "Bölüm başkanında" / "Yanıtlandı" gibi kısa durum metni */
export function durumMetni(kademe: number, durum: GonderiDurumu): string {
  if (durum === 'yanitlandi') return 'Yanıtlandı';
  if (durum === 'cozuldu') return 'Çözüldü';
  if (durum === 'kapatildi') return 'Kapatıldı';
  return KADEME_YERI[kademe] ?? 'İnceleniyor';
}

export function surecte(durum: GonderiDurumu): boolean {
  return durum === 'acik' || durum === 'inceleniyor' || durum === 'iletildi';
}

export const OLAY_ADLARI: Record<string, string> = {
  paylasildi: 'Paylaşıldı',
  destek_esigi: 'Destek eşiği aşıldı',
  acildi: 'İncelemeye alındı',
  iletildi: 'Üst kademeye iletildi',
  yanitlandi: 'Yanıtlandı',
  cozuldu: 'Çözüldü olarak işaretlendi',
  kapatildi: 'Kapatıldı',
};
