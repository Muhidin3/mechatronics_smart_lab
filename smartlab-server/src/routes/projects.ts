import type { Route, Context } from "../http/route.ts";
import { z } from "zod";
import { field, qty, check, staff, student } from "../http/common.ts";

const input = z.strictObject({
  title: field,
  members: z.array(z.string().trim().min(1).max(100)).min(1).max(200),
  items: z
    .array(z.strictObject({ itemTypeId: field, qty }))
    .min(1)
    .max(500),
  note: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("text"),
      text: z.string().trim().min(1).max(6000),
    }),
    z.strictObject({
      kind: z.literal("pdf"),
      name: z.string().trim().min(1).max(255),
      base64: z.string().max(2796204).startsWith("JVBERi0"),
    }),
  ]),
});
const details = "select * from project_details where id=$1";
async function available(
  one: Context["one"],
  items: z.infer<typeof input>["items"],
) {
  const result = [];
  for (const line of items) {
    const t = await one<{ availableQty: number; name: string }>(
      "select * from catalog where id=$1",
      line.itemTypeId,
    );
    check(t && line.qty <= t.availableQty, "INSUFFICIENT_STOCK", 409);
    result.push({ ...line, name: t.name });
  }
  return result;
}
export function projects(route: Route) {
  route("GET", "/projects", null, ({ user, all }) =>
    all(
      `select * from project_details
    where $1::boolean or student->>'id'=$2 order by "createdAt" desc`,
      user.role === staff,
      user.id,
    ),
  );
  route("GET", "/projects/:id/note", null, async ({ user, params, one }) => {
    const p = await one(
      "select note from projects where id=$1 and ($2::boolean or owner=$3)",
      params.id,
      user.role === staff,
      user.id,
    );
    check(p, "FORBIDDEN", 403);
    return p.note;
  });
  route(
    "POST",
    "/projects",
    student,
    async ({ user, body, one }) => {
      const p = input.parse(body);
      check(
        new Set(p.members.map((m) => m.toLowerCase())).size ===
          p.members.length,
      );
      check(
        new Set(p.items.map((l) => l.itemTypeId.toLowerCase())).size ===
          p.items.length,
      );
      if (p.note.kind === "pdf") {
        const bytes = Buffer.from(p.note.base64, "base64");
        check(
          bytes.length <= 2097152 &&
            bytes.toString("base64") === p.note.base64 &&
            bytes.subarray(0, 5).toString() === "%PDF-",
        );
      }
      const items = await available(one, p.items);
      const created = await one<{ id: string }>(
        `insert into projects(owner,title,members,items,note) values($1,$2,$3,$4,$5) returning id`,
        user.id,
        p.title,
        JSON.stringify(p.members),
        JSON.stringify(items),
        JSON.stringify(p.note),
      );
      if (!created) throw Error("Insert failed");
      const { id } = created;
      return one(details, id);
    },
    true,
  );
  route(
    "POST",
    "/projects/:id/review",
    staff,
    async ({ params: { id }, user, one, body }) => {
      const d = z
        .strictObject({
          status: z.enum(["APPROVED", "DECLINED"]),
          feedback: z.string().trim().max(500),
        })
        .parse(body);
      const project = await one<{ items: z.infer<typeof input>["items"] }>(
        "select items from projects where id=$1 and status='PENDING'",
        id,
      );
      check(project, "VALIDATION_ERROR", 409);
      if (d.status === "APPROVED") await available(one, project.items);
      await one(
        "update projects set status=$2,feedback=$3,reviewer=$4,reviewed=now() where id=$1",
        id,
        d.status,
        d.feedback,
        user.id,
      );
      return one(details, id);
    },
  );
}
