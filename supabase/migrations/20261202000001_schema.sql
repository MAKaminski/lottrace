-- Lottrace schema (BUILD.md "Tables"). Every row carries org_id except the global `rule` table.
-- Natural keys are scoped to the organization: composite (org_id, key) primary keys, and every
-- foreign key includes org_id, so a row can never point into another organization.

create extension if not exists pgcrypto;

create table org (
	id uuid primary key default gen_random_uuid(),
	name text not null,
	is_demo boolean not null default false
);

create table member (
	user_id uuid primary key references auth.users (id) on delete cascade,
	org_id uuid not null references org (id) on delete cascade,
	role text not null check (role in ('admin', 'quality', 'buyer', 'receiver', 'viewer', 'demo'))
);
create index member_org on member (org_id);

create table supplier (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	name text not null,
	contact_email text,
	primary key (org_id, id),
	unique (org_id, name)
);

create table part (
	part_no text not null,
	org_id uuid not null references org (id) on delete cascade,
	description text not null default '',
	primary key (org_id, part_no)
);

create table lot (
	lot_id text not null,
	org_id uuid not null references org (id) on delete cascade,
	part_no text not null,
	supplier_id text not null,
	material_class text not null check (material_class in ('ndfeb_magnet', 'smco_magnet', 'tantalum', 'tungsten', 'copper_wire', 'aluminum', 'bearing', 'pcb', 'other')),
	quantity integer not null check (quantity > 0),
	po_number text not null,
	origin_country text check (origin_country ~ '^[A-Z]{2}$'),
	state text not null default 'received' check (state in ('received', 'extracted', 'compliant', 'needs_evidence', 'blocked', 'packed')),
	delivered_on date not null default '2027-01-01',
	received_on date,
	primary key (org_id, lot_id),
	foreign key (org_id, part_no) references part (org_id, part_no),
	foreign key (org_id, supplier_id) references supplier (org_id, id)
);
create index lot_po on lot (org_id, po_number);

create table origin_doc (
	doc_ref text not null,
	org_id uuid not null references org (id) on delete cascade,
	lot_id text,
	filename text not null,
	storage_path text not null,
	sha256 text not null,
	kind text check (kind in ('coc', 'mill_cert', 'letter', 'declaration', 'invoice', 'packing_list', 'other')),
	uploaded_at timestamptz not null default now(),
	primary key (org_id, doc_ref),
	foreign key (org_id, lot_id) references lot (org_id, lot_id)
);

create table extraction (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	doc_ref text not null,
	origin_country text check (origin_country ~ '^[A-Z]{2}$'),
	step_certified text,
	upstream_stated boolean not null default false,
	scope text check (scope in ('lot_specific', 'blanket')),
	clause_named text,
	hedge_words text[] not null default '{}',
	signed boolean not null default false,
	dated text,
	confidence numeric(4, 3) not null default 0 check (confidence between 0 and 1),
	evidence_span text,
	page integer,
	prompt_version text not null,
	status text not null check (status in ('proposed', 'confirmed', 'not_origin', 'failed')),
	scanned boolean not null default false,
	reviewed_by uuid,
	reviewed_at timestamptz,
	cache_key text,
	created_at timestamptz not null default now(),
	primary key (org_id, id),
	foreign key (org_id, doc_ref) references origin_doc (org_id, doc_ref)
);
create index extraction_doc on extraction (org_id, doc_ref);
create index extraction_cache on extraction (cache_key);

create table rule (
	rule_id text not null,
	ruleset_version text not null,
	source_clause text not null,
	effective_from date,
	applies_to text not null,
	status text not null check (status in ('in_force', 'pending')),
	summary text not null default '',
	primary key (rule_id, ruleset_version)
);

create table finding (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	lot_id text not null,
	rule_id text not null,
	ruleset_version text not null,
	result text not null check (result in ('pass', 'gap', 'block', 'not_applicable')),
	detail text not null,
	created_at timestamptz not null default now(),
	primary key (org_id, id),
	foreign key (org_id, lot_id) references lot (org_id, lot_id) on delete cascade,
	foreign key (rule_id, ruleset_version) references rule (rule_id, ruleset_version)
);
create index finding_lot on finding (org_id, lot_id);

create table request (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	lot_id text not null,
	supplier_id text not null,
	asks_for text not null,
	body text not null,
	state text not null default 'draft' check (state in ('draft', 'approved', 'sent', 'reminded', 'answered')),
	approved_by uuid,
	approved_at timestamptz,
	sent_at timestamptz,
	answer_token_hash text unique,
	answer_expires_at timestamptz,
	answered_doc_ref text,
	created_at timestamptz not null default now(),
	primary key (org_id, id),
	foreign key (org_id, lot_id) references lot (org_id, lot_id),
	foreign key (org_id, supplier_id) references supplier (org_id, id),
	foreign key (org_id, answered_doc_ref) references origin_doc (org_id, doc_ref)
);

create table evidence_pack (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	po_number text,
	build_id text,
	pdf_path text not null,
	json_path text not null,
	xlsx_path text not null,
	ruleset_version text not null,
	built_by uuid,
	built_at timestamptz not null default now(),
	primary key (org_id, id),
	check ((po_number is null) <> (build_id is null))
);

create table pack_lot (
	org_id uuid not null references org (id) on delete cascade,
	pack_id text not null,
	lot_id text not null,
	primary key (org_id, pack_id, lot_id),
	foreign key (org_id, pack_id) references evidence_pack (org_id, id) on delete cascade,
	foreign key (org_id, lot_id) references lot (org_id, lot_id)
);

create table site (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	supplier_id text,
	name text not null,
	city text not null default '',
	country text not null check (country ~ '^[A-Z]{2}$'),
	lat double precision not null,
	lon double precision not null,
	is_own boolean not null default false,
	primary key (org_id, id),
	foreign key (org_id, supplier_id) references supplier (org_id, id)
);

create table lot_step (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	lot_id text not null,
	seq integer not null,
	step text not null check (step in ('mined', 'refined', 'separated', 'melted', 'produced', 'shipped_from')),
	site_id text,
	country text check (country ~ '^[A-Z]{2}$'),
	place text,
	stated boolean not null,
	extraction_id text,
	primary key (org_id, id),
	foreign key (org_id, lot_id) references lot (org_id, lot_id) on delete cascade,
	foreign key (org_id, site_id) references site (org_id, id),
	foreign key (org_id, extraction_id) references extraction (org_id, id),
	check (stated or (country is null and site_id is null and place is null))
);
create index lot_step_lot on lot_step (org_id, lot_id);

create table api_key (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	name text not null,
	key_hash text not null unique,
	created_by uuid,
	created_at timestamptz not null default now(),
	last_used_at timestamptz,
	revoked_at timestamptz,
	primary key (org_id, id)
);

create table build (
	id text not null default gen_random_uuid()::text,
	org_id uuid not null references org (id) on delete cascade,
	build_no text not null,
	part_no text not null,
	quantity integer not null check (quantity > 0),
	customer_order text not null,
	delivered_on date not null,
	primary key (org_id, id),
	unique (org_id, build_no),
	foreign key (org_id, part_no) references part (org_id, part_no)
);

alter table evidence_pack add foreign key (org_id, build_id) references build (org_id, id);

create table build_lot (
	org_id uuid not null references org (id) on delete cascade,
	build_id text not null,
	lot_id text not null,
	primary key (org_id, build_id, lot_id),
	foreign key (org_id, build_id) references build (org_id, id) on delete cascade,
	foreign key (org_id, lot_id) references lot (org_id, lot_id)
);

create table activity (
	id bigint generated always as identity,
	org_id uuid not null references org (id) on delete cascade,
	at timestamptz not null default now(),
	actor_kind text not null check (actor_kind in ('agent', 'rules', 'person', 'supplier', 'system')),
	actor_id text,
	action text not null,
	object_ref text not null,
	ruleset_version text,
	detail text,
	primary key (org_id, id)
);
create index activity_at on activity (org_id, at desc);

-- Append-only: no one updates or deletes activity, the service role included.
create function activity_append_only() returns trigger language plpgsql as $$
begin
	raise exception 'activity is append-only';
end $$;
create trigger activity_no_update before update or delete on activity for each row execute function activity_append_only();
