import { Router } from "express";
import { isAuthenticated } from "../../utils/middlewares/session.middleware";
import { validate } from "../../utils/middlewares/validation.middleware";
import { requireOwnerForQuery, requireRole } from "../../utils/middlewares/membership.middleware";
import { confirmDTO, staffHistoryQueryDTO, staffRequestParamsDTO } from "./staff/staff.dto";
import { operators } from "./operators/operators.controller";
import { confirm, history, queue, reject } from "./staff/staff.controller";
import { mine, visit, walletAdded } from "./venues.controller";
import { venueIdDTO, visitQueryDTO } from "./venues.dto";

const router = Router();

// Ordine deciso: autenticazione -> ruolo -> validazione params -> validazione body -> controller.
router.get("/mine", isAuthenticated, mine);

router.post("/:venueId/visit", isAuthenticated, validate(venueIdDTO, "params"), validate(visitQueryDTO, "query"), visit);

router.post("/:venueId/card/wallet-added", isAuthenticated, validate(venueIdDTO, "params"), walletAdded);

// --- staff: solo owner/staff del locale, mai ruoli presi da body o sessione ---
router.get("/:venueId/requests", isAuthenticated, requireRole("owner", "staff"), validate(venueIdDTO, "params"), queue);

// chi ha gestito richieste del locale: solo owner, è l'unica risposta con l'email di altri utenti
router.get("/:venueId/operators", isAuthenticated, requireRole("owner"), validate(venueIdDTO, "params"), operators);

// storico: stessa regola della coda; la rotta fissa va prima di `/requests/:requestId/...`
router.get(
  "/:venueId/requests/history",
  isAuthenticated,
  requireRole("owner", "staff"),
  validate(venueIdDTO, "params"),
  requireOwnerForQuery("operatorId"),
  validate(staffHistoryQueryDTO, "query"),
  history,
);

router.post(
  "/:venueId/requests/:requestId/confirm",
  isAuthenticated,
  requireRole("owner", "staff"),
  validate(staffRequestParamsDTO, "params"),
  validate(confirmDTO, "body"),
  confirm,
);

router.post(
  "/:venueId/requests/:requestId/reject",
  isAuthenticated,
  requireRole("owner", "staff"),
  validate(staffRequestParamsDTO, "params"),
  reject,
);

export default router;
