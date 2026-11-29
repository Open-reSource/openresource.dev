// The theme's section numbers ("01 of 14" over each h2), as on its own reading pages. It doesn't export this helper,
// so it's read from its file, with its type written here.
// @ts-expect-error: the file ships without a declaration.
import { sectionHeads as numbered } from '../node_modules/@deramond.dev/astro/src/lib/prose.js';

/** Opens each h2 whose id is in `ids` (in that order) with its number, "01 of 14". */
export const sectionHeads: (html: string, ids?: string[]) => string = numbered;
