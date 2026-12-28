// Veritabanını sıfırdan kurar: şemayı ve örnek veriyi yükler.
// Kullanım: npm run db:kur   (DATABASE_URL .env dosyasından okunur)
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const kok = dirname(dirname(fileURLToPath(import.meta.url)));
if (existsSync(join(kok, '.env'))) {
  for (const satir of readFileSync(join(kok, '.env'), 'utf8').split(/\r?\n/)) {
    const m = satir.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL tanımlı değil. backend/.env dosyasını oluşturun (.env.example dosyasına bakın).');
  process.exit(1);
}
const vt = join(kok, '..', 'database');

function hataVer(e) {
  if (e.code === '28P01') console.error('PostgreSQL şifresi yanlış. backend/.env içindeki DATABASE_URL satırını kontrol edin.');
  else if (e.code === 'ECONNREFUSED') console.error('PostgreSQL\'e bağlanılamadı. Servisin çalıştığını ve portun (varsayılan 5432) doğru olduğunu kontrol edin.');
  else console.error('Veritabanı hatası:', e.message);
  process.exit(1);
}

// Veritabanı yoksa oluştur
const hedef = new URL(url);
const vtAdi = decodeURIComponent(hedef.pathname.slice(1));
if (!/^[a-z0-9_]+$/i.test(vtAdi)) {
  console.error('DATABASE_URL içindeki veritabanı adı yalnızca harf, rakam ve _ içermeli.');
  process.exit(1);
}
const yonetim = new URL(url);
yonetim.pathname = '/postgres';
const ana = new pg.Client({ connectionString: yonetim.toString() });
await ana.connect().catch(hataVer);
const { rowCount } = await ana.query('SELECT 1 FROM pg_database WHERE datname = $1', [vtAdi]);
if (!rowCount) {
  console.log(`"${vtAdi}" veritabanı oluşturuluyor…`);
  await ana.query(`CREATE DATABASE "${vtAdi}"`);
}
await ana.end();

const client = new pg.Client({ connectionString: url });
await client.connect().catch(hataVer);
console.log('Mevcut tablolar siliniyor…');
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
console.log('Şema yükleniyor…');
await client.query(readFileSync(join(vt, 'schema.sql'), 'utf8'));
console.log('Örnek veri yükleniyor…');
await client.query(readFileSync(join(vt, 'seed.sql'), 'utf8'));
const { rows } = await client.query('SELECT (SELECT count(*) FROM kullanicilar) k, (SELECT count(*) FROM gonderiler) g');
console.log(`Tamam: ${rows[0].k} kullanıcı, ${rows[0].g} gönderi.`);
await client.end();
