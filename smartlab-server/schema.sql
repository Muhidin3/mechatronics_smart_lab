create table users (
 id text primary key default gen_random_uuid()::text,
 "fullName" text not null, email text unique not null,
 role text not null check(role in ('STUDENT','ASSISTANT')),
 "fileNumber" text unique, "idNumber" text unique, password text,
 check(case when role='STUDENT' then "fileNumber" is not null and "idNumber" is not null and password is null
 else password is not null end)
);
create view students as select id,"fullName",email,"fileNumber","idNumber" from users where role='STUDENT';
create table sessions (
 access_hash text primary key, refresh_hash text unique not null,
 owner text references users not null, expires timestamptz not null, refresh_until timestamptz not null
);
create table codes (
 owner text primary key references users, digest text not null, attempts int default 0,
 issued timestamptz default now()
);
create table types (
 id text primary key default gen_random_uuid()::text, name text unique not null,
 category text not null, tracked boolean not null, stock int not null check(stock>=0 and (not tracked or stock=0))
);
create table items (
 id text primary key default gen_random_uuid()::text, "itemTypeId" text not null references types,
 "assetTag" text unique not null, status text not null default 'AVAILABLE'
 check(status in ('AVAILABLE','ON_LOAN','DAMAGED','RETIRED'))
);
create index on items("itemTypeId");
create table loans (
 id text primary key default gen_random_uuid()::text, borrower text not null references users,
 staff text not null references users, started timestamptz,
 "createdAt" timestamptz default now(), "dueAt" timestamptz not null, "closedAt" timestamptz
);
create unique index single_open on loans(borrower) where "closedAt" is null;
create table lines (
 id text primary key default gen_random_uuid()::text, loan text not null references loans,
 "itemTypeId" text not null references types, "itemId" text references items,
 qty int not null check(qty>0 and ("itemId" is null or qty=1)),
 "returnedQty" int not null default 0 check("returnedQty" between 0 and qty),
 condition text check(condition in ('GOOD','DAMAGED')), note text
);
create index on lines(loan);
create unique index single_unit on lines("itemId") where "returnedQty"<qty;
create table returns (
 line text references lines not null, staff text references users not null, at timestamptz default now(),
 qty int not null check(qty>0), condition text not null, note text
);
create view catalog as
 select t.id,name,category,tracked,
 case when tracked then coalesce(u.available,0) else stock end::int as "availableQty",
 case when tracked then coalesce(u.total,0) else stock+coalesce(l.outstanding,0) end::int as "totalQty"
 from types t left join (
 select "itemTypeId",count(*) filter(where status='AVAILABLE') available,
 count(*) filter(where status!='RETIRED') total from items group by 1
 ) u on t.id=u."itemTypeId"
 left join (select "itemTypeId",sum(qty-"returnedQty") outstanding from lines where qty>"returnedQty" group by 1) l
 on t.id=l."itemTypeId";
create view loan_details as
 select l.id,to_jsonb(s) student,l."createdAt",l."dueAt",l."closedAt",
 case when l."closedAt" is null then 'OPEN' else 'CLOSED' end status,
 (select jsonb_agg((to_jsonb(x)-'loan') || jsonb_build_object('name',t.name,'assetTag',i."assetTag") order by x.id)
 from lines x join types t on t.id=x."itemTypeId" left join items i on i.id=x."itemId" where x.loan=l.id) lines
 from loans l join students s on s.id=l.borrower;
create table projects (
 id text primary key default gen_random_uuid()::text, owner text not null references users,
 title text not null, members jsonb not null, items jsonb not null, note jsonb not null,
 "createdAt" timestamptz default now(), status text default 'PENDING' check(status in ('PENDING','APPROVED','DECLINED')),
 reviewer text references users, reviewed timestamptz, feedback text default ''
);
create view project_details as select p.id,to_jsonb(s) student,title,members,items,note-'base64' note,
 "createdAt",status,feedback from projects p join students s on s.id=p.owner;
create table retries (
 actor text references users, key text, fingerprint text not null, result jsonb not null, primary key(actor,key)
);
create table scans (staff text references users, at timestamptz, screen text, source text, kind text);
create table mail (
 id bigint generated always as identity primary key, loan text references loans,
 subject text not null, body text not null, scheduled timestamptz not null default now(),
 deadline boolean default false, sent timestamptz, cancelled boolean default false, attempts int default 0
);
create index on mail(scheduled) where sent is null and not cancelled;

