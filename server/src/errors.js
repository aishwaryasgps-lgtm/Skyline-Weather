export class AppError extends Error {
  constructor(message, status = 500, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export class ValidationError extends AppError {
  constructor(message, details = []) { super(message, 400, details); }
}
export class NotFoundError extends AppError {
  constructor(message) { super(message, 404); }
}
export class UpstreamError extends AppError {
  constructor(message) { super(message, 502); }
}
