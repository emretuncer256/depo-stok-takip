# Yurt Depo Stok Takip (PWA)

Yurt deposundaki sarf malzemelerin (sıvı sabun, Z katlama peçete, tuvalet kağıdı, endüstriyel rulo havlu, temizlik kimyasalları vb.) giriş, günlük kullanım ve düşük stok uyarılarını yönetmek için geliştirilmiş mobil öncelikli PWA.

## Özellikler
- **Ortak Yetki & Mobil Alt Menü:** Hem depo sorumlusu hem yönetici alt navigasyon çubuğundan tüm ekranlara (`Depo`, `Özet`, `Hareketler`, `Ürünler`) geçebilir; stok giriş/çıkış/silme ve ürün ekleme/düzenleme/silme işlemlerini yapabilir.
- **Depo (`/depo`):** Büyük ürün kartları, doluluk çubuğu, kategori/düşük stok filtreleri, `+ Giriş` / `− Kullanım` alt çekmecesi ve sıvı ürünler için **yarım, 1, 2 ve 5 bidon hazır miktarları**. İstenirse özel miktar da girilebilir.
- **Özet (`/yonetim`):** Kritik → Azalıyor → Yeterli stok özeti, tahmini kalan gün hesabı, WhatsApp uyumlu **Sipariş Listesi** paylaşımı ve yönetici bildirim aboneliği.
- **Hareketler (`/hareketler`):** Tüm stok hareketlerini türe göre filtreleme ve silme.
- **Ürünler (`/urunler`):** Yeni ürün ekleme, stok cinsi (`Sıvı` / `Adet-Koli-Paket`), eşikler, arşivleme ve ürün silme.
- **Açık & Koyu Tema:** Sistem temasını otomatik algılar; üst çubuktaki düğmeden tek dokunuşla değiştirilebilir.
- **Güvenlik:** Yetkiler ve stokun sıfırın altına düşmemesi Supabase RLS politikaları ve Postgres tetikleyicisi ile veritabanı seviyesinde korunur.

---

## Kurulum (Yerel Docker + Supabase)

### 1. Ortam Değişkenleri
`.env.example` dosyasını `.env.local` olarak kopyalayın:
```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase start çıktısındaki Publishable veya anon anahtarı>
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<npx web-push generate-vapid-keys ile üretilen public key>
```

### 2. Yerel Supabase (Docker)
Docker Desktop açıkken:
```powershell
npx supabase start
npx supabase db reset
```
`http://127.0.0.1:54323` (Studio) → **Authentication → Users** altından 1 yönetici ve 2 depo sorumlusu oluşturun. Ardından SQL Editor'de rollerini tanımlayın:
```sql
insert into public.profiles (user_id, name, role)
select id, 'Yönetici', 'manager' from auth.users where email = 'yonetici@ornek.com';

insert into public.profiles (user_id, name, role)
select id, 'Depo Sorumlusu 1', 'keeper' from auth.users where email = 'depo1@ornek.com';

insert into public.profiles (user_id, name, role)
select id, 'Depo Sorumlusu 2', 'keeper' from auth.users where email = 'depo2@ornek.com';
```

### 3. Uygulamayı Başlatma ve Test
```powershell
npm install
npm test
npm run dev
```

---

## Canlıya Alma (Supabase Cloud + Vercel)

### 1. VAPID Anahtarları Üretme
```powershell
npx web-push generate-vapid-keys
```

### 2. Supabase Cloud
1. Ücretsiz bir Supabase projesi oluşturun ve veritabanı şemasını gönderin:
   ```powershell
   npx supabase link --project-ref <PROJE_REF>
   npx supabase db push
   ```
   *(İlk başlangıç ürünlerini eklemek için `supabase/seed.sql` dosyasını SQL Editor'de çalıştırın ve kullanıcılarınızı Authentication → Users üzerinden oluşturup `public.profiles` tablosuna ekleyin.)*
2. Edge Function sırlarını tanımlayın ve fonksiyonu yayınlayın:
   ```powershell
   npx supabase secrets set VAPID_PUBLIC_KEY=<PUBLIC_KEY> VAPID_PRIVATE_KEY=<PRIVATE_KEY> VAPID_SUBJECT=mailto:yonetim@yurt.org CRON_SECRET=<RASTGELE_GIZLI_ANAHTAR>
   npx supabase functions deploy send-stock-alerts --no-verify-jwt
   ```
3. Zamanlanmış bildirimler (`09:00`, `13:00`, `18:00` TRT) için Supabase SQL Editor'de Vault sırlarını ekleyin:
   ```sql
   select vault.create_secret('https://<PROJE_REF>.supabase.co/functions/v1/send-stock-alerts', 'alert_function_url');
   select vault.create_secret('<RASTGELE_GIZLI_ANAHTAR>', 'cron_secret');
   ```
   *(Manuel test için: `curl -X POST https://<PROJE_REF>.supabase.co/functions/v1/send-stock-alerts -H "Authorization: Bearer <CRON_SECRET>" -H "Content-Type: application/json" -d '{"mode":"morning"}'`)*

### 3. Vercel Ortam Değişkenleri Kontrol Listesi
Vercel (Hobby) projenizde şu 3 ortam değişkenini tanımlayın:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`

---

## Kısa Kullanım Kılavuzu

### Depo Sorumlusu
1. Uygulamaya giriş yapın (`/depo` ekranı açılır).
2. Ürün kartında **`+ Giriş`** (gelen malzeme) veya **`− Kullanım`** (günlük harcama) butonuna dokunun.
3. **Sıvı ürünlerde** (sabun, çamaşır suyu vb.) açılan panelden yarım, 1, 2 veya 5 bidon hazır miktarını seçin ya da özel miktar girin.
4. Yanlış hareketi **Hareketler** sekmesinden silebilirsiniz. Her iki rol de hareketleri silebilir; silme stokun sıfırın altına düşmesine yol açacaksa veritabanı işlemi reddeder.

### Yönetici
1. Uygulamaya giriş yapın (`/yonetim` ekranı açılır).
2. **Kritik → Azalıyor → Yeterli** listesinde mevcut stok ve tahmini kalan gün bilgisini görün.
3. **Sipariş Listesi Paylaş** butonuyla eksik ürün listesini tek dokunuşla WhatsApp üzerinden paylaşın.
4. **Ürünler** sekmesinden yeni ürün ekleyin, stok cinsini (`Sıvı` / `Adet-Koli-Paket`), birimini ve sarı/kırmızı uyarı eşiklerini güncelleyin. Ürün ekleme, düzenleme ve silme iki role de açıktır.
5. **iPhone / iPad Bildirimleri:** Safari'de Paylaş (↑) → **Ana Ekrana Ekle** yaptıktan sonra uygulamayı Ana Ekrandan açıp **Bildirimleri Aç** butonuna dokunun.
