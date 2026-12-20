import type { Route, Context } from "../http/route.ts";
import { z } from "zod";
import { check, field, date, qty, staff, student } from "../http/common.ts";

const checkout = z.strictObject({
  studentId: field,
  dueAt: date,
  checkoutStartedAt: date.optional(),
  lines: z
    .array(
      z.union([
        z.strictObject({ itemId: field }),
        z.strictObject({ itemTypeId: field, qty }),
      ]),
    )
    .min(1)
    .max(500),
});
const returned = z.strictObject({
  lines: z
    .array(
      z.strictObject({
        lineId: field,
        returnedQty: qty,
        condition: z.enum(["GOOD", "DAMAGED"]),
        note: z.string().trim().max(500).optional(),
      }),
    )
    .min(1)
    .max(500),
});
const details = "select * from loan_details where id=$1";

type Loan = {
  status: string;
  lines: {
    id: string;
    qty: number;
    returnedQty: number;
    itemId: string | null;
    itemTypeId: string;
    assetTag: string | null;
    name: string;
  }[];
};
async function create({ one, body, user }: Context) {
  const input = checkout.parse(body);
  check(Date.parse(input.dueAt) > Date.now(), "VALIDATION_ERROR", 400, {
    field: "dueAt",
  });
  check(
    await one(
      `select id from students where id=$1 and "fileNumber"<>''`,
      input.studentId,
    ),
    "STUDENT_NOT_FOUND",
    404,
  );
  check(
    !(await one(
      'select id from loans where borrower=$1 and "closedAt" is null',
      input.studentId,
    )),
    "STUDENT_HAS_OPEN_LOAN",
    409,
  );
  const created = await one<{ id: string }>(
    `insert into loans(borrower,staff,started,"dueAt") values($1,$2,$3,$4) returning id`,
    input.studentId,
    user.id,
    input.checkoutStartedAt ?? null,
    input.dueAt,
  );
  if (!created) throw Error("Insert failed");
  const { id } = created;
  for (const line of input.lines) {
    let type: string;
    if ("itemId" in line) {
      const item = await one<{
        status: string;
        assetTag: string;
        itemTypeId: string;
        id: string;
      }>("select * from items where id=$1", line.itemId);
      check(item, "ITEM_NOT_FOUND", 404);
      check(item.status === "AVAILABLE", "ITEM_NOT_AVAILABLE", 409, {
        assetTag: item.assetTag,
      });
      type = item.itemTypeId;
      await one("update items set status='ON_LOAN' where id=$1", item.id);
    } else {
      type = line.itemTypeId;
      const taken = await one(
        "update types set stock=stock-$2 where id=$1 and not tracked and stock>=$2 returning id",
        type,
        line.qty,
      );
      check(taken, "INSUFFICIENT_STOCK", 409, { itemTypeId: type });
    }
    await one(
      'insert into lines(loan,"itemTypeId","itemId",qty) values($1,$2,$3,$4)',
      id,
      type,
      "itemId" in line ? line.itemId : null,
      "qty" in line ? line.qty : 1,
    );
  }
  const loan = await one<Loan>(details, id);
  if (!loan) throw Error("Missing loan");
  const summary = loan.lines
    .map((l) => l.qty + " x " + (l.assetTag ?? l.name))
    .join("\n");
  await one(
    `insert into mail(loan,subject,body) values($1,'Checkout confirmed',$2)`,
    id,
    summary + "\nDue " + input.dueAt,
  );
  await one(
    `insert into mail(loan,subject,body,scheduled,deadline)
    select id,'Loan due in 24 hours',$2,"dueAt"-interval '24 hours',true from loans
    where id=$1 and "dueAt">now()+interval '24 hours'
    union all select id,'Loan overdue',$2,"dueAt",true from loans where id=$1`,
    id,
    "Due " + input.dueAt,
  );
  return loan;
}

async function receive({ one, params: { id }, body, user }: Context) {
  const { lines } = returned.parse(body);
  check(new Set(lines.map((l) => l.lineId)).size === lines.length);
  const loan = await one<Loan>(details, id);
  check(loan?.status === "OPEN");
  const receipt = [];
  for (const r of lines) {
    const line = loan.lines.find((l) => l.id === r.lineId);
    check(line, "ITEM_NOT_IN_LOAN");
    check(r.returnedQty <= line.qty - line.returnedQty);
    const good = r.condition === "GOOD";
    const note = (!good && r.note) || null;
    await one(
      `insert into returns(line,staff,qty,condition,note) values($1,$2,$3,$4,$5)`,
      line.id,
      user.id,
      r.returnedQty,
      r.condition,
      note,
    );
    await one(
      `update lines set "returnedQty"="returnedQty"+$2,
      condition=case when condition='DAMAGED' then condition else $3 end,
      note=nullif(concat_ws('; ',note,$4::text),'') where id=$1`,
      line.id,
      r.returnedQty,
      r.condition,
      note,
    );
    if (line.itemId)
      await one(
        "update items set status=$2 where id=$1",
        line.itemId,
        good ? "AVAILABLE" : "DAMAGED",
      );
    else if (good)
      await one(
        "update types set stock=stock+$2 where id=$1",
        line.itemTypeId,
        r.returnedQty,
      );
    receipt.push(
      r.returnedQty +
        " x " +
        (line.assetTag ?? line.name) +
        " (" +
        r.condition +
        ")",
    );
  }
  const closed = !!(await one(
    `update loans set "closedAt"=now() where id=$1 and not exists
    (select 1 from lines where loan=$1 and qty>"returnedQty") returning id`,
    id,
  ));
  if (closed)
    await one(
      "update mail set cancelled=true where loan=$1 and deadline and sent is null",
      id,
    );
  await one(
    `insert into mail(loan,subject,body) values($1,'Return confirmed',$2)`,
    id,
    receipt.join("\n") +
      (closed ? "\nLoan closed." : "\nSome items are still outstanding."),
  );
  return { closed, loan: await one(details, id) };
}

export function loans(route: Route) {
  route("POST", "/loans", staff, create, true);
  route("POST", "/loans/:id/returns", staff, receive, true);
  route("GET", "/me/loans", student, ({ all, user }) =>
    all(
      `select * from loan_details where student->>'id'=$1 order by "createdAt" desc`,
      user.id,
    ),
  );
  route("GET", "/loans", staff, ({ all, query }) => {
    const { status, overdue } = z
      .object({
        status: z.enum(["OPEN", "CLOSED", "ALL"]).default("OPEN"),
        overdue: z.enum(["true", "false"]).optional(),
      })
      .parse(query);
    return all(
      `select * from loan_details where ($1='ALL' or status=$1)
      and (not $2::boolean or (status='OPEN' and "dueAt"<now())) order by "dueAt"`,
      status,
      overdue === "true",
    );
  });
  route("GET", "/returns", staff, ({ all }) =>
    all(`select r.*,x.loan,t.name,i."assetTag" from returns r
    join lines x on x.id=r.line join types t on t.id=x."itemTypeId" left join items i on i.id=x."itemId" order by at desc`),
  );
}
