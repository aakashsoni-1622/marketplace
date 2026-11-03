import { Router } from 'express';

export const v1Router = Router();

// Placeholder to prove the stack works. Module routers (auth, requests, ...) mount here later.
v1Router.get('/ping', (req, res) => {
  res.json({ pong: true, requestId: req.id });
});
