import { readFileSync, writeFileSync } from 'node:fs';
import { validateEngineManifest } from './acceptance.mjs';

const manifest = JSON.parse(readFileSync(new URL('../engine-module-pilot/modules.json', import.meta.url), 'utf8'));
const handlerNames = ['health.check', 'semantic.search', 'junshi.assess', 'alchemy.collect', 'verdict.gate'];
const result = validateEngineManifest(manifest, handlerNames);
const live = {
  source: 'engine-module-pilot/modules.json',
  handlers_registered: handlerNames.length,
  ...result,
};
writeFileSync(new URL('./live-result.json', import.meta.url), `${JSON.stringify(live, null, 2)}\n`);
console.log(JSON.stringify(live, null, 2));
if (!result.ok) process.exitCode = 1;
