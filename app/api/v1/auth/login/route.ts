import { NextRequest } from 'next/server';
import { compare } from 'bcryptjs';
import prisma from '@/lib/db';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';
import { LoginSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { email, password } = LoginSchema.parse(body);

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) throw AppError.unauthorized('Invalid email or password');

        const valid = await compare(password, user.passwordHash);
        if (!valid) throw AppError.unauthorized('Invalid email or password');

        const token = await signToken({
            userId: user.id,
            email: user.email,
            role: user.role,
        });

        await setSessionCookie(token);

        return successResponse({
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
            },
            token,
        });
    } catch (error) {
        return errorResponse(error);
    }
}
