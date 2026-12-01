/** Preferencias informativas independientes de los filtros de consulta. */
export function ownOrganization(planning,ui){
 const ownDirectionId=planning.directions.some(d=>d.id===ui.ownDirectionId)?ui.ownDirectionId:planning.areas.find(a=>a.id===ui.ownAreaId)?.directionId||planning.directions[0]?.id||null;
 const areas=planning.areas.filter(a=>a.directionId===ownDirectionId);
 return {ownDirectionId,ownAreaId:areas.some(a=>a.id===ui.ownAreaId)?ui.ownAreaId:areas[0]?.id??null};
}
