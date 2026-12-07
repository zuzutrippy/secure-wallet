// src/lib/server/handlers/index.ts
//
// Barrel import — triggers handler registration on first load.
// Import this file from any service that uses emit().
// Registration order = execution order:
//   1. Balance (critical — can throw)
//   2. Domain (child record updates)
//   3. Audit (log + notification)
//   4. Email (fire-and-forget)

import './balanceHandler';
import './domainHandler';
import './auditHandler';
import './emailHandler';
