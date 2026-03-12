import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { CreateIntakeItemSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

const SUPPORTED_TEXT_EXTENSIONS = new Set(['.txt', '.md', '.json', '.csv']);

function getFileExtension(fileName: string): string {
    const lastDot = fileName.lastIndexOf('.');
    return lastDot === -1 ? '' : fileName.substring(lastDot).toLowerCase();
}

export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const projectId = url.searchParams.get('projectId');

        const where = projectId ? { projectId } : {};
        const items = await prisma.intakeItem.findMany({
            where,
            include: { normalizedDocument: true },
            orderBy: { createdAt: 'desc' },
        });

        return successResponse({ items });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function POST(req: NextRequest) {
    try {
        await requireAuth();

        const contentType = req.headers.get('content-type') || '';

        // ─── JSON path (existing backward-compatible flow) ────────
        if (contentType.includes('application/json')) {
            const body = await req.json();
            const data = CreateIntakeItemSchema.parse(body);
            const item = await prisma.intakeItem.create({ data });
            return successResponse({ item }, 201);
        }

        // ─── Multipart/form-data path (file upload) ──────────────
        if (contentType.includes('multipart/form-data')) {
            const formData = await req.formData();

            const projectId = formData.get('projectId') as string;
            const sourceType = formData.get('sourceType') as string;
            const title = formData.get('title') as string;
            const file = formData.get('file') as File | null;

            if (!projectId || !sourceType || !title) {
                return errorResponse(new Error('Missing required fields: projectId, sourceType, title'));
            }

            let rawContent = '';
            let fileName: string | undefined;

            if (file && file.size > 0) {
                fileName = file.name;
                const ext = getFileExtension(file.name);

                if (SUPPORTED_TEXT_EXTENSIONS.has(ext)) {
                    // Supported text file — extract content
                    rawContent = await file.text();
                } else {
                    // Unsupported file type (.pdf, .docx, etc.)
                    rawContent = `[File uploaded: ${file.name}] Content extraction not supported yet for ${ext} files. Please paste the text content manually or convert to a supported format (.txt, .md, .json, .csv).`;
                }
            } else {
                // No file — check for rawContent in form fields (paste text via formData)
                const pastedContent = formData.get('rawContent') as string;
                if (pastedContent) {
                    rawContent = pastedContent;
                } else {
                    return errorResponse(new Error('Either a file or rawContent must be provided'));
                }
            }

            const data = CreateIntakeItemSchema.parse({
                projectId,
                sourceType,
                title,
                rawContent,
                fileName,
            });

            const item = await prisma.intakeItem.create({ data });
            return successResponse({ item }, 201);
        }

        // ─── Unsupported content type ────────────────────────────
        return errorResponse(new Error('Unsupported Content-Type. Use application/json or multipart/form-data.'));
    } catch (error) {
        return errorResponse(error);
    }
}
