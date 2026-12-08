import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) throw new Error("Set a random BETTER_AUTH_SECRET (32+ characters) in .env.local first.");
const { auth } = await import("../lib/auth");
const { getMigrations } = await import("better-auth/db/migration");
const { runMigrations } = await getMigrations(auth.options);
await runMigrations();
console.log("Authentication and application schema ready.");
process.exit(0);
