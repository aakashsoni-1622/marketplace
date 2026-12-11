import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { noteRouter } from '../modules/notes/note.routes.js';
import { taskRouter } from '../modules/task/task.routes.js';

export const v1Router = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/note', noteRouter);
v1Router.use('/task', taskRouter);

// Placeholder to prove the stack works. Module routers (auth, requests, ...) mount here later.
v1Router.get('/ping', (req, res) => {
  res.json({ pong: true, requestId: req.id });
});
