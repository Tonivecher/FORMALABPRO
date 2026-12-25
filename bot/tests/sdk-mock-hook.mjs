// Test loader mocking 'sdk' and 'sdk/db' so pure calculation logic in tgcloud/lib/kpCalc.js runs in node --test.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'sdk') {
      return { shortCircuit: true, url: 'data:text/javascript,export const db = null; export const api = null; export const kv = null; export const cache = null; export const tasks = null; export const fetch = globalThis.fetch;' };
    }
    if (specifier === 'sdk/db') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export const table=(n,c)=>({name:n,cols:c}); export const integer=()=>({primaryKey(){return this},notNull(){return this},unique(){return this},default(){return this}}); export const text=integer; export const real=integer; export const boolean=integer; export const json=integer; export const index=()=>({on(){return this}}); export const eq=()=>{}; export const asc=()=>{}; export const desc=()=>{}; export const and=()=>{};',
      };
    }
    return nextResolve(specifier, context);
  },
});
