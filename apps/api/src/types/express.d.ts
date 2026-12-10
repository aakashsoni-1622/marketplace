export {};

declare global {
  namespace Express {
    interface Request {
      /** Request ID set by the requestId middleware. */
      id: string;
      cookies: Record<string, string | undefined>;
      auth?: {
        userId: number;
        sessionId: number;
        tokenFamilyId: string;
      };
    }
  }
}
