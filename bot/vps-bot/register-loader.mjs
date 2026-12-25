// Node 22 ESM loader hook mapping 'sdk' and 'sdk/db' to our standalone VPS runtime shims.
import { registerHooks } from 'node:module';

const sdkUrl = new URL('./sdk.mjs', import.meta.url).href;
const sdkDbUrl = new URL('./sdk-db.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'sdk') {
      return { url: sdkUrl, shortCircuit: true };
    }
    if (specifier === 'sdk/db') {
      return { url: sdkDbUrl, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
