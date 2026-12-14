import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from './httpError.js';

export interface ErrorBody {
  error: { message: string; code: string; details?: unknown };
}

/** Converts Zod issues into a compact `{ field: message }`-style list. */
function formatZodError(err: ZodError) {
  return err.issues.map((issue) => ({
    field: issue.path.join('.') || null,
    message: issue.message,
  }));
}

/** 404 for any route that no router handled. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(HttpError.notFound(`Route ${req.method} ${req.path} not found`));
};

/**
 * Centralised error handler. Every error thrown or passed to next() ends up
 * here, so the API always answers with the same JSON shape and never crashes
 * on bad input. Express 5 forwards rejected promises here automatically.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  let status = 500;
  let body: ErrorBody = { error: { message: 'Internal server error', code: 'INTERNAL_ERROR' } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { message: err.message, code: err.code, details: err.details } };
  } else if (err instanceof ZodError) {
    const details = formatZodError(err);
    status = 400;
    body = { error: { message: details[0]?.message ?? 'Invalid request', code: 'VALIDATION_ERROR', details } };
  } else if (isBodyParserError(err)) {
    // Raised by express.json() for malformed JSON, oversized bodies, etc.
    status = err.status;
    const message =
      err.type === 'entity.parse.failed'
        ? 'Request body is not valid JSON'
        : err.type === 'entity.too.large'
          ? 'Request body is too large'
          : err.message;
    body = { error: { message, code: err.type === 'entity.too.large' ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST' } };
  }

  if (status >= 500) {
    console.error('[error]', err);
  }

  res.status(status).json(body);
};

function isBodyParserError(err: unknown): err is { status: number; type: string; message: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number' &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status < 500
  );
}
