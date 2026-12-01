import {calendarTag} from './calendarIdentity.js';
/** Payments are owned by Treasury, linked to (but not owned by) Academic. */
export function paymentPeriod(activity, academic) {
  const explicit = activity.title.match(/(20\d{2})-(III|II|I)\b/);
  if (explicit) return `${explicit[1]}-${explicit[2]}`;
  if(academic.periodGroup)return academic.periodGroup;
  const year=Number(academic.start.slice(0,4)), month=Number(activity.start.slice(5,7));
  const eventYear=Number(activity.start.slice(0,4));
  if(eventYear>year && month<=2)return `${eventYear-1}-II`;
  return `${eventYear}-${month<8?'I':'II'}`;
}
export function separateTreasuryCalendars(calendars) {
  let changed=false;
  const result=[];
  for(const calendar of calendars){
    if(calendar.kind==='treasury'||calendar.treasurySplitVersion===1){result.push(calendar);continue;}
    const payments=calendar.activities.filter(a=>a.category==='pago');
    if(calendar.calendarType==='admission'&&!payments.length){result.push(calendar);continue;}
    changed=true;
    const groups=new Map();
    for(const activity of payments){const period=paymentPeriod(activity,calendar);if(!groups.has(period))groups.set(period,[]);groups.get(period).push(activity);}
    if(!groups.size)groups.set(paymentPeriod({title:'',start:calendar.start},calendar),[]);
    const ids=[...groups.keys()].map(period=>`${calendar.id}:tesoreria:${period}`);
    const shortLabel=calendarTag(calendar,calendars.indexOf(calendar));
    result.push({...calendar,shortLabel,kind:'academic',treasurySplitVersion:1,paymentCalendarIds:ids,activities:calendar.activities.filter(a=>a.category!=='pago')});
    for(const [period,activities] of groups){
      result.push({id:`${calendar.id}:tesoreria:${period}`,kind:'treasury',department:'Tesorería',parentCalendarId:calendar.id,academicTag:shortLabel,period,
        title:`Pagos ${period} · ${calendar.title}`,group:`Tesorería · ${calendar.group}`,start:calendar.start,weeks:calendar.weeks,year:calendar.year,
        activities,source:calendar.source?{...calendar.source,legend:(calendar.source.legend||[]).filter(l=>l.category==='pago'),notes:[]}:undefined});
    }
  }
  return changed?result:calendars;
}
