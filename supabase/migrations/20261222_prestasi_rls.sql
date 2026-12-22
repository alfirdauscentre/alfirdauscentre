-- Prestasi RLS: bungkus fungsi semakan peranan dalam (select ...) supaya dinilai sekali bagi setiap
-- pertanyaan, bukan bagi setiap baris. Logik kebenaran tidak berubah.
drop policy if exists "admin lihat" on public.teachers;  -- sudah diliputi oleh "staf lihat guru"

do $$
declare
  p record;
  q text; c text;
  fix constant text[] := array['private.is_admin()', 'private.is_staff()', 'private.is_linked_guardian()'];
  f text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    q := p.qual; c := p.with_check;
    foreach f in array fix loop
      if q is not null and position('SELECT ' || f in q) = 0 then q := replace(q, f, '(select ' || f || ')'); end if;
      if c is not null and position('SELECT ' || f in c) = 0 then c := replace(c, f, '(select ' || f || ')'); end if;
    end loop;
    if q is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q);
    end if;
    if c is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, c);
    end if;
  end loop;
end $$;
