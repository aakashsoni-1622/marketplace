export {};

declare global {
  namespace Express {
    interface Request {
      /** Request ID set by the requestId middleware. */
      id: string;
    }
  }
}
