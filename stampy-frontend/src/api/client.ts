// Single entry point to the backend. Same origin by design (`CONTEXT.md` §5.4): the `sid`
// cookie is httpOnly and travels on its own, so no token ever exists in this code.

/** Shown for a 5xx without a message of its own (F31): the backend's generic "Errore interno" never reaches the screen. */
export const GENERIC_ERROR = 'Qualcosa non ha funzionato. Riprova tra un attimo.'

export class ApiError extends Error {
  constructor(
    /** HTTP status; 0 when the request never got a response. */
    readonly status: number,
    /** The backend's `error` field, e.g. `VenueNotFound`. */
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
    /** Only on `InvalidCode`: wrong-code attempts left before a new code is needed. */
    readonly attemptsRemaining?: number,
    /** Only on a 400 from the validator: `[{ property, constraints }]`. Never shown as is. */
    readonly details?: unknown,
    /** Only on the 409 "Richiesta non più valida" of confirm/reject (B38): why the request cannot be resolved. */
    readonly reason?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const REQUEST_TIMEOUT_MS = 8000

let onUnauthorized = () => {}

/** Every 401 means the same thing (`CONTEXT.md` §5.4): there is no valid session. */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

async function parseBody(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return {} // e.g. an HTML error page from a proxy
  }
}

export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // The dev proxy hangs (no answer, no error) when the backend is down: without a
      // timeout the app would wait forever on a white page.
      signal: AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw new ApiError(0, 'NetworkError', 'Connessione non riuscita. Riprova tra poco.')
  }

  const body = await parseBody(response)

  if (response.ok) return body as T

  if (response.status === 401) onUnauthorized()

  const retryAfter = Number(body.retryAfterSeconds ?? response.headers.get('Retry-After'))
  throw new ApiError(
    response.status,
    typeof body.error === 'string' ? body.error : 'UnknownError',
    typeof body.message === 'string' && body.message !== 'Errore interno' ? body.message : GENERIC_ERROR,
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    typeof body.attemptsRemaining === 'number' ? body.attemptsRemaining : undefined,
    body.details,
    typeof body.reason === 'string' ? body.reason : undefined,
  )
}
