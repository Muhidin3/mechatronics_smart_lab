import type { Route } from "../http/route.ts";
import { z } from "zod";
import { staff, date } from "../http/common.ts";
export function metrics(route: Route) {
  route("POST", "/scan-events", staff, async ({ one, user, body }) => {
    const { events } = z
      .strictObject({
        events: z
          .array(
            z.strictObject({
              at: date,
              source: z.enum(["manual", "camera"]),
              kind: z.enum(["student", "item", "unknown"]),
              screen: z.enum([
                "checkout-student",
                "checkout-item",
                "return-student",
                "return-item",
                "register",
              ]),
            }),
          )
          .max(2000),
      })
      .parse(body);
    await one(
      `insert into scans select $1,x.* from jsonb_to_recordset($2::jsonb)
      as x(at timestamptz,screen text,source text,kind text)`,
      user.id,
      JSON.stringify(events),
    );
    return { ok: true };
  });
  route("GET", "/metrics", staff, ({ one }) =>
    one(`select count(*)::int scans,
    count(*) filter(where source='camera' and kind!='unknown')::int as "cameraReads",
    (select avg(extract(epoch from "createdAt"-started))::float from loans where started<="createdAt") as "averageCheckoutSeconds"
    from scans`),
  );
}
