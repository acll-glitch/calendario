export const initialState = {
  calendars: [],
  periodDefinitions: [],
  customAreas: [],
  ui: { panels: {}, panelOrder: {left:['calendars'],right:['activities','treasury','details','activity','period','backup']}, dockWidths: {left:280,right:360}, area: 'todos', studyLevel:'pregrado', categoryFilters:[], accessMode:'admin', audienceFilter:'both', selectedCalendarId: null, selectedCalendarIds: [], mode: 'combined', selectedPeriods: ['2026-I','2026-II','2026-III'], ganttScale: 'months', ganttActivityKey: null, dayCalendarId: null, year: 2026, visibleMonth: 'all', category: 'all', view: 'year', selectedDay: null, inspectedEvent:null, dialog: null, ready: false, storageError: null },
};
