\set ON_ERROR_STOP on
update public.profiles as p set role = 'staff'
from auth.users u
where p.id = u.id and p.email = lower(trim(:'staff_email')) and u.email_confirmed_at is not null
returning p.email, p.role;
