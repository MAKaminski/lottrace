-- Row-level security: row.org_id = caller's org from `member`; writes by member.role
-- (BUILD.md "Who uses it"). The demo and viewer roles can only select.

create schema if not exists app;

create function app.org() returns uuid language sql stable security definer set search_path = public as $$
	select org_id from member where user_id = auth.uid()
$$;
create function app.role() returns text language sql stable security definer set search_path = public as $$
	select role from member where user_id = auth.uid()
$$;
create function app.can(roles text[]) returns boolean language sql stable security definer set search_path = public as $$
	select coalesce((select role = any (roles) from member where user_id = auth.uid()), false)
$$;
grant usage on schema app to authenticated, anon;
grant execute on all functions in schema app to authenticated;

do $$
declare
	t text;
begin
	foreach t in array array['org', 'member', 'supplier', 'part', 'lot', 'origin_doc', 'extraction', 'rule', 'finding', 'request',
		'evidence_pack', 'pack_lot', 'site', 'lot_step', 'api_key', 'build', 'build_lot', 'activity'] loop
		execute format('alter table %I enable row level security', t);
		execute format('alter table %I force row level security', t);
		execute format('revoke all on %I from anon', t);
		execute format('grant select, insert, update, delete on %I to authenticated', t);
	end loop;
end $$;
revoke update, delete on activity from authenticated;
grant usage on all sequences in schema public to authenticated;

-- Reads: own organization only.
create policy org_read on org for select to authenticated using (id = app.org());
create policy member_read on member for select to authenticated using (org_id = app.org());
create policy rule_read on rule for select to authenticated using (true);
do $$
declare
	t text;
begin
	foreach t in array array['supplier', 'part', 'lot', 'origin_doc', 'extraction', 'finding', 'request', 'evidence_pack',
		'pack_lot', 'site', 'lot_step', 'build', 'build_lot', 'activity'] loop
		execute format('create policy %I on %I for select to authenticated using (org_id = app.org())', t || '_read', t);
	end loop;
end $$;
-- API keys: admins only see them.
create policy api_key_read on api_key for select to authenticated using (org_id = app.org() and app.can(array['admin']));

-- Writes, by role. `w(table, roles, ops)` creates insert/update/delete policies.
create function app.w(t text, roles text[], ops text[]) returns void language plpgsql as $$
declare
	op text;
	cond text := format('org_id = app.org() and app.can(%L::text[])', roles);
begin
	foreach op in array ops loop
		if op = 'insert' then
			execute format('create policy %I on %I for insert to authenticated with check (%s)', t || '_ins', t, cond);
		elsif op = 'update' then
			execute format('create policy %I on %I for update to authenticated using (%s) with check (%s)', t || '_upd', t, cond, cond);
		else
			execute format('create policy %I on %I for delete to authenticated using (%s)', t || '_del', t, cond);
		end if;
	end loop;
end $$;

-- admin: everything, plus team and API keys.
-- quality: review readings, approve requests, build and share packs, builds (and the rule runs those trigger).
-- buyer: import orders and lots, approve requests (and the reading / rule runs an import triggers).
-- receiver: mark a lot received (column-limited by trigger below).
select app.w('supplier', array['admin', 'buyer'], array['insert', 'update', 'delete']);
select app.w('part', array['admin', 'buyer'], array['insert', 'update', 'delete']);
select app.w('lot', array['admin', 'buyer'], array['insert', 'delete']);
select app.w('lot', array['admin', 'quality', 'buyer', 'receiver'], array['update']);
select app.w('origin_doc', array['admin', 'quality', 'buyer'], array['insert', 'update']);
select app.w('extraction', array['admin', 'quality', 'buyer'], array['insert', 'update']);
select app.w('finding', array['admin', 'quality', 'buyer'], array['insert', 'delete']);
select app.w('request', array['admin', 'quality', 'buyer'], array['insert', 'update']);
select app.w('evidence_pack', array['admin', 'quality'], array['insert']);
select app.w('pack_lot', array['admin', 'quality'], array['insert']);
select app.w('site', array['admin', 'buyer'], array['insert', 'update']);
select app.w('lot_step', array['admin', 'quality', 'buyer'], array['insert', 'update', 'delete']);
select app.w('api_key', array['admin'], array['insert', 'update']);
select app.w('build', array['admin', 'quality'], array['insert', 'update', 'delete']);
select app.w('build_lot', array['admin', 'quality'], array['insert', 'delete']);
select app.w('activity', array['admin', 'quality', 'buyer', 'receiver'], array['insert']);
select app.w('member', array['admin'], array['insert', 'update', 'delete']);
drop function app.w(text, text[], text[]);

-- A receiver may change received_on only (and the dock's state change is rule-driven, not theirs).
create function app.receiver_columns() returns trigger language plpgsql security definer set search_path = public as $$
begin
	if app.role() = 'receiver' and (
		new.lot_id is distinct from old.lot_id or new.part_no is distinct from old.part_no or
		new.supplier_id is distinct from old.supplier_id or new.material_class is distinct from old.material_class or
		new.quantity is distinct from old.quantity or new.po_number is distinct from old.po_number or
		new.origin_country is distinct from old.origin_country or new.state is distinct from old.state or
		new.delivered_on is distinct from old.delivered_on) then
		raise exception 'a receiver can only mark a lot received' using errcode = '42501';
	end if;
	return new;
end $$;
create trigger lot_receiver_columns before update on lot for each row execute function app.receiver_columns();
