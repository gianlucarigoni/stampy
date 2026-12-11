import { bodyParserHandler } from "./body-parser.error";
import { codeExpiredHandler } from "./code-expired.error";
import { forbiddenHandler } from "./forbidden.error";
import { googleEmailRejectedHandler } from "./google-email-rejected.error";
import { genericErrorHandler } from "./generic";
import { invalidCodeHandler } from "./invalid-code.error";
import { invalidGoogleTokenHandler } from "./invalid-google-token.error";
import { operatorNotFoundHandler } from "./operator-not-found.error";
import { originNotAllowedHandler } from "./origin-not-allowed.error";
import { promotionNotFoundHandler } from "./promotion-not-found.error";
import { RequestNotFoundError, requestNotFoundHandler } from "./request-not-found.error";
import { requestNotValidHandler } from "./request-not-valid.error";
import { routeNotFoundHandler } from "./route-not-found.error";
import { tryLaterHandler } from "./try-later.error";
import { unauthorizedHandler } from "./unauthorized.error";
import { validationHandler } from "./validation-error";
import { VenueNotFoundError, venueNotFoundHandler } from "./venue-not-found.error";

export const errorHandlers = [
  bodyParserHandler,
  validationHandler,
  venueNotFoundHandler,
  promotionNotFoundHandler,
  requestNotFoundHandler,
  requestNotValidHandler,
  operatorNotFoundHandler,
  routeNotFoundHandler,
  tryLaterHandler,
  invalidCodeHandler,
  codeExpiredHandler,
  invalidGoogleTokenHandler,
  googleEmailRejectedHandler,
  forbiddenHandler,
  originNotAllowedHandler,
  // prima del generico, altrimenti non verrebbe mai raggiunto
  unauthorizedHandler,
  genericErrorHandler,
];
