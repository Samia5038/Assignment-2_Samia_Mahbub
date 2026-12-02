// An error we throw on purpose, with the HTTP status code to send back
export class AppError extends Error {
  statusCode: number;
  errors?: { field: string; message: string }[];

  constructor(statusCode: number, message: string, errors?: { field: string; message: string }[]) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
