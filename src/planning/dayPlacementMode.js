const days='.range-day[data-day],.calendar-day[data-day]';
/** Colocación transitoria genérica, antes del clic normal del calendario. */
export function createDayPlacementMode({root,calendar,canPlace=()=>true,context=()=>null,notify,onStart=()=>{}}){
 const doc=root.ownerDocument;let pending=null,origin=null,hovered=null,addedHover=false,controller;
 function clearHover(){if(addedHover)hovered?.classList.remove('bg-primary-subtle');hovered=null;addedHover=false;}
 function cancel(){clearHover();pending=null;origin=null;root.removeAttribute('data-day-placement');}
 function start(spec){cancel();if(!canPlace())return false;pending=spec;origin=context();root.setAttribute('data-day-placement',spec.icon);onStart();return true;}
 function sync(){if(pending&&(!canPlace()||origin!==context()))cancel();}
 function dayAt(event){
  const area=calendar();if(!area?.contains(event.target))return null;
  const direct=event.target.closest(days);if(direct)return direct;
  const week=event.target.closest('.range-week');if(!week)return null;
  return [...week.querySelectorAll(days)].find(day=>{const r=day.getBoundingClientRect();return event.clientX>=r.left&&event.clientX<r.right&&event.clientY>=r.top&&event.clientY<r.bottom;})||null;
 }
 function pointermove(event){if(!pending)return;const day=dayAt(event);if(day===hovered)return;clearHover();if(day){hovered=day;addedHover=!day.classList.contains('bg-primary-subtle');day.classList.add('bg-primary-subtle');}}
 async function click(event){
  if(!pending)return;
  if(!calendar()?.contains(event.target)){cancel();return;}
  const day=dayAt(event);if(!day)return;
  event.preventDefault();event.stopImmediatePropagation();if(event.detail===0)return;
  const spec=pending,date=day.dataset.day,valid=canPlace()&&origin===context();cancel();if(!valid)return;
  try{await spec.onPlace(date);}catch(error){notify(error.message);}
 }
 function keydown(event){if(pending&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();cancel();}}
 return {start,cancel,sync,click,pointermove,keydown,active:()=>!!pending,
  mount(){controller=new AbortController();const options={signal:controller.signal,capture:true};doc.addEventListener('click',click,options);doc.addEventListener('pointermove',pointermove,options);doc.addEventListener('keydown',keydown,options);},
  destroy(){controller?.abort();cancel();}
 };
}
