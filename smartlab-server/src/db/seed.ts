import { database } from "../db/db.ts";
import { hashPassword } from "../security/credentials.ts";
import { email } from "../http/common.ts";
import { z } from "zod";

const env = process.env;
const demo = process.argv.includes("--demo");
if (env.NODE_ENV === "production" && (demo || !env.DATABASE_URL))
  throw Error("Production requires PostgreSQL and forbids demo data");
const login = email.parse(env.STAFF_EMAIL);
const password = await hashPassword(
  z
    .string()
    .min(12)
    .max(256)
    .refine((v) => !!v.trim())
    .parse(env.STAFF_PASSWORD),
);
const db = await database(env.DATABASE_URL);
try {
  await db.run(async ({ one }) => {
    await one(
      `insert into users(email,"fullName",role,password) values($1,$2,'ASSISTANT',$3)
      on conflict(email) do nothing`,
      login,
      env.STAFF_NAME || "Lab Assistant",
      password,
    );
    if (!demo) return;
    await one(`insert into users(email,"fullName",role,"fileNumber","idNumber")
      values ('abebe.kebede@aau.edu.et','Abebe Kebede','STUDENT','UGR/1234/15','UGR/1234/15') on conflict do nothing`);
    const entries: [string, string, number, string?][] = [
      ["Arduino Uno R3", "Microcontrollers", 5, "ARD"],
      ["ESP32 DevKit V1", "Microcontrollers", 4, "ESP32"],
      ["Ultrasonic sensor HC-SR04", "Sensors", 3, "US"],
      ["Digital multimeter", "Instruments", 2, "MM"],
      ["LED 5 mm red", "Components", 100],
      ["Breadboard 830 points", "Wiring", 15],
      ["Jumper wires M-M (pack of 10)", "Wiring", 40],
      ["Push button", "Components", 50],
      ["Resistor 220 ohm (pack of 10)", "Components", 30],
    ];
    for (const [name, category, count, prefix] of entries) {
      const t = await one(
        `insert into types(name,category,tracked,stock) values($1,$2,$3,$4)
        on conflict do nothing returning id`,
        name,
        category,
        !!prefix,
        prefix ? 0 : count,
      );
      if (t && prefix)
        for (let i = 1; i <= count; i++)
          await one(
            'insert into items("itemTypeId","assetTag") values($1,$2)',
            t.id,
            prefix + "-" + String(i).padStart(4, "0"),
          );
    }
  }, true);
  console.log("Seed complete. Existing accounts were left unchanged.");
} finally {
  await db.close();
}
