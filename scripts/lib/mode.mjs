import { createRequire } from 'node:module';

const project = createRequire(import.meta.url)('../../package.json');

export const minimal = project.aceitMode === 'minimal';
