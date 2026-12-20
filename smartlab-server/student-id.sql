-- Earlier registration codes have no ID. Password recovery codes remain valid.
delete from account_requests where purpose='register';
alter table account_requests add column student_id text;
alter table account_requests add constraint registration_id check (
  purpose <> 'register' or (student_id is not null and student_id ~ '^[A-Z]{3}/[0-9]{4}/[0-9]{2}$')
);
-- Existing password accounts without identifiers remain eligible for staff enrollment.
alter table users drop constraint account_fields;
alter table users add constraint account_fields check (
  (role='ASSISTANT' and password is not null) or
  (role='STUDENT' and (
    ("fileNumber" is not null and "idNumber" is not null) or
    ("fileNumber" is null and password is not null and
      ("idNumber" is null or "idNumber" ~ '^[A-Z]{3}/[0-9]{4}/[0-9]{2}$'))
  ))
);
update smartlab_version set version=3;
