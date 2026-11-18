// Evaluate the shipped balancing patch before the action modules initialize,
// matching the browser's overrides_boot.js ordering.
import values from '../dist/src/data/balance_overrides.json';
import {applyOverrides} from '../dist/src/data/overrides.js';
import {isEmptyOverrides} from '../dist/src/data/overrides_schema.js';
if (values && !isEmptyOverrides(values)) applyOverrides(values);
