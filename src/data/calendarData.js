import dataset from './calendario-2027.json' with {type:'json'};

export const excelSources=Object.freeze([Object.freeze({...dataset.source})]);
export function createSourceCalendars(){return structuredClone(dataset.calendars);}
export function createSourceAlmanac(){return structuredClone(dataset.almanac);}
export function sourceAudit(){return structuredClone(dataset.report);}
