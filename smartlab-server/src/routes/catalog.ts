import type { Route } from "../http/route.ts";
import { z } from "zod";
import { check, field, staff } from "../http/common.ts";

const stock = z.int().min(0).max(100000000);
const categoryFields = { name: field, category: field };

export function catalog(route: Route) {
  route("GET", "/item-types", null, ({ all, query }) => {
    const { search, category } = z
      .object({
        search: z.string().max(200).default(""),
        category: z.string().max(120).default(""),
      })
      .parse(query);
    return all(
      `select * from catalog where ($1='' or category=$1)
      and position(lower($2) in lower(name))>0 order by category,name`,
      category,
      search.trim(),
    );
  });
  route(
    "GET",
    "/item-types/:id",
    null,
    async ({ all, one, user, params: { id } }) => {
      const type = await one("select * from catalog where id=$1", id);
      check(type, "ITEM_NOT_FOUND", 404);
      const units = await all(
        `select id,"assetTag",status from items where "itemTypeId"=$1 and status<>'RETIRED' order by "assetTag"`,
        id,
      );
      const holders =
        user.role !== staff
          ? []
          : await all(
              `select l.id as "loanId",s."fullName",s."fileNumber",i."assetTag",
      x.qty-x."returnedQty" qty,l."dueAt" from lines x join loans l on x.loan=l.id
      join students s on s.id=l.borrower left join items i on i.id=x."itemId"
      where x."itemTypeId"=$1 and x.qty>x."returnedQty"`,
              id,
            );
      return { ...type, units, holders };
    },
  );
  route("GET", "/items/by-tag/:tag", staff, async ({ params, one }) => {
    const item = await one(
      `select i.*,t.name as "typeName" from items i join types t on i."itemTypeId"=t.id
      where "assetTag"=$1`,
      params.tag.trim().toUpperCase(),
    );
    check(item, "ITEM_NOT_FOUND", 404);
    return item;
  });
  route("POST", "/item-types", staff, async ({ one, body }) => {
    const t = z
      .strictObject({
        ...categoryFields,
        tracked: z.boolean(),
        stock: stock.default(0),
      })
      .parse(body);
    check(!t.tracked || !t.stock);
    return one(
      "insert into types(name,category,tracked,stock) values($1,$2,$3,$4) returning *",
      t.name,
      t.category,
      t.tracked,
      t.stock,
    );
  });
  route(
    "PATCH",
    "/item-types/:id",
    staff,
    async ({ one, body, params: { id } }) => {
      const t = z
        .strictObject({ ...categoryFields, stock })
        .partial()
        .parse(body);
      const result = await one(
        `update types set name=coalesce($2,name),category=coalesce($3,category),stock=coalesce($4,stock)
      where id=$1 and (not tracked or $4::int is null) returning *`,
        id,
        t.name ?? null,
        t.category ?? null,
        t.stock ?? null,
      );
      check(result);
      return result;
    },
  );
  route("POST", "/items", staff, async ({ one, body }) => {
    const t = z
      .strictObject({
        assetTag: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9_-]{1,80}$/),
        itemTypeId: field,
      })
      .parse(body);
    const item = await one(
      `insert into items("assetTag","itemTypeId") select $1,id from types where id=$2 and tracked returning *`,
      t.assetTag,
      t.itemTypeId,
    );
    check(item);
    return item;
  });
  route("PATCH", "/items/:id", staff, async ({ one, body, params }) => {
    const { status } = z
      .strictObject({ status: z.enum(["AVAILABLE", "DAMAGED", "RETIRED"]) })
      .parse(body);
    const item = await one(
      "update items set status=$2 where id=$1 and status!='ON_LOAN' returning *",
      params.id,
      status,
    );
    check(item, "ITEM_NOT_AVAILABLE", 409);
    return item;
  });
}
