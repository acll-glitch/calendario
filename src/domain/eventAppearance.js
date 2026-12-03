import { activityCategories } from './activityCategories.js';

/** Keep Excel hue, increase saturation, and select a legible foreground. */
export function intenseColor(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex || '')) return '#525866';
  const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  const max=Math.max(...rgb), min=Math.min(...rgb), delta=max-min;
  if (delta<0.05) return max<0.3 ? '#171717' : '#59616d';
  let hue = max===rgb[0] ? ((rgb[1]-rgb[2])/delta)%6 : max===rgb[1] ? (rgb[2]-rgb[0])/delta+2 : (rgb[0]-rgb[1])/delta+4;
  hue=(hue*60+360)%360;
  const saturation=Math.max(.8,delta/(1-Math.abs(max+min-1)));
  const lightness=.42, chroma=(1-Math.abs(2*lightness-1))*saturation;
  const x=chroma*(1-Math.abs((hue/60)%2-1)), m=lightness-chroma/2;
  const parts=hue<60?[chroma,x,0]:hue<120?[x,chroma,0]:hue<180?[0,chroma,x]:hue<240?[0,x,chroma]:hue<300?[x,0,chroma]:[chroma,0,x];
  return '#'+parts.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
}
export function appearanceFrom(source, fallback) {
  const background=intenseColor(source?.color || fallback || '#59616d');
  const linear=[1,3,5].map(i=>parseInt(background.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
  const color=(luminance+.05)/.05 >= 1.05/(luminance+.05) ? '#000000' : '#ffffff';
  return {background,color,pattern:source?.pattern==='diagonal'?'repeating-linear-gradient(135deg, transparent 0 4px, #ffffff45 4px 7px)':'none'};
}
export function eventAppearance(activity, mode='excel') {
  return appearanceFrom(mode==='combined'?null:activity.source?.appearance,activityCategories[activity.category??'sin_clasificar']?.color);
}
export function appearanceStyle(appearance) {
  return `--day-bg:${appearance.background};--day-color:${appearance.color};--day-pattern:${appearance.pattern}`;
}
export function activityLegendKey(activity) {
  return activity.source?.legendId ? `legend:${activity.source.legendId}` : activity.source?.appearance?.color ? `color:${activity.source.appearance.color}` : activity.category;
}
export function calendarLegend(calendar) {
  if (!calendar?.source?.legend) return Object.entries(activityCategories).map(([key,c])=>({key,label:c.label,appearance:appearanceFrom(null,c.color)}));
  const entries=calendar.source.legend.map(item=>({key:`legend:${item.id}`,label:item.label,section:item.section,appearance:appearanceFrom(item.appearance)}));
  for (const activity of calendar.activities) {
    const key=activityLegendKey(activity);
    if (!entries.some(entry=>entry.key===key)) entries.push({key,label:activity.category===null?'Sin clasificar':activity.category==='sin_clasificar'?`Color sin etiqueta ${entries.filter(e=>e.key.startsWith('color:')).length+1}`:activityCategories[activity.category].label,section:'Actividades adicionales',appearance:eventAppearance(activity)});
  }
  return entries;
}
