import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ExtractLocatorsSchema } from '@/lib/validation/schemas';
import { MockMCPAdapter } from '@/lib/ai/mcp-adapter';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId, pageUrl, pageName } = ExtractLocatorsSchema.parse(body);

        const mcp = new MockMCPAdapter();
        const locators = await mcp.extractLocators(pageUrl || 'https://example.com', pageName);

        // Store page inventory
        if (pageUrl) {
            const inventory = await mcp.getUIInventory(pageUrl, pageName);
            await prisma.pageInventory.create({
                data: { projectId, url: pageUrl, pageName, elements: JSON.parse(JSON.stringify(inventory.elements)), metadata: JSON.parse(JSON.stringify(inventory.metadata)) },
            });
        }

        // Store locator catalog
        const catalog = await prisma.locatorCatalog.create({
            data: {
                projectId, pageName, pageUrl, status: 'generated',
                locators: { create: locators.map(l => ({ elementName: l.elementName, locatorType: l.locatorType, locatorValue: l.locatorValue, description: l.description })) },
            },
            include: { locators: true },
        });

        return successResponse({ catalog }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
