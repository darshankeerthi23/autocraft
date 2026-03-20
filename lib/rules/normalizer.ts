import { DOUJson } from '@/lib/ai/provider';

type GeneratedFunctionalRequirement = DOUJson['lists']['functionalRequirements'][number];
type GeneratedNonFunctionalRequirement = DOUJson['lists']['nonFunctionalRequirements'][number];

interface NormalizerOptions {
    fixModules?: boolean;
    recomputeModulesPresent?: boolean;
    flagMissingNfrTargets?: boolean;
}

/**
 * Safely normalizes the generated DOU JSON post-parsing, before persisting to the DB.
 * Fixes known model mis-tags and enforces deterministic rules without breaking schemas.
 */
export function normalizeDOUJson(douJson: DOUJson, options: NormalizerOptions = { fixModules: true, recomputeModulesPresent: true, flagMissingNfrTargets: true }): DOUJson {
    // We mutate a deep copy to be safe, though mutation in-place is also fine.
    const normalized = JSON.parse(JSON.stringify(douJson)) as DOUJson;

    if (!normalized.lists) {
        return normalized;
    }

    if (options.fixModules && normalized.lists.functionalRequirements) {
        normalized.lists.functionalRequirements.forEach((fr: GeneratedFunctionalRequirement) => {
            const idMatch = fr.id.match(/^FR-0*(\d+)$/i);
            if (idMatch) {
                const idNum = parseInt(idMatch[1], 10);

                // If FR id in 030–033 → set module="search"
                if (idNum >= 30 && idNum <= 33) {
                    fr.module = 'search';
                }
                // If FR id in 040–044 → set module="cart"
                else if (idNum >= 40 && idNum <= 44) {
                    fr.module = 'cart';
                }
                // If FR id in 090–092 → set module="reviews"
                else if (idNum >= 90 && idNum <= 92) {
                    fr.module = 'reviews';
                }
            }
        });
    }

    if (options.recomputeModulesPresent && normalized.lists.functionalRequirements) {
        const uniqueModules = new Set<string>();
        normalized.lists.functionalRequirements.forEach((fr: GeneratedFunctionalRequirement) => {
            if (fr.module) {
                uniqueModules.add(fr.module);
            }
        });
        normalized.lists.modulesPresent = Array.from(uniqueModules).sort();
    }

    if (options.flagMissingNfrTargets && normalized.lists.nonFunctionalRequirements) {
        let hasTbd = false;
        normalized.lists.nonFunctionalRequirements.forEach((nfr: GeneratedNonFunctionalRequirement) => {
            if (!nfr.measurement || nfr.measurement.toUpperCase() === 'TBD' || nfr.measurement.toLowerCase().includes('to be determined')) {
                hasTbd = true;
            }
        });

        if (hasTbd) {
            normalized.quality = normalized.quality || { missingInfo: [], assumptionsMade: [] };
            normalized.quality.missingInfo = normalized.quality.missingInfo || [];

            const msg = "NFR measurements are TBD (targets not provided)";
            if (!normalized.quality.missingInfo.includes(msg)) {
                normalized.quality.missingInfo.push(msg);
            }
        }
    }

    return normalized;
}

/**
 * Basic normalization for raw intake content.
 * Cleans whitespace, trims, and returns structured output.
 */
export function normalizeContent(rawContent: string, sourceType: string): { content: string; metadata: { sourceType: string; originalLength: number; normalizedLength: number; normalizedAt: string } } {
    const content = rawContent
        .replace(/\r\n/g, '\n')
        .replace(/\t/g, '    ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    return {
        content,
        metadata: {
            sourceType,
            originalLength: rawContent.length,
            normalizedLength: content.length,
            normalizedAt: new Date().toISOString(),
        },
    };
}
