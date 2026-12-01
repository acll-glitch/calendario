/** Place real events in lanes; never merge records just because their colors match. */
export function layoutEventBands(rows, activities) {
  let previous = new Map();
  return rows.map(days=>{
    const valid=days.filter(Boolean);
    if(!valid.length){previous=new Map();return {days,segments:[],laneCount:0};}
    const first=valid[0],last=valid.at(-1);
    const candidates=activities.filter(a=>a.start<=last&&a.end>=first).map(activity=>{
      const key=JSON.stringify([activity.calendarId||'',activity.id]);
      const start=activity.start>first?activity.start:first,end=activity.end<last?activity.end:last;
      return {activity,key,start,end,startColumn:days.indexOf(start),endColumn:days.indexOf(end),continuesBefore:activity.start<start,continuesAfter:activity.end>end};
    });
    candidates.sort((a,b)=>{
      const ac=previous.has(a.key)&&a.continuesBefore,bc=previous.has(b.key)&&b.continuesBefore;
      return Number(bc)-Number(ac)||(ac&&bc?previous.get(a.key)-previous.get(b.key):0)||a.start.localeCompare(b.start)||b.end.localeCompare(a.end)||a.key.localeCompare(b.key);
    });
    const lanes=[];
    for(const segment of candidates){
      const free=lane=>!(lanes[lane]||[]).some(other=>other.startColumn<=segment.endColumn&&other.endColumn>=segment.startColumn);
      const preferred=previous.get(segment.key);
      let lane=preferred!==undefined&&segment.continuesBefore&&free(preferred)?preferred:0;
      while(!free(lane))lane++;
      segment.lane=lane;
      if(!lanes[lane])lanes[lane]=[];
      lanes[lane].push(segment);
    }
    previous=new Map(candidates.map(s=>[s.key,s.lane]));
    return {days,segments:candidates,laneCount:lanes.length};
  });
}
