export class AppError extends Error {
    public readonly code: string;
    public readonly statusCode: number;
    public readonly details?: Record<string, unknown>;

    constructor(
        message: string,
        code: string = 'INTERNAL_ERROR',
        statusCode: number = 500,
        details?: Record<string, unknown>
    ) {
        super(message);
        this.name = 'AppError';
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
        Object.setPrototypeOf(this, AppError.prototype);
    }

    static badRequest(message: string, details?: Record<string, unknown>): AppError {
        return new AppError(message, 'BAD_REQUEST', 400, details);
    }

    static unauthorized(message: string = 'Unauthorized'): AppError {
        return new AppError(message, 'UNAUTHORIZED', 401);
    }

    static forbidden(message: string = 'Forbidden'): AppError {
        return new AppError(message, 'FORBIDDEN', 403);
    }

    static notFound(entity: string = 'Resource'): AppError {
        return new AppError(`${entity} not found`, 'NOT_FOUND', 404);
    }

    static conflict(message: string): AppError {
        return new AppError(message, 'CONFLICT', 409);
    }

    static unprocessableEntity(message: string): AppError {
        return new AppError(message, 'UNPROCESSABLE_ENTITY', 422);
    }

    static internal(message: string = 'Internal server error'): AppError {
        return new AppError(message, 'INTERNAL_ERROR', 500);
    }
}

export function isAppError(error: unknown): error is AppError {
    return error instanceof AppError;
}
