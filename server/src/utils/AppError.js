export class AppError extends Error {
  constructor(statusCode, message, options) {
    super(message, options);
    this.statusCode = statusCode;
    this.isOperational = true;
    if (options?.details) {
      // Plain data that is safe to send to the client alongside the message.
      this.details = options.details;
    }
  }
}
