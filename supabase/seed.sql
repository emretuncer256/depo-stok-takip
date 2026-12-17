-- Seed default dormitory consumable items.
-- Safe to re-run only on an empty items table.

insert into public.items (name, stock_kind, unit, yellow_threshold, red_threshold, is_active)
values
  ('Sıvı El Sabunu (5L)', 'liquid', 'bidon', 6, 2, true),
  ('Z Katlama Kağıt Havlu', 'standard', 'koli', 10, 4, true),
  ('Tuvalet Kağıdı (32''li)', 'standard', 'paket', 12, 5, true),
  ('Endüstriyel Rulo Havlu (6''lı)', 'standard', 'paket', 8, 3, true),
  ('Çamaşır Suyu (5L)', 'liquid', 'bidon', 6, 2, true),
  ('Yüzey Temizleyici (5L)', 'liquid', 'bidon', 6, 2, true),
  ('Kireç Çözücü / Porçöz (1L)', 'liquid', 'adet', 8, 3, true),
  ('Büyük Boy Çöp Poşeti (Rulo)', 'standard', 'paket', 15, 6, true),
  ('Bulaşık Deterjanı (5L)', 'liquid', 'bidon', 4, 2, true),
  ('Cam Temizleyici (750ml)', 'liquid', 'adet', 6, 2, true);

-- After creating users in Supabase Dashboard -> Authentication -> Users,
-- assign roles in public.profiles like this:
--
-- insert into public.profiles (user_id, name, role) values
--   ('<MANAGER_AUTH_UUID>', 'Yönetici', 'manager'),
--   ('<KEEPER_1_AUTH_UUID>', 'Depo Sorumlusu 1', 'keeper'),
--   ('<KEEPER_2_AUTH_UUID>', 'Depo Sorumlusu 2', 'keeper');
