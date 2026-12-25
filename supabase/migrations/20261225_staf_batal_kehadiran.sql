-- Guru (staf) boleh membatalkan tanda kehadiran yang tersalah tekan.
drop policy if exists "admin padam" on public.attendance;
drop policy if exists "staf padam kehadiran" on public.attendance;
create policy "staf padam kehadiran" on public.attendance
  for delete to authenticated
  using ((select private.is_staff()));
