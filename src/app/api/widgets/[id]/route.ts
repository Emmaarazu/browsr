import { authenticateRequest, stagePlaceholderResponse } from '@/server/auth/requireAuth';

export async function PATCH(request: Request) {
  const { errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return stagePlaceholderResponse('Stage 2', 'Website widgets');
}

export async function DELETE(request: Request) {
  const { errorResponse } = await authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return stagePlaceholderResponse('Stage 2', 'Website widgets');
}
