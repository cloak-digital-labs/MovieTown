export class HttpError extends Error {
  constructor(status, message, code = 'ERROR', headers = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}

export const badRequest = (message, code = 'BAD_REQUEST') => new HttpError(400, message, code);
export const unauthorized = (message = 'Authentication required.', code = 'UNAUTHORIZED') => new HttpError(401, message, code);
export const forbidden = (message = 'You do not have access to this resource.', code = 'FORBIDDEN') => new HttpError(403, message, code);
export const notFound = (message = 'Resource not found.', code = 'NOT_FOUND') => new HttpError(404, message, code);
export const conflict = (message, code = 'CONFLICT') => new HttpError(409, message, code);
