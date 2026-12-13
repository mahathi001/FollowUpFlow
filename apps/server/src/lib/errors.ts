/** An error that is safe to show to the caller (web app or Claude). */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = "Follow-up") => new AppError(404, "not_found", `${what} not found`);
export const unauthorized = (message = "Authentication required") =>
  new AppError(401, "unauthorized", message);
