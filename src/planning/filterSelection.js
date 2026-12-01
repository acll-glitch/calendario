export const filterText=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').trim();
export function matchingGroups(groups,search='',itemsKey='calendars'){
 const query=filterText(search);
 return groups.map(group=>({...group,[itemsKey]:group[itemsKey].filter(item=>!query||filterText(group.name).includes(query)||filterText(item.name).includes(query))})).filter(group=>group[itemsKey].length);
}
export function allSelection(visibleIds,selectedIds){
 const count=visibleIds.filter(id=>selectedIds.includes(id)).length;
 return {checked:count>0&&count===visibleIds.length,indeterminate:count>0&&count<visibleIds.length,disabled:!visibleIds.length};
}
export const selectVisible=(selected,visible,checked)=>checked?[...new Set([...selected,...visible])]:selected.filter(id=>!visible.includes(id));
