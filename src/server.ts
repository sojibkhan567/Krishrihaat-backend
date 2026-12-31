// src/server.ts — unchanged from the previous version
import { app } from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { ensureCropIndexes } from "./modules/crop/crop.service.js";
import { ensureBatchIndexes } from "./modules/batch/batch.service.js";
import { ensureOrderIndexes } from "./modules/order/order.service.js";
import { ensurePaymentIndexes } from "./modules/payment/payment.service.js";

async function bootstrap() {
  await connectDB();
  await Promise.all([
    ensureCropIndexes(),
    ensureBatchIndexes(),
    ensureOrderIndexes(),
    ensurePaymentIndexes(),
  ]);
  app.listen(env.port, () =>
    console.log(`🚀 KrishiHaat API running on port ${env.port}`),
  );
}

bootstrap();
