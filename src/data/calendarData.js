import dataset from './calendarios-2026.json' with {type:'json'};

export const excelSources=Object.freeze(dataset.sources.map(source=>Object.freeze({...source})));
export function createSourceCalendars(){return structuredClone(dataset.calendars);}
export function sourceAudit(){return structuredClone(dataset.audit);}
