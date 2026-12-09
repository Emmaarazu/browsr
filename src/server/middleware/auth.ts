import type { Request, Response, NextFunction } from 'express';
import type { User } from '@supabase/supabase-js';
import { createSupabaseAnonClient } from '../db/supabase.js';

export interface AuthenticatedRequest extends Request {
  auth?: {
    user: User;
    accessToken: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const supabase = createSupabaseAnonClient();
  if (!supabase) {
    res.status(503).json({
      error: 'Authentication service not configured',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Missing access token',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({
        error: 'Invalid or expired session',
        code: 'INVALID_SESSION',
      });
      return;
    }

    req.auth = {
      user: data.user,
      accessToken: token,
    };
    next();
  } catch {
    res.status(500).json({
      error: 'Failed to verify authentication session',
      code: 'AUTH_VERIFICATION_FAILED',
    });
  }
}
