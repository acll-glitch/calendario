export function createExportService({ download }) {
  return {
    backup(calendars, categories=[], periodDefinitions=undefined, customAreas=undefined) { download(JSON.stringify(periodDefinitions!==undefined?{version:3,calendars,categories,periodDefinitions,customAreas:customAreas||[]}:categories.length?{ version: 2, categories, calendars }:{ version: 1, calendars }, null, 2), 'application/json', 'calendarios-respaldo.json'); },
  };
}
