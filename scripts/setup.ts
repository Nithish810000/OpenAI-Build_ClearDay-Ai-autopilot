import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env.local")) console.log("Existing .env.local preserved.");
else { writeFileSync(".env.local", `BETTER_AUTH_URL=http://localhost:3000\nBETTER_AUTH_SECRET=${randomBytes(48).toString("base64url")}\nDATABASE_PATH=./data/clearday.sqlite\n`, {flag:"wx",mode:0o600}); console.log("Created local configuration with a random secret. No AI key needed for text demo."); }
