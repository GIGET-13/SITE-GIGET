export class ApiError extends Error {
  constructor(status, message, details = null, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.code = code;
  }
}
