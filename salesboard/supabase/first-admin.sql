-- 1. In Supabase: Authentication > Users > Add user (your email + password, auto-confirm).
-- 2. Replace the email and name below, then run this once.
insert into public.members (id, full_name, email, role)
select id, 'Your Name', email, 'admin' from auth.users where email = 'you@example.com';
