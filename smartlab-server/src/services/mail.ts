import nodemailer from "nodemailer";
import type { Database } from "../db/db.ts";
export type SendMail = (
  to: string,
  subject: string,
  text: string,
) => Promise<unknown>;

export function mailer(env: NodeJS.ProcessEnv): SendMail {
  if (env.MAIL_MODE === "console" && env.NODE_ENV !== "production")
    return async (to, subject, text) =>
      console.log("[local mail]", to, subject, text);
  if (!env.SMTP_URL || !env.MAIL_FROM)
    throw Error(
      "Configure SMTP_URL and MAIL_FROM or explicitly enable local console mail.",
    );
  if (env.NODE_ENV === "production") {
    const url = new URL(env.SMTP_URL);
    if (
      url.protocol !== "smtps:" &&
      !(
        url.protocol === "smtp:" &&
        url.searchParams.get("requireTLS") === "true"
      )
    )
      throw Error("Use smtps:// or smtp:// with requireTLS=true");
    if (
      url.searchParams.has("ignoreTLS") ||
      url.searchParams.has("opportunisticTLS") ||
      url.searchParams.has("tls.rejectUnauthorized")
    )
      throw Error("Remove insecure SMTP overrides");
  }
  const transport = nodemailer.createTransport(env.SMTP_URL, {
    from: env.MAIL_FROM,
  });
  return (to, subject, text) =>
    transport.sendMail({ to, subject: "SmartLab | " + subject, text });
}

// Lease before delivery so an SMTP timeout never holds a counter transaction open.
export async function deliver(db: Database, send: SendMail) {
  for (let i = 0; i < 100; i++) {
    const row = await db.run((q) =>
      q.one<{
        email: string;
        subject: string;
        body: string;
        id: string;
      }>(`with next as (
      select m.id,s.email from mail m join loans l on l.id=m.loan join students s on s.id=l.borrower
      where scheduled<=now() and not cancelled and sent is null
      and (not deadline or (l."closedAt" is null and (subject='Loan overdue' or l."dueAt">now())))
      order by scheduled,m.id limit 1 for update of m skip locked)
      update mail m set scheduled=now()+interval '5 minutes',attempts=attempts+1
      from next where m.id=next.id returning m.*,next.email`),
    );
    if (!row) break;
    try {
      await send(row.email, row.subject, row.body);
    } catch {
      console.error("Mail delivery failed, retry scheduled", row.id);
      continue;
    }
    await db.run((q) =>
      q.one("update mail set sent=now() where id=$1", row.id),
    );
  }
}
