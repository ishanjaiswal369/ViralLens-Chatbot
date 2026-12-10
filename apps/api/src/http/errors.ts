// Throw this anywhere to send an error response, e.g. throw new AppError(404, 'Not found')
export class AppError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
