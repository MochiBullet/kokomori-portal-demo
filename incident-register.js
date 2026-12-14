const incidentRegister = (() => {
  const source = incidentStatisticsMap;
  const letters = Array.from({length:56}, (_,n) => n < 26 ? String.fromCharCode(65+n) :
    String.fromCharCode(64+Math.floor(n/26),65+n%26));
  const address = (row,col) => letters[col-1]+row;
  function position(ref) {
    const [,column,row] = ref.replaceAll('$','').match(/^([A-Z]+)(\d+)$/);
    return [Number(row), letters.indexOf(column)+1];
  }
  function visit(range, fn) {
    const [a,b=a] = range.split(':');
    const [top,left]=position(a), [bottom,right]=position(b);
    for(let row=top;row<=bottom;row++) for(let col=left;col<=right;col++) fn(row,col,address(row,col));
  }
  function translate(ref, dr, dc, keepAnchors=false) {
    return ref.replace(/(\$?)([A-Z]+)(\$?)(\d+)/g, (_,fixedCol, col, fixedRow, row) =>
      (keepAnchors?fixedCol:'')+letters[letters.indexOf(col)+(fixedCol?0:dc)]+
      (keepAnchors?fixedRow:'')+(Number(row)+(fixedRow?0:dr)));
  }
  const formulas = new Map(), formulaText=new Map(), formats = new Map(), merges = new Map();
  for(const [example,rule,ranges,expression] of source.formulas) {
    const [r,c]=position(example);
    for(const range of ranges) visit(range,(row,col,cell)=>{
      const [op,...args]=rule;
      const move = ref => translate(ref,row-r,col-c);
      formulas.set(cell,[op,...(op==='allQ'?args:args.map(move))]);
      formulaText.set(cell,translate(expression,row-r,col-c,true));
    });
  }
  for(const [color,bold,,format,ranges] of source.formats)
    for(const range of ranges) visit(range,(_,__,cell)=>formats.set(cell,{color,bold,format}));
  for(const range of source.merges) {
    const [start,end]=range.split(':');
    const [r,c]=position(start), [r2,c2]=position(end);
    visit(range,(_,__,cell)=>merges.set(cell, cell===start ? {rows:r2-r+1,cols:c2-c+1} : null));
  }

  function fiscalYear(date) {
    if(!date) return null;
    const [year,month] = date.split('-').map(Number);
    return year-(month<4?1:0);
  }
  const lastByYear = new Map();
  function numberRecords(records) {
    const incidents=records.filter(r=>r.type==='incident');
    for(const r of incidents) {
      const year=fiscalYear(r.date);
      if(r.registerYear===year && r.registerNo) lastByYear.set(year,Math.max(r.registerNo,lastByYear.get(year)||0));
    }
    for(const r of incidents.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||a.id-b.id)) {
      const year=fiscalYear(r.date);
      if(r.registerYear===year && r.registerNo) continue;
      r.registerYear=year;
      r.registerNo=(lastByYear.get(year)||0)+1;
      lastByYear.set(year,r.registerNo);
    }
  }
  function project(record, d, minorLabel) {
    const factors=[], measures=[];
    for(const factor of incidentWorkbook.factors) {
      const stem='factor_'+factor.key, marked=[...(d[stem]||[]),d[stem+'Note']].filter(Boolean);
      if(marked.length) factors.push(factor.label+' '+marked.join('、'));
      if(d[stem+'Action']) measures.push(factor.label+' '+d[stem+'Action']);
    }
    const dept = ({'グリーン病棟':'グリーン','ブルー病棟':'ブルー'})[d.department] || d.department;
    return {A:record.registerNo,B:d.patientName,C:d.occurredDate,D:d.occurredTime,E:d.age,F:dept,
      G:d.minor?d.minor+'：'+minorLabel:(d.previousCategory||d.middle||''),H:d.level,I:d.sex,
      J:d.profession,K:d.practice,L:d.tenure,M:d.place||d.placeOther,
      N:[d.situation,d.immediate].filter(Boolean).join('\n'),O:factors.join('\n'),
      P:measures.join('\n')||d.previousMeasure,Q:d.registerSerious,R:d.registerOther,
      S:d.occurredDate?Number(d.occurredDate.slice(5,7)):'',T:d.occurredDate?1:'',
      U:d.age===''||d.age==null?'':Number.isFinite(Number(d.age))?Math.floor(Number(d.age)/10)*10+'代':'#VALUE!',
      V:d.occurredTime?Number(d.occurredTime.slice(0,2))+'時台':''};
  }

  // SUM, direct references and division follow the actual addresses in the two Excel IF branches.
  function calculate(rows,month) {
    const counts=new Map(), pairs=new Map();
    const inc=(map,key)=>map.set(key,(map.get(key)||0)+1);
    for(const row of rows) {
      if(row.T!==1 || (month && row.S!==Number(month))) continue;
      for(const col of ['F','G','I','J','K','L','M','U','V'])
        inc(counts,col+'|'+String(row[col]??'').toLowerCase());
      if(row.H!=='' && row.H!=null) inc(pairs,String(row.G??'').toLowerCase()+'|'+row.H);
    }
    const result={...source.labels, A1:month?Number(month):''};
    function cell(key) {
      if(Object.hasOwn(result,key)) return result[key];
      const rule=formulas.get(key);
      if(!rule) return '';
      const [op,a,b,c,level]=rule;
      let v;
      if(op==='count'){
        const criterion=cell(month?c:b);
        // COUNTIFS treats a reference to an empty criterion cell (AK3) as numeric zero.
        const lookup=String(criterion===''?0:criterion).toLowerCase();
        v=level?(pairs.get(lookup+'|'+cell(level))||0):(counts.get(a+'|'+lookup)||0);
      } else if(op==='allQ') v=rows.filter(row=>row.A+2>=a && row.A+2<=b && row.Q===c).length;
      else if(op==='ref') v=cell(a) || 0;
      else if(op==='ratio') v=Number(cell(b)) ? Number(cell(a))/Number(cell(b)) : '#DIV/0!';
      else {
        v=0;
        for(const part of rule.slice(1)) visit(part,(_,__,ref)=>{
          const x=cell(ref);
          if(x==='#DIV/0!') v=x;
          else if(typeof v==='number' && typeof x==='number') v+=x;
        });
      }
      return result[key]=v;
    }
    for(const key of formulas.keys()) cell(key);
    return result;
  }

  function statsTable(rows,month) {
    const values=calculate(rows,month);
    const headings=new Set(['A3','L2','L27','W2','AI2','AT2','AJ12','AJ18','AT10','AW10','AZ10','BC10','BC17','AT23','AT30']);
    let html='<div class="ir-excel-scroll" id="ir-stats-scroll" tabindex="0" aria-label="集計シート"><table class="ir-stats-grid" aria-label="集計"><colgroup>';
    const widths={A:228,B:330,K:18,L:245,M:310,V:18,W:230,X:328,AG:14,AH:14,AI:168,AJ:162,AS:18,AT:182,AU:62,AV:150,AW:155,AX:150,AY:68,AZ:96,BA:70,BB:58,BC:128,BD:65};
    for(const col of letters) html+='<col style="width:'+(widths[col]||44)+'px">';
    html+='</colgroup><tbody>';
    for(let r=1;r<=65;r++) {
      html+='<tr>';
      for(let c=1;c<=56;c++) {
        const key=address(r,c), merge=merges.get(key);
        if(merge===null) continue;
        const s=formats.get(key)||{}, val=values[key]??'';
        let display=String(val);
        if(typeof val==='number' && s.format==='0.0%') display=(val*100).toFixed(1)+'%';
        if(val===0 && s.format==='#') display='';
        const group=merge?.rows>2 && typeof val==='string' && val!=='';
        const cls=[s.bold?'bold':'',formulas.has(key)?'number':'',headings.has(key)?'section':'',group?'ir-stat-group':''].join(' ');
        html+='<td data-cell="'+key+'" class="'+cls+'"'+(merge?' rowspan="'+merge.rows+'" colspan="'+merge.cols+'"':'')+
          (s.color?' style="background:'+s.color+'"':'')+' title="集計!'+key+'">'+
          (group?'<span>'+esc(display)+'</span>':esc(display))+'</td>';
      }
      html+='</tr>';
    }
    return html+'</tbody></table></div>';
  }
  function expression(key) { return formulaText.get(key) ?? (key==='A1'?'対象月（空欄は通年）':String(source.labels[key]??'空白セル')); }
  return {headers:source.headers,title:source.title,serious:source.serious,
    stripe:source.stripe,letters,numberRecords,fiscalYear,project,calculate,statsTable,expression};
})();
