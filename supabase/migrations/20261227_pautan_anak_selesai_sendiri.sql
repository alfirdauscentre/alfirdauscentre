-- Bila anak dipautkan (secara manual atau automatik), permohonan yang sepadan daripada
-- ibu bapa yang sama ditanda selesai supaya tidak lagi tertulis "Menunggu semakan".
create or replace function private.close_link_requests()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.parent_link_requests r set status = 'dipautkan', student_id = new.student_id
  where r.guardian_id = new.guardian_id and r.status = 'menunggu'
    and private.norm_name(r.child_name) = (select private.norm_name(s.full_name) from public.students s where s.id = new.student_id);
  return new;
end $$;
drop trigger if exists close_link_requests on public.student_guardians;
create trigger close_link_requests after insert on public.student_guardians
  for each row execute function private.close_link_requests();

update public.parent_link_requests r set status = 'dipautkan', student_id = s.id
from public.students s, public.student_guardians g
where r.status = 'menunggu' and g.guardian_id = r.guardian_id and g.student_id = s.id
  and private.norm_name(s.full_name) = private.norm_name(r.child_name);
