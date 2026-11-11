export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (m) => new ApiError(400, m, 'BAD_REQUEST');
export const notFound = (m = 'Not found') => new ApiError(404, m, 'NOT_FOUND');
export const conflict = (m) => new ApiError(409, m, 'CONFLICT');
export const deviceUnavailable = (m = 'The ESP32 drive is not reachable') =>
  new ApiError(503, m, 'DEVICE_UNAVAILABLE');
