import { NextResponse } from 'next/server';
import { AppError, isAppError } from '@/lib/errors/app-error';
import logger from '@/lib/logging/logger';
import { ZodError } from 'zod';

export interface ApiSuccessResponse<T> {
    success: true;
    data: T;
}

export interface ApiErrorResponse {
    success: false;
    error: {
        code: string;
        message: string;
    };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export function successResponse<T>(data: T, status: number = 200): NextResponse<ApiSuccessResponse<T>> {
    return NextResponse.json({ success: true, data }, { status });
}

export function errorResponse(error: unknown): NextResponse<ApiErrorResponse> {
    if (isAppError(error)) {
        logger.warn({ code: error.code, message: error.message }, 'API error');
        return NextResponse.json(
            { success: false, error: { code: error.code, message: error.message } },
            { status: error.statusCode }
        );
    }

    if (error instanceof ZodError) {
        const issues = error.issues;
        const message = issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
        logger.warn({ validationErrors: issues }, 'Validation error');
        return NextResponse.json(
            { success: false, error: { code: 'VALIDATION_ERROR', message } },
            { status: 400 }
        );
    }

    logger.error({ err: error }, 'Unhandled error');
    return NextResponse.json(
        { success: false, error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
        { status: 500 }
    );
}

export function handleApiRoute<T>(handler: () => Promise<NextResponse<ApiSuccessResponse<T>>>): Promise<NextResponse> {
    return handler().catch(errorResponse);
}
