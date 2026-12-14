/** An error that maps directly onto an HTTP response. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }

  static notFound(message = 'Resource not found'): HttpError {
    return new HttpError(404, message, 'NOT_FOUND');
  }

  static badRequest(message: string, details?: unknown): HttpError {
    return new HttpError(400, message, 'VALIDATION_ERROR', details);
  }
}
