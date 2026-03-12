import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

export async function GET() {
    try {
        const session = await requireAuth();
        const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { id: true, email: true, name: true, role: true, createdAt: true },
        });
        if (!user) return errorResponse(new Error('User not found'));
        return successResponse({ user });
    } catch (error) {
        return errorResponse(error);
    }
}
