import * as rules from './rules.js';
import * as cards from './cards.js';
import * as buffs from './buffs.js';
import { work } from './think.js';

for (const mod of [rules, cards, buffs]) mod.init?.();
onmessage = ({ data: { id, job, args } }) => postMessage({ id, out: work(job, args) });
