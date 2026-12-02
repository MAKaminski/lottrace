-- Private buckets. Objects are written and read only by server code with the service role,
-- after the app has checked the caller's org; paths start with the org id.
do $$
begin
	if exists (select from pg_namespace where nspname = 'storage') then
		insert into storage.buckets (id, name, public) values ('docs', 'docs', false), ('packs', 'packs', false)
		on conflict (id) do nothing;
	end if;
end $$;
