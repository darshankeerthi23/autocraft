import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { cookies } from 'next/headers';
import { AppError } from '@/lib/errors/app-error';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-me-in-production');
const COOKIE_NAME = 'autocraft-session';

export interface TokenPayload extends JWTPayload {
    userId: string;
    email: string;
    role: string;
}

export async function signToken(payload: Omit<TokenPayload, keyof JWTPayload>): Promise<string> {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime(process.env.JWT_EXPIRES_IN || '7d')
        .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<TokenPayload> {
    try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        return payload as TokenPayload;
    } catch {
        throw AppError.unauthorized('Invalid or expired token');
    }
}

export async function setSessionCookie(token: string): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7, // 7 days
    });
}

export async function getSessionToken(): Promise<string | null> {
    const cookieStore = await cookies();
    return cookieStore.get(COOKIE_NAME)?.value ?? null;
}

export async function clearSessionCookie(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<TokenPayload | null> {
    const token = await getSessionToken();
    if (!token) return null;
    try {
        return await verifyToken(token);
    } catch {
        return null;
    }
}

export async function requireAuth(): Promise<TokenPayload> {
    const user = await getCurrentUser();
    if (!user) throw AppError.unauthorized();
    return user;
}

export async function requireRole(allowedRoles: string[]): Promise<TokenPayload> {
    const user = await requireAuth();
    if (!allowedRoles.includes(user.role)) {
        throw AppError.forbidden('Insufficient permissions');
    }
    return user;
}
