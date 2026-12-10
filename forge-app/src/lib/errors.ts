import type { Result, UserError } from '../shared/types';

export type ErrorCode =
  | 'NOT_CONFIGURED'
  | 'NOT_ADMIN'
  | 'NOT_SAFETY_LEAD'
  | 'BAD_INPUT'
  | 'IDENTIFIER'
  | 'NOT_FOUND'
  | 'JIRA_ERROR'
  | 'JSM_ERROR'
  | 'JSM_FIELDS'
  | 'CONFLUENCE_ERROR'
  | 'PERMISSION'
  | 'LLM_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'PRODUCT_NOT_CONNECTED'
  | 'INTERNAL';

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public hint?: string,
    public validValues?: string[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** Error raised by an Atlassian REST call. Keeps the status; never the response body in logs. */
export type Product = 'jira' | 'jsm' | 'confluence';

export class HttpError extends Error {
  constructor(
    public status: number,
    public path: string,
    public body: string,
    public product: Product = 'jira',
  ) {
    super(`HTTP ${status} on ${path}`);
    this.name = 'HttpError';
  }
}

const PRODUCT_NAME: Record<Product, string> = { jira: 'Jira', jsm: 'Jira Service Management', confluence: 'Confluence' };

export function toUserError(e: unknown): { ok: false; error: UserError } {
  if (e instanceof AppError) {
    return { ok: false, error: { code: e.code, message: e.message, hint: e.hint, validValues: e.validValues } };
  }
  if (e instanceof HttpError) {
    console.warn(`[safeshift] ${e.message} (${e.product})`);
    const name = PRODUCT_NAME[e.product];
    if (e.status === 401 || e.status === 403) {
      return {
        ok: false,
        error: {
          code: 'PERMISSION',
          message: `You don't have permission to do that in ${name}.`,
          hint: e.product === 'confluence' ? 'Ask a space admin to let you add pages to the handover space.' : e.product === 'jsm' ? 'Ask your admin for access to the service desk, or send without your name.' : 'Ask your Jira admin to give you access to the ward project.',
        },
      };
    }
    if (e.status === 404) {
      return { ok: false, error: { code: 'NOT_FOUND', message: `That item no longer exists in ${name}.` } };
    }
    if (e.status === 429) {
      return { ok: false, error: { code: 'RATE_LIMITED', message: `${name} is busy right now.`, hint: 'Wait a few seconds and try again.' } };
    }
    const code = e.product === 'confluence' ? 'CONFLUENCE_ERROR' : e.product === 'jsm' ? 'JSM_ERROR' : 'JIRA_ERROR';
    return { ok: false, error: { code, message: `${name} returned an error.`, hint: `Status ${e.status}. Try again in a moment.` } };
  }
  console.error('[safeshift] unexpected error', e instanceof Error ? e.message : String(e));
  return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong.', hint: 'Try again in a moment.' } };
}

/** Wraps a resolver body so it always returns the `{ ok, data } | { ok, error }` envelope. */
export async function wrap<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    return toUserError(e);
  }
}
