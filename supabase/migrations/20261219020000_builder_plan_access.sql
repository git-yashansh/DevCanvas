-- Only the server may reserve a message. Read plan metadata as the function
-- owner without granting the API role direct access to auth.users.
revoke execute on function public.reserve_builder(uuid,uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.reserve_builder(uuid,uuid,uuid,integer) to service_role;
alter function public.reserve_builder(uuid,uuid,uuid,integer) set search_path = '';
alter function public.reserve_builder(uuid,uuid,uuid,integer) security definer;
