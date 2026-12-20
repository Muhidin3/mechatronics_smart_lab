import type { Route } from "../http/route.ts";
import { z } from "zod";
import { check, field, staff, email } from "../http/common.ts";
export function students(route: Route) {
  route("POST", "/students", staff, async ({ body, one }) => {
    const s = z
      .strictObject({
        email,
        fileNumber: field,
        idNumber: field,
        fullName: field,
      })
      .parse(body);
    check(s.email.endsWith("@aau.edu.et"), "VALIDATION_ERROR", 400, {
      field: "email",
    });
    const row = await one(
      `insert into users(email,"fileNumber","idNumber","fullName",role)
      values ($1,$2,$3,$4,'STUDENT') on conflict(email) do update
      set "fileNumber"=excluded."fileNumber","idNumber"=excluded."idNumber","fullName"=excluded."fullName"
      where users.role='STUDENT' and users."fileNumber" is null returning id`,
      s.email,
      s.fileNumber.toUpperCase(),
      s.idNumber.toUpperCase(),
      s.fullName,
    ).catch((err) => {
      if (err.code === "23505") return null;
      throw err;
    });
    check(row, "STUDENT_ALREADY_REGISTERED", 409);
    return one("select * from students where id=$1", row.id);
  });
  route("GET", "/students/by-file/:file", staff, async ({ params, one }) => {
    const student = await one(
      'select * from students where "fileNumber"=$1',
      params.file.trim().toUpperCase(),
    );
    check(student, "STUDENT_NOT_FOUND", 404);
    const openLoan = await one(
      `select * from loan_details where student->>'id'=$1 and status='OPEN'`,
      student.id,
    );
    return { student, openLoan: openLoan ?? null, canBorrow: !openLoan };
  });
}
