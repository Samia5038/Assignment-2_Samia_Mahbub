import app from "./app";
import { initDb } from "./config/db";
import { env } from "./config/env";

async function start() {
  await initDb(); // creates the tables if they do not exist
  app.listen(env.PORT, () => {
    console.log(`EventHive API listening on port ${env.PORT}`);
  });
}

start().catch((error) => {
  console.error("Could not start server:", error);
  process.exit(1);
});
