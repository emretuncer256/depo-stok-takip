# Yurt Depo Stok Takip (PWA)

Yurt deposundaki sarf malzemelerin (sıvı sabun, Z katlama peçete, tuvalet kağıdı, endüstriyel rulo havlu, temizlik kimyasalları vb.) giriş, günlük kullanım ve düşük stok uyarılarını yönetmek için geliştirilmiş mobil öncelikli PWA.

## Özellikler
- **Ortak Yetki & Mobil Alt Menü:** Ana menü `Depo`, `Günlük`, `Özet` ve `Diğer` ekranlarını sunar. `Diğer` içinden malzeme kataloğu, hareket geçmişi ve bildirim ayarlarına geçilir.
- **Depo (`/depo`):** Liste/grid görünümü, stok filtreleri, tekli veya toplu giriş/kullanım ve sıvı malzemeler için **yarım, 1, 2 ve 5 bidon hazır miktarları**.
- **Günlük (`/gunluk`):** Giriş ve kullanımları gün, toplu işlem, malzeme, miktar, saat ve işlemi yapan kişi bazında gösterir.
- **Özet (`/yonetim`):** Kritik → Azalıyor → Yeterli stok özeti, tahmini kalan gün hesabı. Paylaşım penceresinde stok durumlarını ve ek bilgileri seçerek WhatsApp mesajı oluşturabilirsiniz. Sipariş/temin bekleyen malzemeler stok uyarılarına katılmaz.
- **Bildirim Ayarları (`/bildirimler`):** Sarı/kırmızı uyarı saatleri, günlük hareket özeti, anlık eşik geçişleri, bildirim alıcıları ve push aboneliği.
- **Malzemeler (`/malzemeler`) ve Hareketler (`/hareketler`):** `Diğer` menüsünden malzeme kataloğuna ve filtrelenebilir hareket geçmişine ulaşın. Eski `/urunler` bağlantısı yeni adrese yönlendirilir.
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
   *(İlk başlangıç malzemelerini eklemek için `supabase/seed.sql` dosyasını SQL Editor'de çalıştırın ve kullanıcılarınızı Authentication → Users üzerinden oluşturup `public.profiles` tablosuna ekleyin.)*
2. Edge Function sırlarını tanımlayın ve fonksiyonu yayınlayın:
   ```powershell
   npx supabase secrets set VAPID_PUBLIC_KEY=<PUBLIC_KEY> VAPID_PRIVATE_KEY=<PRIVATE_KEY> VAPID_SUBJECT=mailto:yonetim@yurt.org CRON_SECRET=<RASTGELE_GIZLI_ANAHTAR>
   npx supabase functions deploy send-stock-alerts --no-verify-jwt
   ```
3. Zamanlama migration tarafından oluşturulur. Varsayılanlar sarı için `09:00`; kırmızı için `09:00`, `13:00`, `18:00`; günlük işlem özeti için `18:30` (Türkiye saati). Saatler ve bildirim alıcıları uygulamadaki **Diğer → Bildirim Ayarları** ekranından değiştirilebilir. Zamanlama pg_cron ile içeride kalır; cron RPC dışarıya açılmaz.
4. Zamanlanmış çağrının kullanacağı Vault sırlarını Supabase SQL Editor'de ekleyin:
   ```sql
   select vault.create_secret('https://<PROJE_REF>.supabase.co/functions/v1/send-stock-alerts', 'alert_function_url');
   select vault.create_secret('<RASTGELE_GIZLI_ANAHTAR>', 'cron_secret');
   ```

### 4. Vercel Ortam Değişkenleri Kontrol Listesi
Vercel projenizde şu ortam değişkenlerini tanımlayın. `CRON_SECRET` sunucu tarafında kalmalı; `NEXT_PUBLIC_` öneki eklemeyin:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `STOCK_ALERTS_FUNCTION_URL` (Supabase Edge Function URL'si)
- `CRON_SECRET` (Edge Function ve Vault'taki değerle aynı)

Toplu ve tekli stok işlemlerindeki eşik geçişleri bu korumalı Edge Function'a anlık gönderilir. Gönderim geçici olarak başarısızsa kayıt silinmez; bildirim outbox kaydı sonraki zamanlanmış çalışmada yeniden denenir. Sipariş verildi olarak işaretlenen malzemeler sarı/kırmızı uyarılara dahil edilmez. Depo ekranında **Tedarik geldi** seçildiğinde miktar girilirse stok girişi kaydedilir; boş bırakılırsa yalnızca sipariş durumu kaldırılır. Normal stok girişleri siparişi otomatik kapatmaz.

---

## Kısa Kullanım Kılavuzu

### Depo Sorumlusu
1. Uygulamaya giriş yapın (`/depo` ekranı açılır).
2. Malzeme kartında **`+ Giriş`** (gelen malzeme) veya **`− Kullanım`** (günlük harcama) butonuna dokunun.
3. **Sıvı malzemelerde** (sabun, çamaşır suyu vb.) açılan panelden yarım, 1, 2 veya 5 bidon hazır miktarını seçin ya da özel miktar girin.
4. Yanlış hareketi **Hareketler** sekmesinden silebilirsiniz. Her iki rol de hareketleri silebilir; silme stokun sıfırın altına düşmesine yol açacaksa veritabanı işlemi reddeder.
5. Birden fazla malzemenin girişini veya kullanımını **Toplu Giriş / Kullanım** ile tek kayıtta yapabilir, günün toplamlarını **Günlük** ekranında inceleyebilirsiniz.

### Yönetici
1. Uygulamaya giriş yapın (`/yonetim` ekranı açılır).
2. **Kritik → Azalıyor → Yeterli** listesinde mevcut stok ve tahmini kalan gün bilgisini görün.
3. **Sipariş Listesi Paylaş** butonuyla eksik malzeme listesini tek dokunuşla WhatsApp üzerinden paylaşın.
4. **Malzemeler** sekmesinden yeni malzeme ekleyin, stok cinsini (`Sıvı` / `Adet-Koli-Paket`), birimini ve sarı/kırmızı uyarı eşiklerini güncelleyin. Malzeme ekleme, düzenleme ve silme iki role de açıktır.
5. **iPhone / iPad Bildirimleri:** Safari'de Paylaş (↑) → **Ana Ekrana Ekle** yaptıktan sonra uygulamayı Ana Ekrandan açıp **Bildirimleri Aç** butonuna dokunun.
