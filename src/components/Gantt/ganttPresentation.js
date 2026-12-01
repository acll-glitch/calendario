export function ganttDividerBounds(width){return {min:260,max:Math.max(260,Math.floor(width*.6))};}
export function ganttTableWidth(width){return Math.max(260,width);}
export function ganttViewportHeight(viewport,top,footer,{fullscreen=false}={}){return Math.max(fullscreen?120:520,Math.floor(viewport-top-footer-8));}
