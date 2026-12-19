// src/server.ts
import { app } from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { ensureCropIndexes } from "./modules/crop/crop.service.js";

async function bootstrap() {
  await connectDB();
  await Promise.all([ensureCropIndexes()]);
  app.listen(env.port, () => {
    console.log(`🚀 KrishiHaat API running on port ${env.port}`);
  });
}

bootstrap();
