import { Router, type Response } from 'express';
import { requireAuth } from '../middleware/auth.js';

export const stagePlaceholdersRouter = Router();

function notImplemented(res: Response, stage: string, feature: string) {
  res.status(501).json({
    error: `${feature} is scheduled for ${stage}`,
    code: 'STAGE_NOT_IMPLEMENTED',
    stage,
  });
}

// Stage 2: Tabs (Widgets & Search)
stagePlaceholdersRouter.get('/widgets', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'Website widgets'),
);
stagePlaceholdersRouter.post('/widgets', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'Website widgets'),
);
stagePlaceholdersRouter.patch('/widgets/:id', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'Website widgets'),
);
stagePlaceholdersRouter.delete('/widgets/:id', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'Website widgets'),
);
stagePlaceholdersRouter.post('/search', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'Manual web search'),
);
stagePlaceholdersRouter.post('/search/assistant', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 2', 'AI search assistant'),
);

// Stage 3: Browser Infrastructure
stagePlaceholdersRouter.post('/browser/session/create', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Remote browser session creation'),
);
stagePlaceholdersRouter.post('/browser/session/close', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Remote browser session termination'),
);
stagePlaceholdersRouter.get('/browser/session/status', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Remote browser session status'),
);
stagePlaceholdersRouter.post('/browser/navigate', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Browser navigation'),
);
stagePlaceholdersRouter.post('/browser/action', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Playwright browser action'),
);
stagePlaceholdersRouter.get('/browser/screenshot', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 3', 'Browser screenshot capture'),
);

// Stage 4: Chat & Agent Runtime
stagePlaceholdersRouter.get('/conversations', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 4', 'Conversations'),
);
stagePlaceholdersRouter.get('/conversations/:id', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 4', 'Conversation detail'),
);
stagePlaceholdersRouter.post('/agent/message', requireAuth, (_req, res) =>
  notImplemented(res, 'Stage 4', 'Agent execution runtime'),
);
