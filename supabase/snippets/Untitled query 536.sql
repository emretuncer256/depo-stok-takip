insert into public.profiles (user_id, name, role)
select id, 'Yönetici', 'manager'
from auth.users
where email = 'yonetici@ugurlar.com';

insert into public.profiles (user_id, name, role)
select id, 'Depo Sorumlusu 1', 'keeper'
from auth.users
where email = 'depocu@ugurlar.com';