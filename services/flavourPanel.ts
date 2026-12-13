export const options = [
  {key:'sitron',name:'Sitron',profile:'sitrus',goal:'Frisk sitronduft med tydelig olivensmak i første bit.'},
  {key:'rosmarin',name:'Rosmarin',profile:'urterik',goal:'Et lett preg av rosmarin som lar olivenen dominere.'},
  {key:'hvitlok',name:'Hvitløk',profile:'hvitlok',goal:'Mild hvitløksaroma og tydelig olivensmak. Krever særskilt risikovurdering.'},
  {key:'chili',name:'Chili',profile:'krydret',goal:'Forsiktig varme i ettersmaken, med oliven først.'},
] as const;
export type Preference = typeof options[number];

export function panelTotals(rows: unknown) {
  if (!Array.isArray(rows) || rows.length !== options.length) throw Error('Incomplete results');
  const results = options.map(option=>{
    const votes = rows.find(row=>row?.flavour===option.key)?.votes;
    if (!Number.isSafeInteger(votes) || votes<0) throw Error('Invalid vote count');
    return {option,votes:votes as number};
  });
  const total = results.reduce((sum,row)=>sum+row.votes,0);
  return {total,results:results.map(row=>({...row,percent:total?100*row.votes/total:0}))};
}
