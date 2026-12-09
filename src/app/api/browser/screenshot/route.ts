import { authenticateRequest, stagePlaceholderResponse } from '@/server/auth/requireAuth';

export async function GET(request: Request) {
  const { errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return stagePlaceholderResponse('Stage 3', 'Browser screenshot capture');
}
