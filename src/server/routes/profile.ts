import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { createSupabaseUserClient } from '../db/supabase.js';

export const profileRouter = Router();

profileRouter.get('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const auth = req.auth!;
  const supabase = createSupabaseUserClient(auth.accessToken);
  if (!supabase) {
    res.status(503).json({
      error: 'Supabase client unavailable',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, created_at')
      .eq('id', auth.user.id)
      .maybeSingle();

    if (error) {
      res.status(500).json({
        error: 'Unable to load profile',
        code: 'PROFILE_QUERY_ERROR',
      });
      return;
    }

    if (!data) {
      const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: auth.user.id,
            email: auth.user.email ?? '',
          },
          { onConflict: 'id' },
        )
        .select('id, email, created_at')
        .single();

      if (insertError) {
        res.json({
          profile: {
            id: auth.user.id,
            email: auth.user.email ?? '',
            created_at: auth.user.created_at,
          },
        });
        return;
      }

      res.json({ profile: inserted });
      return;
    }

    res.json({ profile: data });
  } catch {
    res.status(500).json({
      error: 'Unexpected error loading profile',
      code: 'INTERNAL_ERROR',
    });
  }
});
