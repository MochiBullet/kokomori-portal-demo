/* In-memory proposal mock. No credentials, attachments or records are sent to a server. */
const uid=()=>++seq, today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});
const isEditor=()=>allowed('manage');
adminAccounts.forEach(a=>a.permissions.push('manage'));
adminAccounts.forEach(a=>{if(a.role==='事務管理者')a.permissions.push('approve')});
adminAccounts.find(a=>a.id==='manager').incidentScoped=true;
adminAccounts.push(...[
  ['risk','病棟 RM','リスクマネジャー','担当部署の経過報告・詳細分析・管理者欄',true],
  ['chief','部長 担当','所属部長','担当部署の管理者欄と所属部長の確認',true],
  ['grm','安全 GRM','GRM','管理者欄とGRMの確認',false],
  ['safety','安全管理 担当','医療安全管理者','詳細分析の最終確認と統計表への転記',false]
].map(([id,name,role,description,incidentScoped])=>({id,name,role,description,incidentScoped,incidentOnly:true,permissions:[]})));
const employees=[{id:uid(),number:'00125',name:'佐藤 花子',dept:'3階病棟',active:true},{id:uid(),number:'00126',name:'山田 太郎',dept:'2階病棟',active:true},{id:uid(),number:'00127',name:'鈴木 美咲',dept:'事務室',active:true}];
const places=[{id:uid(),name:'2階 会議室'},{id:uid(),name:'3階 スタッフルーム'},{id:uid(),name:'地域交流センター'},{id:uid(),name:'各階'}];
const categoryMaster=[];
for(const [group,names]of Object.entries({...expenseCategories,repair:['空調・設備','IT・通信','家具・備品','その他'],board:['研修','事務連絡','更新'],inventory:['医療・衛生用品','文具・事務用品','医薬品','その他']}))for(const name of names)categoryMaster.push({id:uid(),group,name});
const manualCategories=[{id:uid(),major:'医療安全',middle:'報告・連絡'},{id:uid(),major:'業務手順',middle:'設備・施設'},{id:uid(),major:'業務手順',middle:'物品管理'},{id:uid(),major:'総務',middle:'申請・出張'}];
const manualDocs=manuals.map((m,i)=>({id:uid(),title:m[0],major:i===1?'医療安全':i===3?'総務':'業務手順',middle:i===0?'設備・施設':i===1?'報告・連絡':i===2?'物品管理':'申請・出張',version:m[2],body:m[3]}));
const reads=[],movements=[],audit=[];let thresholds={low:30000,middle:100000};
const namedGroups={approval:'稟議・物品',travel:'出張',repair:'修理・不具合',board:'院内お知らせ',inventory:'在庫'};
const cats=t=>categoryMaster.filter(c=>c.group===t).map(c=>c.name);
const routesFor=(t,cost)=>t==='incident'?['上長','院長']:cost<=thresholds.low?['上長']:cost<=thresholds.middle?['上長','事務管理者']:['上長','事務管理者','院長'];
const flowType=t=>['incident','approval','travel'].includes(t);
const setStatus=r=>{r.status=r.completed?(r.type==='incident'?'確認完了':'決裁済み'):r.returned?'差し戻し':`${r.route?.[r.approvals?.length||0]||'上長'}${r.type==='incident'?'確認':'承認'}待ち`;return r};
for(const r of records){r.date||='2026-09-29';if(r.type!=='ideas'){r.employeeNo||='00125';r.applicantName||='佐藤 花子';}r.category||=r.type==='incident'?'転倒・転落':r.type==='repair'?'空調・設備':'';r.attachments=[];r.history=[];if(flowType(r.type)){r.route=routesFor(r.type,r.cost||0);r.approvals=r.boss?[{role:'上長',name:'山田 花子',at:'2026/09/29 09:00'}]:[];r.completed=false;r.returned=false;setStatus(r)}}
Object.assign(records[0],{title:'移動時の転倒リスクに気づいた事例',body:'移動時の周囲確認が十分でなく、転倒につながる可能性がある場面がありました。けがはありません。',countermeasure:'移動前の周囲確認と、必要時の声かけを徹底する。'});
const incidentSamples = [
  {
    actionFactor: 'procedure', findings: ['周知不足'],
    contact: {progressSupervisorStatus:'済',progressSupervisorDate:'2026-09-29',progressSupervisorTime:'11:45',progressSupervisorAssignee:'佐藤 花子'},
    incident: {
      "minor": "DRG04",
      "level": "0",
      "placeGroup": "グリーン病棟内",
      "place": "NSセンター",
      "occurredTime": "11:20",
      "department": "グリーン病棟",
      "profession": "看護師",
      "patientName": "対象者なし",
      "practice": "3～5年未満",
      "tenure": "1～3年未満",
      "immediate": "手渡す前に別の職員と薬袋の表示と予定表を照合し、トレーを分け直した。"
    },
    date: '2026-09-29', employeeNo: '00125', category: '薬剤関連の事象', checkedAt: [],
    title: '昼の配薬トレーに夕食後の薬袋が混在',
    body: '昼食前、薬袋の印字と予定表を照合した際に、夕食後の袋が一つ混じっていた。',
    countermeasure: '準備台に昼用・夕用のトレーを同時に出さず、片方を片付けてから次の準備を始める。'
  },
  {
    actionFactor: 'others', findings: ['申し送り不備'],
    incident: {
      "minor": "INF02",
      "level": "0",
      "placeGroup": "ブルー病棟内",
      "place": "NSセンター",
      "occurredTime": "09:15",
      "department": "ブルー病棟",
      "profession": "看護師",
      "immediate": "出発前に送迎担当と時刻を照合し、付き添い職員に訂正を伝えた。"
    },
    date: '2026-09-28', employeeNo: '00126', category: '診療・管理プロセスの事象', checkedAt: ['15:10'],
    title: '送迎時刻の変更が病棟の予定表に未反映',
    body: '送迎担当からの電話で、配車表と病棟の予定表に30分のずれがあると分かった。',
    countermeasure: '時刻を変更した担当者が両方の予定表を更新し、付き添い職員の確認を記録する。'
  },
  {
    actionFactor: 'equipment', findings: ['配置不良'],
    contact: {
      explainPatientStatus:'済',explainPatientDate:'2026-09-27',explainPatientTime:'08:55',explainPatientAssignee:'佐藤 花子',
      explainFamilyStatus:'済',explainFamilyDate:'2026-09-27',explainFamilyTime:'09:40',explainFamilyAssignee:'山田 花子',
      progressRiskStatus:'済',progressRiskDate:'2026-09-27',progressRiskTime:'10:05',progressRiskAssignee:'佐藤 花子'
    },
    management: {mgrCondition:'変化なし',mgrConditionAssignee:'山田 花子',mgrMain:'H（設備）',mgrMainAssignee:'病棟 RM'},
    office: {registerSerious:'該当せず',registerSeriousAssignee:'病棟 RM',mgrStatsEntered:'1',mgrStatsEnteredAssignee:'田中 美咲'},
    incident: {
      "minor": "FALL90",
      "level": "1",
      "placeGroup": "グリーン病棟内",
      "place": "洗面所",
      "occurredTime": "08:40",
      "department": "グリーン病棟",
      "profession": "看護師",
      "patientName": "患者A（架空）",
      "age": "68",
      "sex": "女性",
      "immediate": "職員が様子を確認し、入口のマットを取り除いた。"
    },
    date: '2026-09-27', employeeNo: '00125', category: 'ケア・療養上の事象', checkedAt: ['10:20', '15:30'],
    title: '洗面所入口のマットに靴先が引っかかった',
    body: '洗面所に入る際、めくれたマットの角に靴先が引っかかった。手すりをつかんだため転倒はなかった。',
    countermeasure: '端が反ったマットを交換し、清掃後は出入口を歩いて浮きがないか確かめる。'
  },
  {
    actionFactor: 'equipment', findings: ['配置不良'],
    incident: {
      "minor": "MDE06",
      "level": "1",
      "placeGroup": "ブルー病棟内",
      "place": "病室",
      "occurredTime": "14:20",
      "department": "ブルー病棟",
      "profession": "看護師",
      "patientName": "患者B（架空）",
      "age": "74",
      "sex": "男性",
      "immediate": "本人の手が届く位置にボタンを戻し、一緒に位置を確認した。"
    },
    date: '2026-09-26', employeeNo: '00126', category: 'ケア・療養上の事象', checkedAt: [],
    title: 'ベッドの呼出ボタンに手が届かなかった',
    body: 'ベッド周りの片付け後、呼出ボタンが柵の外側に下がっているのを巡回した職員が見つけた。',
    countermeasure: 'ベッド周りを整えた最後に、本人と一緒に呼出ボタンの位置を確認する。'
  },
  {
    actionFactor: 'procedure', findings: ['改定が必要'],
    incident: {
      "minor": "INF02",
      "level": "0",
      "placeGroup": "院内1階",
      "place": "外来受付・会計",
      "occurredTime": "10:15",
      "department": "医事課",
      "profession": "事務",
      "patientName": "対象者なし",
      "immediate": "用件を伝える前に部署名を確かめ、正しい内線番号へかけ直した。"
    },
    date: '2026-09-25', employeeNo: '00127', category: '診療・管理プロセスの事象', checkedAt: ['11:10', '16:00'],
    title: '古い内線表を見て別の部署に発信',
    body: '受付から病棟に取り次ぐ際、旧版の内線表を参照して別の部署につながった。',
    countermeasure: '掲示用の内線表に更新日を大きく表示し、改訂時は配布先ごとに旧版の回収を記録する。'
  },
  {
    actionFactor: 'others', findings: ['申し送り不備'],
    incident: {
      "minor": "INF01",
      "level": "1",
      "placeGroup": "グリーン病棟内",
      "place": "NSセンター",
      "occurredTime": "16:30",
      "department": "グリーン病棟",
      "profession": "看護師",
      "immediate": "担当者に実施状況を照会し、記録を補って重複して渡すことを防いだ。"
    },
    date: '2026-09-24', employeeNo: '00125', category: '診療・管理プロセスの事象', checkedAt: ['17:20'],
    title: '服薬後の記録漏れを申し送り時に発見',
    body: '夕方の申し送りで、昼の服薬記録に空欄が一つあった。',
    countermeasure: '交代前に未記入欄を担当者と照合し、確認が済むまで次の勤務者に引き継ぐ項目として残す。'
  }
];
for (const {employeeNo, checkedAt, actionFactor, findings, contact, management, office, countermeasure, ...sample} of incidentSamples) {
  const reporter = employees.find(employee => employee.number === employeeNo);
  const route = routesFor('incident');
  const department = sample.incident.department;
  const day = sample.date.replaceAll('-', '/');
  const staff = {id:'staff:'+employeeNo, name:reporter.name, role:'起案者', department};
  let time = sample.incident.occurredTime;
  const record = setStatus({...sample, incident:{...sample.incident,initialAssignee:staff.name,immediateAssignee:staff.name}, countermeasure:'',
    id:uid(), type:'incident', demoSample:true, employeeNo, incidentOwner:staff.id,
    applicantName:reporter.name, dept:department, createdBy:reporter.name,
    createdDepartment:department, createdRole:'職員', createdAt:day+' '+time,
    route, approvals:[], completed:false, returned:false, attachments:[], history:[]});

  function later() {
    const [hour,minute] = time.split(':').map(Number);
    const next = hour*60+minute+5;
    return [Math.floor(next/60),next%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function enter(at, account, action, fields) {
    time = at;
    const {history,...before} = record;
    const who = account===staff ? staff : {
      id:'account:'+account.id+(account.incidentScoped?':'+department:''),
      name:account.name, role:account.role, department:account.incidentScoped?department:''
    };
    history.push({at:day+' '+at, actor:who.name, actorId:who.id, role:who.role,
      department:who.department, action, changed:Object.keys(fields), before:structuredClone(before)});
    Object.assign(record.incident,fields);
  }
  const account = id=>adminAccounts.find(a=>a.id===id);
  if(contact) enter(contact.progressSupervisorTime||contact.progressRiskTime,staff,'経過報告',contact);
  enter(later(),account('risk'),'詳細分析と対策',{
    ['factor_'+actionFactor]:findings, ['factor_'+actionFactor+'Action']:countermeasure,
    ['factor_'+actionFactor+'Assignee']:account('risk').name, ['factor_'+actionFactor+'ActionAssignee']:staff.name
  });
  record.countermeasure = countermeasure;
  if(management) enter(later(),account('manager'),'管理者記入',management);
  for(const [index,at] of checkedAt.entries()) {
    const reviewer = adminAccounts.find(a=>a.role===route[index]);
    const stamp = reviewer.id==='manager' ? 'mgrStampSupervisor' : 'mgrStampDirector';
    enter(at,reviewer,'ポータルの確認・承認印',{[stamp]:reviewer.name,[stamp+'Assignee']:reviewer.name});
    record.approvals.push({role:reviewer.role,name:reviewer.name,at:day+' '+at});
    record.completed = record.approvals.length===route.length;
    setStatus(record);
  }
  if(office) enter(later(),account('office'),'統計表への転記',office);
  records.push(record);
}
notices.forEach(n=>{n.id=uid();n.date='2026-09-29'});events.forEach(e=>{e.id=uid();e.kind='院内'});goods.forEach(g=>g.category=g.name.includes('ボールペン')?'文具・事務用品':'医療・衛生用品');
const incidentMenu=modules.splice(modules.findIndex(m=>m[0]==='incident'),1)[0];modules.splice(modules.length-1,0,incidentMenu);
modules.find(m=>m[0]==='approval')[1]='稟議起案・申請';
let adminTab='records',sortState={key:'id',direction:1},manualMajor='',manualMiddle='',calendarYear=2026;
const options=(arr,value='')=>arr.map(x=>`<option value="${esc(x)}" ${String(x)===String(value)?'selected':''}>${esc(x)}</option>`).join('');
function employeeField(label='社員番号',name='employeeNo',value=''){return `<label>${label}（半角数字）<input name="${name}" value="${esc(value)}" type="text" inputmode="numeric" pattern="[0-9]+" data-digits required maxlength="20" autocomplete="off" placeholder="例：00125"></label>`}
function employeeCheck(number){if(!/^[0-9]+$/.test(number))throw Error('社員番号は半角数字で入力してください。');const emp=employees.find(e=>e.number===number&&e.active);if(!emp)throw Error('社員リストに登録のない番号、または利用停止中の番号です。デモ番号：00125 / 00126 / 00127');return emp}
document.addEventListener('input',e=>{if(e.target.matches('[data-digits]')){const normalized=e.target.value.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[^0-9]/g,'');e.target.value=normalized;}});
function logChange(kind,id,anonymous=false){audit.unshift({id:uid(),at:new Date().toLocaleString('ja-JP'),actor:anonymous?'匿名':adminAccount?.name||'スタッフ',kind,target:String(id)})}
function finish(msg){$('#dialog').close();render();toast(msg)}
function bindForm(id,fn){const f=$(id);f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('button[type="submit"]')||f.querySelector('button.primary');if(btn)btn.disabled=true;try{await fn(new FormData(f),f)}catch(err){let box=f.querySelector('[role="alert"]');if(!box){box=document.createElement('p');box.setAttribute('role','alert');box.className='form-error';f.append(box)}box.textContent=err.message||'入力を確認してください。'}finally{if(btn)btn.disabled=false}}}
function formEnd(text='保存する'){return `<p class="form-error" role="alert"></p><div class="form-actions"><button type="button" class="btn" data-cancel>キャンセル</button><button type="submit" class="btn primary">${text}</button></div>`}
function textField(label,name,value='',type='text',required=true){return `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${required?'required':''} ${type==='number'?'min="0" step="1" max="9999999999"':''}></label>`}
function area(label,name,value='',required=true){return `<label>${label}<textarea name="${name}" ${required?'required':''}>${esc(value)}</textarea></label>`}
function choice(label,name,values,value=''){return `<label>${label}<select name="${name}" required>${options(values,value)}</select></label>`}
function table(headers,rows){return `<div class="table-wrap"><table class="grid-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(c=>`<td>${c??''}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="empty">表示するデータがありません。</td></tr>`}</tbody></table></div>`}
function adminButton(){return isEditor()?'<a class="btn" href="#admin">管理画面</a>':''}
adminHeader=function(){$('#admin-controls').innerHTML=adminAccount?`<span class="admin-name">${esc(adminAccount.name)} <span class="badge">${role}</span></span>${adminButton()}<button class="btn" data-admin-logout>ログアウト</button>`:'<button class="btn" data-admin-login>管理者用ログイン</button>'};
visibleRecord=function(r){
  if(r.type==='incident')return incidentReport.visible(r);
  return (!!adminAccount&&!adminAccount.incidentOnly) || submittedHere.has(r.id) || ['repair','ideas'].includes(r.type);

};
approvalAllowed=function(r){return !!r&&(r.type!=='incident'||incidentReport.canApprove(r))&&allowed('approve')&&flowType(r.type)&&!r.completed&&!r.returned&&r.route[r.approvals.length]===role};
const portalTitle=document.title;
const baseRender=render;render=function(){document.title=portalTitle;if(location.hash==='#admin'){page='admin';document.body.dataset.page=page;adminHeader();$('#crumb').textContent='管理画面';$('#nav').innerHTML=[['home','ホーム'],...modules,...(isEditor()?[['admin','管理画面']]:[])].map(m=>`<a href="#${m[0]}" class="${m[0]===page?'active':''}">${icon(m[0])}${esc(m[1])}</a>`).join('');if(isEditor())adminPage();else $('#main').innerHTML=title('管理画面','管理者用ログインが必要です。','<button class="btn primary" data-admin-login>管理者用ログイン</button>');return}baseRender();if(isEditor())$('#nav').insertAdjacentHTML('beforeend','<a href="#admin">'+icon('approval')+'管理画面</a>');if(page==='home'){$('#main h1').textContent=adminAccount?'管理者ワークスペース':'ここもりポータル';document.querySelectorAll('[data-notice] .badge').forEach(e=>{e.textContent='院内連絡';e.className='badge'})}};
function stageSummary(r){return r.route.map((p,i)=>`${p}${r.approvals[i]?' ✓':''}`).join(' → ')}
listing=function(){if(page==='incident')return incidentReport.listing();const m=modules.find(m=>m[0]===page);$('#main').innerHTML=title(m[1],page==='repair'?'設備・備品の修理はこちらで受付。インシデント報告とは分けて管理します。':page==='ideas'?'名前を入力せず、院内への意見やアイデアを届けられます。':'申請内容・費用・決裁状況を確認できます。',`<button class="btn primary" data-new="${page}">＋ ${page==='ideas'?'匿名で意見を送る':'新しく作成'}</button>`)+`<div class="toolbar"><input class="search" id="filter" aria-label="検索" placeholder="件名・内容で検索"><select id="category-filter" aria-label="カテゴリ"><option value="">すべてのカテゴリ</option>${options(cats(page))}</select><select id="status-filter" aria-label="状態"><option value="all">すべての状態</option><option value="pending">確認・対応待ち</option><option value="done">完了</option></select>${adminAccount&&['approval','travel'].includes(page)?'<button class="btn" data-export-approved>決裁済みCSV</button>':''}</div><div id="records"></div>`;filterRecords();for(const id of ['#filter','#category-filter','#status-filter'])$(id).oninput=filterRecords;};
filterRecords=function(){if(page==='incident')return incidentReport.filter();const q=$('#filter').value.toLowerCase(),cat=$('#category-filter').value,status=$('#status-filter').value;const list=records.filter(r=>r.type===page&&visibleRecord(r)&&(!cat||r.category===cat)&&(r.title+r.body).toLowerCase().includes(q)&&(status==='all'||(status==='done'?r.completed||r.status==='対応完了':!r.completed&&r.status!=='対応完了')));$('#records').innerHTML='<div class="cards">'+list.map(r=>`<article class="item-card"><span class="badge">${esc(r.status)}</span><h3>${esc(r.title)}</h3><p class="help">${esc(r.category||'')} ${r.type==='ideas'?'匿名':esc(r.dept||'')}</p>${r.cost!=null?`<p class="cost-number">${r.cost.toLocaleString()} 円</p><p class="help">${esc(stageSummary(r))}</p>`:''}<button class="btn" data-detail="${r.id}">内容を確認</button></article>`).join('')+'</div>';if(!list.length)$('#records').innerHTML='<div class="panel empty">この画面からの提出はまだありません。新しく作成から申請できます。</div>'};
function attachmentInputs(type,r){if(type==='approval')return `<label>見積書・参考資料<input type="file" name="estimate" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx"></label>${fileLinks(r?.attachments)}`;if(type==='travel')return `<label>宿泊施設の領収書<input type="file" name="hotel" multiple accept=".pdf,.png,.jpg,.jpeg,.webp"></label><label>交通費の領収書<input type="file" name="transport" multiple accept=".pdf,.png,.jpg,.jpeg,.webp"></label>${fileLinks(r?.attachments)}`;return ''}
function fileLinks(files=[]){return files.length?'<div class="file-list">'+files.map(f=>`<a href="${esc(f.url)}" download="${esc(f.name)}">${esc(f.kind)}：${esc(f.name)} (${Math.ceil(f.size/1024)} KB)</a>`).join('')+'</div>':''}
async function collectFiles(form,existing=[]){const list=[...existing];for(const [name,kind]of [['estimate','見積書・資料'],['hotel','宿泊領収書'],['transport','交通費領収書']]){const input=form.elements.namedItem(name);for(const file of input?.files||[]){if(file.size>10*1024*1024)throw Error('添付は1ファイル10MB以下にしてください。');if(!/\.(pdf|png|jpe?g|webp|xlsx?|docx)$/i.test(file.name))throw Error('対応していない添付形式です。');list.push({name:file.name,size:file.size,kind,url:URL.createObjectURL(file)})}}return list}
function syncTravel(r){const index=events.findIndex(e=>e.sourceId===r.id);if(!r.completed){if(index>=0)events.splice(index,1);return}const evt={id:index>=0?events[index].id:uid(),sourceId:r.id,date:r.date,time:'終日',title:r.title,place:r.destination,kind:'出張'};if(index>=0)events[index]=evt;else events.push(evt)}
newForm=function(type,existing=null){if(type==='incident')return incidentReport.open(existing);const anon=type==='ideas',expense=['approval','travel'].includes(type),r=existing||{},m=modules.find(m=>m[0]===type);modal(existing?'内容を編集':m[1],`<form id="record-form">${textField('タイトル','title',r.title)}${anon?'<p class="help">社員番号・氏名は不要です。個人を特定できる情報を本文に書かずに、ご意見をお寄せください。</p>':`<fieldset><legend>申請者情報</legend><div class="form-grid">${employeeField('社員番号','employeeNo',r.employeeNo)}${textField('申請者氏名','applicantName',r.applicantName)}</div>${textField('所属','dept',r.dept||'3階病棟')}<p class="help">デモ社員番号：00125・00126・00127。登録リストと照合します。</p></fieldset>`}${cats(type).length?choice(type==='approval'?'物品カテゴリ':'カテゴリ','category',cats(type),r.category):''}${type==='travel'?textField('出張日','date',r.date||today(),'date'):''}${type==='travel'?textField('出張先（任意の施設名・住所）','destination',r.destination):''}${expense?`<fieldset><legend>費用</legend>${textField('費用（税込・円）','cost',r.cost??'','number')}${area('費用の根拠','costBasis',r.costBasis)}${attachmentInputs(type,r)}<p class="help">添付ファイルはこの画面のメモリ内だけで保持します（各10MBまで）。</p><p class="route-hint" id="route-hint"></p></fieldset>`:''}${area(anon?'ご意見・アイデア':expense?'目的・必要性':'内容','body',r.body)}${type==='repair'&&isEditor()?choice('対応状況','status',['受付済み','対応中','対応完了'],r.status):''}${type==='ideas'&&isEditor()?area('病院からの回答','reply',r.reply,false):''}${existing&&flowType(type)?'<p class="help">内容変更時は承認をリセットして再申請します。以前の内容・承認履歴は保存します。</p>':''}${formEnd(existing?'保存して再提出':anon?'匿名で送信する':'提出する')}</form>`);const form=$('#record-form');if(expense){const hint=()=>$('#route-hint').textContent='決裁ルート：'+routesFor(type,Number(form.elements.cost.value||0)).join(' → ');form.elements.cost.oninput=hint;hint()}bindForm('#record-form',async(f,form)=>{if(type==='approval'&&existing)assertProposalEdit(existing,String(f.get('employeeNo')));const data=Object.fromEntries([...f.entries()].filter(([,v])=>typeof v==='string'));for(const k of Object.keys(data))data[k]=data[k].trim();if(!data.title||!data.body)throw Error('タイトルと内容を入力してください。');if(!anon){const emp=employeeCheck(data.employeeNo);if(data.applicantName!==emp.name)throw Error('社員番号と氏名が一致しません。登録名：'+emp.name)}if(expense){data.cost=Number(data.cost);if(!Number.isSafeInteger(data.cost)||data.cost<0||data.cost>9999999999)throw Error('費用を正しい整数で入力してください。')}if(type==='approval'){if(!['物品購入','その他'].includes(data.requestKind))throw Error('申請区分を選択してください。');if(data.requestKind==='物品購入'){data.itemQty=positiveInteger(data.itemQty);if(!data.itemName||!data.itemUnit||!data.plannedLocation)throw Error('物品名・単位・配置予定先を入力してください。');if(data.goodId){const g=goods.find(g=>String(g.id)===data.goodId);if(!g||g.name!==data.itemName||g.unit!==data.itemUnit)throw Error('登録済み物品の情報を確認してください。')}}}data.attachments=await collectFiles(form,r.attachments||[]);data.id=r.id||uid();data.type=type;data.date||=today();data.history=[...(r.history||[])];if(existing)data.history.push({at:new Date().toLocaleString('ja-JP'),actor:adminAccount?.name||data.applicantName,before:{...r,history:undefined}});if(flowType(type)){data.route=routesFor(type,data.cost||0);data.approvals=[];data.completed=false;data.returned=false;setStatus(data)}else data.status=data.status||(data.reply?'回答済み':'受付済み');if(type==='approval'&&existing)assertProposalEdit(existing,data.employeeNo);if(existing)Object.assign(existing,data);else records.unshift(data);if(type==='approval'){editGrants.delete(data.id);data.returnReason='';if(existing)existing.returnReason='';}submittedHere.add(data.id);if(type==='travel')syncTravel(data);logChange(existing?'申請改訂':anon?'通り箱への投稿':'申請提出',data.id,anon);finish(anon?'匿名のご意見を受け付けました':'申請を記録しました')})};
detail=function(id){const r=records.find(x=>x.id===id);if(!r||!visibleRecord(r))return;if(r.type==='incident')return incidentReport.view(r);const flow=flowType(r.type);modal(r.title,`<span class="badge">${esc(r.status)}</span>${costDetails(r)}<h3>内容</h3><div class="detail-text">${esc(r.body)}</div>${fileLinks(r.attachments)}${flow?`<h3>確認・決裁ルート</h3><div class="stamps">${r.route.map((p,i)=>`<div class="stamp ${r.approvals[i]?'':'pending'}"><span>${p}</span><b>${r.approvals[i]?'確認済み':'未確認'}</b><small>${esc(r.approvals[i]?.name||'')}</small></div>`).join('')}</div>${approvalAllowed(r)?`<div class="form-actions"><button class="btn danger" data-v5-return="${id}">差し戻す</button><button class="btn primary" data-v5-approve="${id}">${r.approvals.length===r.route.length-1?'最終決裁する':'承認する'}</button></div>`:''}${r.returnReason?'<p class="detail-text">差し戻し理由：'+esc(r.returnReason)+'</p>':''}`:''}${r.reply?'<h3>病院からの回答</h3><p class="detail-text">'+esc(r.reply)+'</p>':''}${isEditor()||submittedHere.has(id)?`<button class="btn" data-v5-edit-record="${id}">内容を編集</button>`:''}${(isEditor()||submittedHere.has(r.id))&&r.type==='travel'&&r.completed?`<button class="btn" data-add-receipts="${id}">領収書を追加</button>`:''}${r.history.length?`<details><summary>改訂履歴（${r.history.length}件）</summary>${r.history.map(h=>`<p class="detail-text">${esc(h.at)} / ${esc(h.actor)}<br>${esc(h.before?.title||'')}<br>${esc(h.before?.body||'')}<br>${h.before?.cost!=null?'費用：'+esc(h.before.cost)+'円':''}<br>${esc(h.before?.status||'')}</p>`).join('')}</details>`:''}`)};
function approveRecord(id){const r=records.find(r=>r.id===id);if(r?.type==='incident'){incidentReport.approve(r);return}if(!approvalAllowed(r))throw Error('この段階を承認する権限がありません。');r.approvals.push({role,name:adminAccount.name,at:new Date().toLocaleString('ja-JP')});r.completed=r.approvals.length===r.route.length;setStatus(r);if(r.type==='travel')syncTravel(r);logChange(r.completed?'最終決裁':'段階承認',id)}
notice=function(i){const n=notices[i];modal(n.title,`<span class="badge">${esc(n.tag)}</span><div class="detail-text">${esc(n.body)}</div><form id="read-form">${employeeField()}<p class="help">デモ番号：00125 / 00126 / 00127。社員リストとの一致を確認します。</p>${formEnd('確認しました')}</form>${isEditor()?'<h3>確認済みの職員</h3>'+table(['社員番号','氏名','確認日時'],reads.filter(r=>r.noticeId===n.id).map(r=>[esc(r.number),esc(r.name),esc(r.at)])):''}`);bindForm('#read-form',f=>{const emp=employeeCheck(f.get('employeeNo'));if(reads.some(r=>r.noticeId===n.id&&r.number===emp.number)){toast(emp.name+'さんは確認済みです');return}reads.push({id:uid(),noticeId:n.id,number:emp.number,name:emp.name,at:new Date().toLocaleString('ja-JP')});finish(emp.name+'さんの確認を記録しました')})};
board=function(){$('#main').innerHTML=title('スタッフ掲示板','社員番号を入力して、お知らせの確認を記録できます。',isEditor()?'<button class="btn primary" data-edit-entity="notices" data-id="new">＋ お知らせを作成</button>':'')+`<section class="panel">${notices.map((n,i)=>`<button class="list-row" data-notice="${i}"><span class="badge">${esc(n.tag)}</span><span class="grow"><small>${esc(n.date)} · 全スタッフ</small>${esc(n.title)}</span></button>`).join('')}</section>`};
manual=function(){$('#main').innerHTML=title('院内マニュアル','大項目から中項目へ。必要な手順を順に探せます。')+`<div class="toolbar"><input class="search" id="manual-search" placeholder="タイトル・本文を検索" aria-label="マニュアル検索"></div><div id="manual-browse"></div>`;$('#manual-search').oninput=drawManual;drawManual()};
function drawManual(){const majors=[...new Set(manualCategories.map(c=>c.major))],middles=[...new Set(manualCategories.filter(c=>!manualMajor||c.major===manualMajor).map(c=>c.middle))];const q=$('#manual-search').value.toLowerCase(),docs=manualDocs.filter(d=>(!manualMajor||d.major===manualMajor)&&(!manualMiddle||d.middle===manualMiddle)&&(d.title+d.body).toLowerCase().includes(q));$('#manual-browse').innerHTML=`<section class="panel"><h2>大項目</h2><div class="category-buttons"><button class="btn ${!manualMajor?'primary':''}" data-major="">すべて</button>${majors.map(c=>`<button class="btn ${manualMajor===c?'primary':''}" data-major="${esc(c)}">${esc(c)}</button>`).join('')}</div><h3>中項目</h3><div class="category-buttons"><button class="btn ${!manualMiddle?'primary':''}" data-middle="">すべて</button>${middles.map(c=>`<button class="btn ${manualMiddle===c?'primary':''}" data-middle="${esc(c)}">${esc(c)}</button>`).join('')}</div></section><div class="section-head"><h2>${esc(manualMajor||'すべてのマニュアル')}${manualMiddle?' / '+esc(manualMiddle):''}</h2><small>${docs.length}件</small></div><div class="cards">${docs.map(d=>`<article class="item-card"><span class="badge">${esc(d.major)} / ${esc(d.middle)}</span><h3>${esc(d.title)}</h3><p class="help">${esc(d.version)}</p><button class="btn" data-doc="${d.id}">マニュアルを開く</button></article>`).join('')||'<p class="empty">該当するマニュアルはありません。</p>'}</div>`}
stock=function(mode){if(mode==='count'&&!allowed('inventory'))return;const count=mode==='count';modal(count?'棚卸しを記録':'物品を払い出す',`<form id="stock-form">${employeeField(count?'棚卸し担当者の社員番号':'払出者の社員番号')}${textField(count?'棚卸し担当者氏名':'払出者氏名','actorName')}<p class="help">デモ：00125 / 佐藤 花子</p>${choice('物品','item',goods.map(g=>g.name))}${count?area('調整理由','reason'):choice('払出先','floor',['1階','2階','3階'])}${textField(count?'確認した実数':'払出数量','qty','','number')}${formEnd('記録する')}</form>`);bindForm('#stock-form',f=>{const emp=employeeCheck(f.get('employeeNo'));if(emp.name!==f.get('actorName').trim())throw Error('社員番号と氏名が一致しません。');const g=goods.find(g=>g.name===f.get('item')),n=Number(f.get('qty'));if(!g||!Number.isSafeInteger(n)||n<(count?0:1))throw Error('数量を確認してください。');if(!count&&n>g.qty)throw Error('在庫数を超えています。');const before=g.qty;g.qty=count?n:g.qty-n;movements.unshift({id:uid(),date:today(),kind:count?'棚卸し':'払出',item:g.name,qty:count?n-before:n,unit:g.unit,employeeNo:emp.number,actorName:emp.name,from:g.floor,to:count?g.floor:f.get('floor'),reason:count?f.get('reason'):'',before,after:g.qty});if(!count&&g.id===1)usage[Number(f.get('floor')[0])-1]+=n;logChange(count?'棚卸し':'払出',g.id);finish('記録しました')})};
const baseInventory=inventory;inventory=function(){baseInventory();if(!allowed('inventory'))$('#main .title-row').insertAdjacentHTML('beforeend','<button class="btn primary" data-stock="issue">＋ 物品を払い出す</button>');$('#main').insertAdjacentHTML('beforeend',`<section class="panel spaced"><h2>払出・棚卸しの記録</h2>${table(['日付','区分','物品','数量','払出者・担当者','社員番号','移動先','理由'],movements.map(m=>[esc(m.date),m.kind,esc(m.item),m.qty+' '+esc(m.unit),esc(m.actorName),esc(m.employeeNo),esc(m.to),esc(m.reason)]))}</section>`)};
function calendarForm(existing=null){const e=existing||{};modal(existing?'予定を編集':'予定を追加',`<form id="calendar-form">${textField('予定名','title',e.title)}<div class="form-grid">${textField('日付','date',e.date||today(),'date')}${textField('時刻（終日も入力可）','time',e.time||'10:00')}</div>${choice('場所の指定方法','placeMode',['院内の部屋・施設','出張・任意入力'],e.kind==='出張'?'出張・任意入力':'院内の部屋・施設')}<div id="place-select">${choice('院内の部屋・施設','facility',places.map(p=>p.name),e.place)}</div><div id="place-free">${textField('出張先・その他の場所','freePlace',e.kind==='出張'?e.place:'','text',false)}</div>${formEnd()}</form>`);const form=$('#calendar-form');const toggle=()=>{$('#place-select').hidden=form.elements.placeMode.value!=='院内の部屋・施設';$('#place-free').hidden=!$('#place-select').hidden;form.elements.freePlace.required=$('#place-select').hidden;form.elements.facility.required=!$('#place-select').hidden};form.elements.placeMode.onchange=toggle;toggle();bindForm('#calendar-form',f=>{const obj={id:e.id||uid(),date:f.get('date'),time:f.get('time'),title:f.get('title'),place:f.get('placeMode')==='院内の部屋・施設'?f.get('facility'):f.get('freePlace'),kind:f.get('placeMode')==='院内の部屋・施設'?'院内':'出張'};if(existing)Object.assign(existing,obj);else events.push(obj);calendarYear=Number(obj.date.slice(0,4));month=Number(obj.date.slice(5,7));logChange('予定編集',obj.id);finish('予定を保存しました')})}
calendar=function(){const days=new Date(calendarYear,month,0).getDate(),start=new Date(calendarYear,month-1,1).getDay(),ym=`${calendarYear}-${String(month).padStart(2,'0')}`;$('#main').innerHTML=title('共有カレンダー','院内施設の予定と、決裁済みの出張をまとめて確認。',allowed('calendar')?'<button class="btn primary" data-v5-event>＋ 予定を追加</button>':'')+`<section class="panel"><div class="section-head"><button class="btn" data-cal-step="-1">前月</button><h2>${calendarYear}年 ${month}月</h2><button class="btn" data-cal-step="1">翌月</button></div><div class="calendar">${['日','月','火','水','木','金','土'].map(d=>`<div class="day head">${d}</div>`).join('')}${Array.from({length:start},()=>'<div class="day"></div>').join('')}${Array.from({length:days},(_,i)=>`<div class="day">${i+1}${events.filter(e=>e.date===`${ym}-${String(i+1).padStart(2,'0')}`).map(e=>`<span class="cal-event">${esc(e.title)}<br>${esc(e.place)}</span>`).join('')}</div>`).join('')}</div></section><section class="panel spaced"><h2>今月の予定</h2>${table(['日付','時刻','予定','場所','登録元'],events.filter(e=>e.date.startsWith(ym)).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[esc(e.date),esc(e.time),esc(e.title),esc(e.place),e.sourceId?'出張申請から自動登録':'手動登録']))}</section>`};
const schemas={
 employees:{label:'社員リスト',rows:()=>employees,key:'number',fields:[['number','社員番号','digits'],['name','氏名'],['dept','所属'],['active','利用中','bool']]},
 notices:{label:'院内お知らせ',rows:()=>notices,fields:[['title','タイトル'],['tag','カテゴリ','select',()=>cats('board')],['date','日付','date'],['body','内容','area']]},
 manuals:{label:'院内マニュアル',rows:()=>manualDocs,fields:[['title','タイトル'],['major','大項目','select',()=>[...new Set(manualCategories.map(x=>x.major))]],['middle','中項目','select',()=>[...new Set(manualCategories.map(x=>x.middle))]],['version','版'],['body','内容','area']]},
 goods:{label:'在庫品目',rows:()=>goods,fields:[['name','物品名'],['category','カテゴリ','select',()=>cats('inventory')],['floor','保管場所'],['qty','在庫数','number'],['unit','単位'],['low','補充の目安','number']]},
 categories:{label:'カテゴリ',rows:()=>categoryMaster,fields:[['group','対象機能','select',()=>Object.keys(namedGroups)],['name','カテゴリ名']]},
 manualCategories:{label:'マニュアル分類',rows:()=>manualCategories,fields:[['major','大項目'],['middle','中項目']]},
 places:{label:'部屋・施設',rows:()=>places,fields:[['name','施設名']]},
 events:{label:'共有カレンダー',rows:()=>events,fields:[['title','予定名'],['date','日付','date'],['time','時刻'],['place','場所'],['kind','種別','select',()=>['院内','出張']]]} ,
 movements:{label:'払出・棚卸し履歴',rows:()=>movements,readonly:true,fields:[['date','日付'],['kind','区分'],['item','物品'],['qty','数量','number'],['employeeNo','社員番号'],['actorName','担当者'],['from','保管場所'],['to','移動先'],['reason','理由']]},
 reads:{label:'お知らせ確認履歴',rows:()=>reads,readonly:true,fields:[['noticeId','お知らせID'],['number','社員番号'],['name','氏名'],['at','確認日時']]},
 audit:{label:'変更履歴',rows:()=>audit,readonly:true,fields:[['at','日時'],['actor','操作者'],['kind','操作'],['target','対象ID']]}
};
function fieldLabel(field,v){if(field[2]==='bool')return v?'有効':'停止';if(field[0]==='group')return namedGroups[v]||v;return String(v??'')}
function adminPage(){const tabs=[['records','申請・報告'],...Object.entries(schemas).map(([k,v])=>[k,v.label]),['limits','決裁金額設定']];$('#main').innerHTML=title('管理画面','デモの管理画面です。編集・取り込みは再読み込みでリセットされます。')+`<div class="admin-tabs">${tabs.map(([k,v])=>`<button class="btn ${adminTab===k?'primary':''}" data-admin-tab="${k}">${v}</button>`).join('')}</div><section class="panel" id="admin-content"></section>`;if(adminTab==='limits'){limitsView();return}if(adminTab==='records'){adminRecords();return}const cfg=schemas[adminTab];$('#admin-content').innerHTML=`<div class="section-head"><h2>${cfg.label}</h2>${!cfg.readonly?`<button class="btn primary" data-edit-entity="${adminTab}" data-id="new">＋ 追加</button>`:''}</div>${!cfg.readonly?`<div class="toolbar"><button class="btn" data-import="${adminTab}">Excel / CSVを取り込む</button><button class="btn" data-template="${adminTab}">Excelひな形</button></div>`:''}<div class="toolbar"><input class="search" id="admin-filter" placeholder="一覧を検索" aria-label="管理データ検索"><select id="admin-sort" aria-label="並べ替え">${options(cfg.fields.map(f=>f[0]),sortState.key)}</select><button class="btn" id="sort-direction">昇順 / 降順</button></div><div id="admin-table"></div>`;$('#admin-sort').innerHTML=cfg.fields.map(f=>`<option value="${f[0]}">${f[1]}順</option>`).join('');sortState.key=cfg.fields[0][0];const draw=()=>{const q=$('#admin-filter').value.toLowerCase(),rows=cfg.rows().filter(r=>cfg.fields.some(f=>String(r[f[0]]||'').toLowerCase().includes(q))).slice().sort((a,b)=>compare(a[sortState.key],b[sortState.key])*sortState.direction);$('#admin-table').innerHTML=table([...cfg.fields.map(f=>esc(f[1])),...(!cfg.readonly?['操作']:[])],rows.map(r=>[...cfg.fields.map(f=>esc(fieldLabel(f,r[f[0]]))),...(!cfg.readonly?[`<button class="btn" data-edit-entity="${adminTab}" data-id="${r.id}">編集</button>`]:[])]))};$('#admin-filter').oninput=draw;$('#admin-sort').onchange=e=>{sortState.key=e.target.value;draw()};$('#sort-direction').onclick=()=>{sortState.direction*=-1;draw()};draw()}
function compare(a,b){return typeof a==='number'&&typeof b==='number'?a-b:String(a??'').localeCompare(String(b??''),'ja',{numeric:true})}
function adminRecords(){$('#admin-content').innerHTML='<div class="section-head"><h2>すべての申請・報告</h2><button class="btn" data-export-approved>決裁済みCSV</button></div><div class="toolbar"><input class="search" id="admin-filter" aria-label="申請検索" placeholder="タイトル・社員番号で検索"><select id="admin-type" aria-label="申請種別"><option value="">すべての申請・報告</option>'+options(['approval','travel','incident','repair','ideas'])+'</select><select id="record-sort" aria-label="並べ替え"><option value="date">日付順</option><option value="cost">費用順</option><option value="title">タイトル順</option><option value="status">状態順</option></select><button class="btn" id="sort-direction">昇順 / 降順</button></div><div id="admin-table"></div>';$('#admin-type').innerHTML='<option value="">すべての申請・報告</option>'+modules.filter(m=>['approval','travel','incident','repair','ideas'].includes(m[0])).map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('');let direction=-1;const draw=()=>{const q=$('#admin-filter').value,type=$('#admin-type').value,key=$('#record-sort').value,list=records.filter(r=>visibleRecord(r)&&(!type||r.type===type)&&(r.title+String(r.employeeNo||'')).includes(q)).slice().sort((a,b)=>compare(a[key],b[key])*direction);$('#admin-table').innerHTML=table(['日付','種別','タイトル','申請者','費用','状態','操作'],list.map(r=>[esc(r.date),modules.find(m=>m[0]===r.type)[1],esc(r.title),r.type==='ideas'?'匿名':esc(r.applicantName||''),r.cost!=null?r.cost.toLocaleString()+' 円':'—',esc(r.status),`<button class="btn" data-detail="${r.id}">詳細</button> <button class="btn" data-v5-edit-record="${r.id}">編集</button>`]))};$('#admin-filter').oninput=draw;$('#admin-type').onchange=draw;$('#record-sort').onchange=draw;$('#sort-direction').onclick=()=>{direction*=-1;draw()};draw()}
function limitsView(){$('#admin-content').innerHTML=`<h2>稟議・出張の決裁金額</h2><p class="help">仮の設定値です。上限額ちょうどは、その段階で決裁します。変更は次回提出・再提出から適用します。</p><form id="limits-form"><div class="form-grid">${textField('上長のみで決裁できる上限（円）','low',thresholds.low,'number')}${textField('事務管理者までで決裁できる上限（円）','middle',thresholds.middle,'number')}</div><button type="submit" class="btn primary">金額を保存する</button><p class="form-error" role="alert"></p></form><div class="spaced">${table(['費用（税込）','決裁ルート'],[[`0 ～ ${thresholds.low.toLocaleString()} 円`,'上長'],[`${(thresholds.low+1).toLocaleString()} ～ ${thresholds.middle.toLocaleString()} 円`,'上長 → 事務管理者'],[`${(thresholds.middle+1).toLocaleString()} 円以上`,'上長 → 事務管理者 → 院長']])}</div><p class="help">インシデントの確認ルートは金額設定と独立しています。</p>`;bindForm('#limits-form',f=>{const low=Number(f.get('low')),middle=Number(f.get('middle'));if(!Number.isSafeInteger(low)||!Number.isSafeInteger(middle)||low<0||middle<=low||middle>9999999999)throw Error('上限額は整数で、事務管理者の上限を上長より高く設定してください。');thresholds={low,middle};logChange('決裁金額設定',`${low}/${middle}`);limitsView();toast('金額設定を保存しました。提出済みのルートは変わりません。')})}
function validateEntity(key,obj,id=null,allRows=null){const cfg=schemas[key],rows=allRows||cfg.rows();for(const f of cfg.fields){const [k,label,type]=f;if(type==='bool')continue;if(obj[k]==null||String(obj[k]).trim()==='')throw Error(label+'を入力してください。');if(type==='number'&&(!Number.isSafeInteger(obj[k])||obj[k]<0))throw Error(label+'は0以上の整数にしてください。');if(type==='digits'&&!/^[0-9]+$/.test(obj[k]))throw Error(label+'は半角数字にしてください。');if(type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(obj[k])||Number.isNaN(Date.parse(obj[k]))))throw Error(label+'はYYYY-MM-DD形式にしてください。');if(type==='select'&&!f[3]().includes(obj[k]))throw Error(label+'が登録リストにありません。')}const same=(keys)=>rows.some(r=>r.id!==id&&keys.every(k=>r[k]===obj[k]));if(key==='employees'&&same(['number']))throw Error('社員番号が重複しています。');if(['goods','places'].includes(key)&&same(['name']))throw Error('名称が重複しています。');if(key==='categories'&&same(['group','name']))throw Error('カテゴリが重複しています。');if(key==='manualCategories'&&same(['major','middle']))throw Error('分類が重複しています。');if(key==='manuals'&&!manualCategories.some(c=>c.major===obj.major&&c.middle===obj.middle))throw Error('大項目と中項目の組み合わせを確認してください。')}
function applyEntity(key,obj,existing){const rows=schemas[key].rows();const old=existing?{...existing}:null;if(existing)Object.assign(existing,obj);else rows.push(obj);if(key==='categories'&&old){for(const r of records)if(r.type===old.group&&r.category===old.name)r.category=obj.name;if(old.group==='inventory')for(const g of goods)if(g.category===old.name)g.category=obj.name;if(old.group==='board')for(const n of notices)if(n.tag===old.name)n.tag=obj.name;}if(key==='manualCategories'&&old)for(const d of manualDocs)if(d.major===old.major&&d.middle===old.middle){d.major=obj.major;d.middle=obj.middle}if(key==='goods'&&old&&obj.qty!==old.qty)movements.unshift({id:uid(),date:today(),kind:'管理者調整',item:obj.name,qty:obj.qty-old.qty,unit:obj.unit,employeeNo:'管理者',actorName:adminAccount.name,from:obj.floor,to:obj.floor,reason:'管理画面・取込からの数量更新',before:old.qty,after:obj.qty});logChange(schemas[key].label+'編集',obj.id)}
function editEntity(key,id){if(!isEditor())return;const cfg=schemas[key];if(!cfg||cfg.readonly)return;const r=id==='new'?null:cfg.rows().find(r=>r.id===Number(id));if(key==='events'){if(r?.sourceId){$('#dialog').close();newForm('travel',records.find(x=>x.id===r.sourceId));return}calendarForm(r);return}modal(cfg.label+'の'+(r?'編集':'追加'),`<form id="entity-form">${cfg.fields.map(f=>{const [k,label,type]=f,v=r?.[k]??(type==='bool'?true:'');if(type==='bool')return choice(label,k,['有効','停止'],v?'有効':'停止');if(type==='select')return choice(label,k,f[3](),v);if(type==='area')return area(label,k,v);if(type==='digits')return employeeField(label,k,v);return textField(label,k,v,type||'text')}).join('')}${r&&key==='categories'?'<p class="help">カテゴリ名を変更すると関連データの表示名にも反映します。</p>':''}${formEnd()}</form>`);if(key==='categories'){const input=$('#entity-form').elements.group;Array.from(input.options).forEach(o=>o.textContent=namedGroups[o.value]||o.value);if(r)input.disabled=true;}if(key==='manuals'){const f=$('#entity-form'),change=()=>{f.elements.middle.innerHTML=options(manualCategories.filter(c=>c.major===f.elements.major.value).map(c=>c.middle),r?.middle)};f.elements.major.onchange=change;change()}bindForm('#entity-form',f=>{const obj={id:r?.id||uid()};for(const [k,,type]of cfg.fields)obj[k]=type==='number'?Number(f.get(k)):type==='bool'?f.get(k)==='有効':String(f.get(k)??r?.[k]??'').trim();validateEntity(key,obj,r?.id);applyEntity(key,obj,r);finish('保存しました')})}
function csvText(rows){const safe=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return '\uFEFF'+rows.map(r=>r.map(safe).join(',')).join('\r\n')}
function downloadBlob(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportApproved(){if(!adminAccount)return;const list=records.filter(r=>['approval','travel'].includes(r.type)&&r.completed);if(!list.length){toast('決裁済みの申請はまだありません。');return}downloadBlob(csvText([['ID','種別','日付','社員番号','申請者','タイトル','カテゴリ','費用（税込）','費用の根拠','最終決裁者','決裁日時'],...list.map(r=>[r.id,r.type==='travel'?'出張':'稟議',r.date,r.employeeNo,r.applicantName,r.title,r.category,r.cost,r.costBasis,r.approvals.at(-1)?.name,r.approvals.at(-1)?.at])]),'ここもり_決裁済み.csv','text/csv;charset=utf-8');toast('決裁済みの申請をCSVで出力しました')}
let xlsxLoading;function ensureXlsx(){if(window.XLSX)return Promise.resolve(window.XLSX);return xlsxLoading??=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='vendor/xlsx.full.min.js';script.onload=()=>resolve(window.XLSX);script.onerror=()=>{xlsxLoading=null;reject(Error('Excel読み込み機能を読み込めませんでした。'))};document.head.append(script)})}
async function template(key){const cfg=schemas[key],X=await ensureXlsx(),wb=X.utils.book_new(),row=cfg.fields.map(f=>f[1]),ws=X.utils.aoa_to_sheet([row]);ws['!cols']=cfg.fields.map(()=>({wch:22}));X.utils.book_append_sheet(wb,ws,'取込データ');X.writeFile(wb,'ここもり_'+cfg.label+'_ひな形.xlsx')}
let importState=null;
async function importDialog(key){if(!isEditor())return;modal(schemas[key].label+'を取り込む',`<p class="help">Excel（.xlsx / .xls）またはCSVを選び、列を対応付けてから取り込みます。最大2MB・1,000行。変更はこのモック内のみです。</p><label class="file-drop">ファイルを選択<input id="import-file" type="file" accept=".xlsx,.xls,.csv"></label><p id="import-error" class="form-error" role="alert"></p><div id="import-config"></div>`);$('#import-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024)throw Error('ファイルは2MB以下にしてください。');const X=await ensureXlsx(),wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true});importState={key,wb};$('#import-config').innerHTML=choice('シート','sheet',wb.SheetNames)+`<div id="mapping"></div>`;$('#import-config select').onchange=()=>drawMapping($('#import-config select').value);drawMapping(wb.SheetNames[0])}catch(err){$('#import-error').textContent=err.message}}}
function drawMapping(sheet){const X=window.XLSX,{key,wb}=importState,cfg=schemas[key],data=X.utils.sheet_to_json(wb.Sheets[sheet],{header:1,defval:'',raw:false});if(data.length>1001){$('#mapping').innerHTML='<p class="form-error">1,000行以下にしてください。</p>';return}const headers=data[0]||[];importState.data=data.slice(1).filter(r=>r.some(x=>String(x).trim()));$('#mapping').innerHTML=`<form id="mapping-form"><div class="spaced">${table(['ポータルの項目','Excelの列'],cfg.fields.map(f=>[f[1],`<select name="${f[0]}" required><option value="">列を選択</option>${headers.map((h,i)=>`<option value="${i}" ${String(h)===f[1]||String(h)===f[0]?'selected':''}>${esc(h||'列'+(i+1))}</option>`).join('')}</select>`]))}</div><p class="help">社員リストは社員番号で更新、それ以外は新規追加です。社員番号の先頭ゼロはExcelで文字列として保持してください。利用中は「有効」「停止」で指定します。</p><button type="submit" class="btn primary">取り込み内容を確認</button><p role="alert" class="form-error"></p></form><div id="import-preview"></div>`;bindForm('#mapping-form',f=>{const staged=[],errors=[],shadow=cfg.rows().map(r=>({...r})),seen=new Set();importState.data.forEach((row,i)=>{try{const obj={id:-(i+1)};for(const [k,,type]of cfg.fields){let val=String(row[Number(f.get(k))]??'').trim();if(type==='number')val=val.replace(/,/g,'');if(type==='bool'&&!['有効','停止','true','false','1','0'].includes(val))throw Error('利用中は有効/停止で指定してください');obj[k]=type==='number'?(val===''?NaN:Number(val)):type==='bool'?['有効','true','1'].includes(val):val}let old=key==='employees'?shadow.find(r=>r.number===obj.number):null;if(key==='employees'){if(seen.has(obj.number))throw Error('ファイル内で社員番号が重複しています');seen.add(obj.number)}if(old)obj.id=old.id;validateEntity(key,obj,old?.id,shadow);if(old)Object.assign(old,obj);else shadow.push(obj);staged.push({obj,existingId:old?.id})}catch(err){errors.push(`${i+2}行目：${err.message}`)}});importState.staged=staged;$('#import-preview').innerHTML=`<h3 class="spaced">確認：${staged.length}件 / エラー ${errors.length}件</h3>${errors.length?'<div class="form-error">'+errors.map(esc).join('<br>')+'</div>':''}${table(cfg.fields.map(f=>f[1]),staged.slice(0,20).map(({obj})=>cfg.fields.map(f=>esc(fieldLabel(f,obj[f[0]])))))}<p class="help">プレビューは先頭20件です。エラーがある場合は一件も反映しません。</p><button class="btn primary" id="apply-import" ${errors.length||!staged.length?'disabled':''}>${staged.length}件を反映する</button>`;$('#apply-import').onclick=()=>{if(errors.length||!isEditor())return;for(const {obj,existingId}of staged){const existing=cfg.rows().find(r=>r.id===existingId);if(!existing)obj.id=uid();applyEntity(key,obj,existing)}finish('取り込みを反映しました')}})}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;const handled=['stock','major','middle','doc','v5Approve','v5Return','v5EditRecord','addReceipts','adminTab','editEntity','v5Event','calStep','exportApproved','import','template'];if(!handled.some(k=>k in d))return;e.stopImmediatePropagation();try{if(d.stock){stock(d.stock);return}if('major'in d){manualMajor=d.major;manualMiddle='';drawManual();return}if('middle'in d){manualMiddle=d.middle;drawManual();return}if(d.doc){openManual(Number(d.doc));return}if(d.calStep){month+=Number(d.calStep);if(month<1){month=12;calendarYear--}if(month>12){month=1;calendarYear++}calendar();return}if(d.v5EditRecord){const r=records.find(x=>x.id===Number(d.v5EditRecord));if(!r||!(isEditor()||submittedHere.has(r.id)))return;$('#dialog').close();newForm(r.type,r);return}if(!adminAccount&&!d.addReceipts)throw Error('管理者用ログインが必要です。');if(d.v5Approve){approveRecord(Number(d.v5Approve));finish('確認・決裁を記録しました');return}if(d.v5Return){const r=records.find(x=>x.id===Number(d.v5Return));if(!approvalAllowed(r))throw Error('差し戻し権限がありません。');modal('差し戻し',`<form id="return-form">${area('理由','reason')}${formEnd('差し戻す')}</form>`);bindForm('#return-form',f=>{r.returned=true;r.returnReason=f.get('reason');setStatus(r);logChange('差し戻し',r.id);finish('差し戻しました')});return}if(d.addReceipts){const r=records.find(x=>x.id===Number(d.addReceipts));if(!(isEditor()||submittedHere.has(r.id))||r.type!=='travel')return;modal('領収書を追加',`<form id="receipt-form">${attachmentInputs('travel',r)}<p class="help">金額・決裁状態は変更せず、領収書だけを追加します。</p>${formEnd('領収書を追加')}</form>`);bindForm('#receipt-form',async(f,form)=>{r.attachments=await collectFiles(form,r.attachments);logChange('領収書追加',r.id);finish('領収書を追加しました')});return}if(d.exportApproved!==undefined){exportApproved();return}if(!isEditor())return;if(d.adminTab){adminTab=d.adminTab;adminPage();return}if(d.editEntity){editEntity(d.editEntity,d.id);return}if(d.v5Event!==undefined){calendarForm();return}if(d.import){await importDialog(d.import);return}if(d.template){await template(d.template);return}}catch(err){toast(err.message)}},true);
render();
