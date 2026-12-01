import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Racine du dépôt. */
export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
