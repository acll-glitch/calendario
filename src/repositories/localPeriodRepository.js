import {validatePeriodDefinitions} from '../domain/periodDefinitions.js';
export function createLocalPeriodRepository({storage,key='isur-periodos-v8'}){
 return {
  load(){const raw=storage.getItem(key);if(raw===null)return [];const doc=JSON.parse(raw);if(doc.version!==1)throw Error('Versión de periodos no compatible.');validatePeriodDefinitions(doc.periods);return doc.periods;},
  save(periods){validatePeriodDefinitions(periods);storage.setItem(key,JSON.stringify({version:1,periods}));}
 };
}
