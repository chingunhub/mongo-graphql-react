import { backend } from './backend';
import { client } from './client';
import { systems } from './systems';
import { translateCase } from './mn';

export const casePairs = [...backend, ...client, ...systems];

export function readCase(module: number, edition: 0 | 1, lang: string) {
  const c = casePairs[module][edition];
  return lang === 'mn' ? translateCase(c, module, edition) : c;
}
