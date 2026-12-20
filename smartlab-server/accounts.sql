-- Staff can attach both university identifiers after email verification.
alter table users drop constraint users_check;
alter table users add constraint account_fields check (
  (role='ASSISTANT' and password is not null) or
  (role='STUDENT' and (
    ("fileNumber" is not null and "idNumber" is not null) or
    ("fileNumber" is null and "idNumber" is null and password is not null)
  ))
);
-- Preserve the string fields in the mobile project and loan responses.
create or replace view students as
select id,"fullName",email,coalesce("fileNumber",'') as "fileNumber",
  coalesce("idNumber",'') as "idNumber" from users where role='STUDENT';

create table account_requests (
  email text not null, purpose text not null check(purpose in ('register','reset')),
  full_name text, digest text not null, issued timestamptz not null default now(),
  attempts int not null default 0, primary key(email,purpose)
);
update smartlab_version set version=2;
