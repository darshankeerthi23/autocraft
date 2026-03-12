import { clearSessionCookie } from '@/lib/auth/jwt';
import { successResponse } from '@/lib/utils/api-response';

export async function POST() {
    await clearSessionCookie();
    return successResponse({ message: 'Logged out successfully' });
}
