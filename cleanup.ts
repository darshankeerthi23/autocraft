import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const projectId = '18e69562-00bf-4f3d-ab3f-9d19b3520791';

    console.log('Fetching Draft/Rework scenarios...');
    const allScenarios = await prisma.scenario.findMany({
        where: {
            projectId,
            status: { in: ['DRAFT', 'NEEDS_REWORK'] }
        },
        include: { requirement: true }
    });

    let deletedCount = 0;
    const toDelete: string[] = [];
    const seenCodes = new Set<string>();

    for (const scn of allScenarios) {
        const reqCodePrefix = scn.requirement?.code;

        // Mismatched Scenario Code Logic
        if (!reqCodePrefix || !scn.code.startsWith(reqCodePrefix)) {
            console.log(`Mismatch: Scenario ${scn.code} does not match Req ${reqCodePrefix}`);
            toDelete.push(scn.id);
            continue;
        }

        // Duplicate Code Logic
        if (seenCodes.has(scn.code)) {
            console.log(`Duplicate: Scenario ${scn.code} is a duplicate.`);
            toDelete.push(scn.id);
            continue;
        }

        seenCodes.add(scn.code);
    }

    if (toDelete.length > 0) {
        console.log(`Deleting ${toDelete.length} records...`);
        const result = await prisma.scenario.deleteMany({
            where: { id: { in: toDelete } }
        });
        deletedCount = result.count;
    }

    console.log(`Cleaned up ${deletedCount} incorrect/duplicate scenarios.`);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
