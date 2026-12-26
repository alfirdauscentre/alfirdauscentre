-- Pautan bayaran keluarga: satu pautan rahsia (tanpa log masuk) bagi setiap keluarga,
-- untuk bayar semua tunggakan semua anak dalam satu bil ToyyibPay.
create table if not exists public.family_pay_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  student_ids uuid[] not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days',
  revoked boolean not null default false
);
alter table public.family_pay_links enable row level security;
-- Tiada polisi untuk anon/penjaga: hanya pentadbir boleh melihat; fungsi edge guna service role.
drop policy if exists "admin lihat pautan bayar" on public.family_pay_links;
create policy "admin lihat pautan bayar" on public.family_pay_links for select to authenticated using ((select private.is_admin()));
create index if not exists family_pay_links_students_idx on public.family_pay_links using gin (student_ids);

alter table public.fee_payments add column if not exists link_id uuid references public.family_pay_links(id) on delete set null;

-- Dapatkan (atau cipta) token bagi beberapa keluarga sekali gus.
-- p_groups: [["uuid","uuid"], ["uuid"], ...]  -> pulangkan [{"k":"<id,id disusun>","t":"<token>"}, ...]
create or replace function public.family_pay_tokens(p_groups jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g jsonb; ids uuid[]; k text; tok text; out jsonb := '[]'::jsonb;
begin
  if not (select private.is_admin()) then raise exception 'Hanya pentadbir' using errcode = '42501'; end if;
  if jsonb_typeof(p_groups) <> 'array' or jsonb_array_length(p_groups) > 500 then raise exception 'Input tidak sah'; end if;
  for g in select * from jsonb_array_elements(p_groups) loop
    select array_agg(x::uuid order by x::uuid) into ids from jsonb_array_elements_text(g) x;
    if ids is null or array_length(ids, 1) > 12 then continue; end if;
    k := array_to_string(ids, ',');
    select l.token into tok from public.family_pay_links l
      where l.student_ids = ids and not l.revoked and l.expires_at > now() + interval '7 days'
      order by l.created_at desc limit 1;
    if tok is null then
      tok := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/=', '-_');
      insert into public.family_pay_links (token, student_ids, created_by) values (tok, ids, (select auth.uid()));
    end if;
    out := out || jsonb_build_object('k', k, 't', tok);
    tok := null;
  end loop;
  return out;
end $$;
revoke all on function public.family_pay_tokens(jsonb) from public, anon;
grant execute on function public.family_pay_tokens(jsonb) to authenticated;
