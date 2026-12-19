-- Lock down increment_post_views so only the FastAPI backend (service_role) can invoke it.
revoke execute on function public.increment_post_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_post_views(uuid) to service_role;
