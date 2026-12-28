const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** "2 saat önce", "Dün", "3 gün önce" */
export function goreliZaman(iso: string): string {
  const fark = (Date.now() - new Date(iso).getTime()) / 1000;
  if (fark < 60) return 'az önce';
  if (fark < 3600) return `${Math.floor(fark / 60)} dk önce`;
  if (fark < 86400) return `${Math.floor(fark / 3600)} saat önce`;
  const gun = Math.floor(fark / 86400);
  if (gun === 1) return 'dün';
  if (gun < 7) return `${gun} gün önce`;
  return kisaTarih(iso);
}

/** "8 Kas, 10:42" */
export function kisaTarihSaat(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "8 Kas 2026" */
export function kisaTarih(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}`;
}

/** "8 Kas 2026, 10:42" */
export function tamTarih(iso: string): string {
  const d = new Date(iso);
  return `${kisaTarih(iso)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function basHarfler(ad: string, soyad = ''): string {
  return (ad.charAt(0) + soyad.charAt(0)).toLocaleUpperCase('tr');
}

/** "2 gündür" gibi bekleme süresi */
export function beklemeSuresi(iso: string): string {
  const saat = (Date.now() - new Date(iso).getTime()) / 3600_000;
  if (saat < 1) return 'az önce';
  if (saat < 24) return `${Math.floor(saat)} saattir`;
  return `${Math.floor(saat / 24)} gündür`;
}
