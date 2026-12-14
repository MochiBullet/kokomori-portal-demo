/* Submitted proposals are immutable until returned; this is an in-memory demo. */
const editGrants=new Map(),proposalViewers=new Set();
const purchaseRequest=r=>r.type==='approval'&&r.requestKind==='物品購入';
const balances=goods.map(g=>({goodId:g.id,location:g.floor,qty:g.qty}));
const receiptCount=r=>movements.filter(m=>m.sourceId===r.id&&m.kind==='入庫').reduce((a,m)=>a+m.qty,0);
const remaining=r=>Math.max(0,Number(r.itemQty||0)-receiptCount(r));
function refreshProgress(r){if(purchaseRequest(r)&&r.completed){r.purchaseStage=remaining(r)===0?'入庫済み':receiptCount(r)>0?'一部入庫・購入待ち':'購入待ち';r.status='決裁済み・'+r.purchaseStage}return r}
for(const r of records.filter(r=>r.type==='approval'))Object.assign(r,{requestKind:'物品購入',itemName:'ナースステーション用チェア',itemQty:3,itemUnit:'脚',plannedLocation:'2階病棟',goodId:''});
const canEditProposal=r=>r?.type==='approval'&&r.returned&&!r.completed;
function assertProposalEdit(r,number){if(!canEditProposal(r))throw Error('提出済みの稟議は編集できません。差し戻し後に申請者本人が修正してください。');if(editGrants.get(r.id)!==r.employeeNo||number!==r.employeeNo)throw Error('申請者の社員番号を照合してください。')}
function grantProposalEdit(r){if(!canEditProposal(r)){toast('確認中・決裁済みの稟議は編集できません。');return}modal('差し戻された稟議を修正',`<form id="owner-check-form">${employeeField('申請者本人の社員番号')}<p class="help">申請時の社員番号と照合します。モックでの番号照合であり、本番の本人認証は未実装です。</p>${formEnd('照合して修正する')}</form>`);bindForm('#owner-check-form',f=>{const emp=employeeCheck(f.get('employeeNo'));if(emp.number!==r.employeeNo)throw Error('この稟議の申請者と一致しません。');editGrants.set(r.id,emp.number);submittedHere.add(r.id);newForm('approval',r)})}
const visibleBeforePurchase=visibleRecord;visibleRecord=function(r){return visibleBeforePurchase(r)||proposalViewers.has(r.id)};
function viewMyProposals(){modal('自分の稟議を確認',`<form id="my-proposals-form">${employeeField('申請時の社員番号')}<p class="help">デモ番号：00125 / 00126 / 00127。本番の本人認証は未実装です。</p>${formEnd('稟議を表示')}</form><div id="my-proposals"></div>`);bindForm('#my-proposals-form',f=>{const emp=employeeCheck(f.get('employeeNo')),list=records.filter(r=>r.type==='approval'&&r.employeeNo===emp.number);list.forEach(r=>proposalViewers.add(r.id));$('#my-proposals').innerHTML=table(['件名','進捗','操作'],list.map(r=>[esc(r.title),esc(r.status),`<button class="btn" data-purchase-detail="${r.id}">詳細を確認</button>`]))})}
const formBeforePurchase=newForm;
newForm=function(type,existing=null){if(type==='approval'&&existing){if(!canEditProposal(existing)){toast('稟議は差し戻された場合のみ編集できます。');return}if(editGrants.get(existing.id)!==existing.employeeNo){grantProposalEdit(existing);return}}formBeforePurchase(type,existing);if(type!=='approval')return;const form=$('#record-form'),r=existing||{};const selection=`<label>登録済みの物品<select name="goodId"><option value="">新しい物品（決裁・入庫時に自動登録）</option>${goods.map(g=>`<option value="${g.id}" ${String(r.goodId)===String(g.id)?'selected':''}>${esc(g.name)}（${esc(g.unit)}）</option>`).join('')}</select></label>`;const fieldset=document.createElement('fieldset');fieldset.id='purchase-fields';fieldset.innerHTML=`<legend>申請区分・購入物品</legend>${choice('申請区分','requestKind',['物品購入','その他'],r.requestKind||'物品購入')}<div id="purchase-item-fields">${selection}${textField('物品名','itemName',r.itemName||'')}<div class="form-grid">${textField('購入予定数量','itemQty',r.itemQty||1,'number')}${textField('単位','itemUnit',r.itemUnit||'個')}</div>${textField('配置予定先・保管場所','plannedLocation',r.plannedLocation||'中央倉庫')}<p class="help">決裁後、入庫時にこの内容を使って物品リストへ登録します。</p></div>`;form.elements.cost.closest('fieldset').before(fieldset);const toggle=()=>{const on=form.elements.requestKind.value==='物品購入';$('#purchase-item-fields').hidden=!on;for(const k of ['itemName','itemQty','itemUnit','plannedLocation']){form.elements[k].required=on;form.elements[k].disabled=!on}};form.elements.requestKind.onchange=toggle;form.elements.goodId.onchange=()=>{const g=goods.find(g=>String(g.id)===form.elements.goodId.value);if(g){form.elements.itemName.value=g.name;form.elements.itemUnit.value=g.unit;form.elements.plannedLocation.value=g.floor}form.elements.itemName.readOnly=!!g;form.elements.itemUnit.readOnly=!!g};toggle();form.elements.goodId.onchange();if(existing){form.elements.employeeNo.readOnly=true;form.elements.applicantName.readOnly=true;}}
const detailBeforePurchase=detail;detail=function(id){const r=records.find(r=>r.id===id);if(!r||!visibleRecord(r))return;refreshProgress(r);detailBeforePurchase(id);if(r.type!=='approval')return;const edit=$('#dialog-body [data-v5-edit-record]');if(edit)edit.remove();$('#dialog-body').insertAdjacentHTML('beforeend',`<section class="proposal-lock"><strong>${r.returned?'差し戻し：本人の修正待ち':'提出済み：編集ロック中'}</strong><p class="help">${r.returned?'申請者の社員番号を照合した後、修正・再提出できます。':'上長確認中と決裁後は、管理者も申請内容を変更できません。'}</p>${canEditProposal(r)?`<button class="btn" data-owner-edit="${r.id}">申請者本人が修正する</button>`:''}</section>${purchaseRequest(r)?`<section class="manual-download-panel"><h3>物品購入の進捗</h3>${table(['物品','予定数量','入庫済み','配置予定先'],[[esc(r.itemName),r.itemQty+' '+esc(r.itemUnit),receiptCount(r)+' '+esc(r.itemUnit),esc(r.plannedLocation)]])}<p class="route-hint">${esc(r.completed?r.purchaseStage:'決裁後に購入待ちになります')}</p>${r.completed&&remaining(r)>0?`<button class="btn primary" data-receive-purchase="${r.id}">購入後：物品リストに追加</button>`:''}</section>`:''}`)};
const approveBeforePurchase=approveRecord;approveRecord=function(id){approveBeforePurchase(id);refreshProgress(records.find(r=>r.id===id))};
const listBeforePurchase=listing;listing=function(){records.forEach(refreshProgress);listBeforePurchase();if(page==='approval')$('#main .toolbar').insertAdjacentHTML('beforeend','<button class="btn" data-my-proposals>自分の稟議を確認</button>')};
function balance(goodId,location){return balances.find(b=>b.goodId===goodId&&b.location===location)}
function setBalance(goodId,location,qty){if(!Number.isSafeInteger(qty)||qty<0)throw Error('配置数が不正です。');const b=balance(goodId,location);if(b)b.qty=qty;else balances.push({goodId,location,qty});const g=goods.find(g=>g.id===goodId);if(g)g.qty=balances.filter(x=>x.goodId===goodId).reduce((s,x)=>s+x.qty,0)}
function positiveInteger(value){const n=Number(value);if(!Number.isSafeInteger(n)||n<1)throw Error('数量は1以上の整数を入力してください。');return n}
function receivePurchase(id){const r=records.find(r=>r.id===id);if(!r||!purchaseRequest(r)||!r.completed||remaining(r)===0||!visibleRecord(r))return;modal('購入物品を登録・入庫',`<form id="receive-form"><p class="route-hint">${esc(r.itemName)} / 未入庫 ${remaining(r)} ${esc(r.itemUnit)}</p><p class="help">物品名・単位・カテゴリを稟議から引き継ぎます。同じ物品は既存の物品リストへ加算します。</p>${employeeField('入庫担当者の社員番号')}${textField('入庫日','receivedDate',today(),'date')}${textField('実際に入庫した数量','receivedQty',remaining(r),'number')}${textField('配置先・保管場所','location',r.plannedLocation)}${formEnd('物品リストに追加して入庫を記録')}</form>`);bindForm('#receive-form',f=>{const emp=employeeCheck(f.get('employeeNo'));commitReceipt(r,{qty:positiveInteger(f.get('receivedQty')),date:f.get('receivedDate'),location:f.get('location').trim(),emp});finish('物品リスト・入庫履歴・配置数に反映しました')})}
function commitReceipt(r,{qty,date,location,emp}){if(!purchaseRequest(r)||!r.completed||!Number.isSafeInteger(qty)||qty<1||qty>remaining(r))throw Error('決裁済みの未入庫数量を超えています。二重登録がないか確認してください。');if(!location||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('入庫日と配置先を入力してください。');let g=goods.find(g=>g.id===r.registeredGoodId)||goods.find(g=>String(g.id)===String(r.goodId))||goods.find(g=>g.name===r.itemName&&g.unit===r.itemUnit);if(!g){g={id:uid(),name:r.itemName,category:r.category,unit:r.itemUnit,qty:0,floor:location,low:0};goods.push(g);if(!cats('inventory').includes(r.category))categoryMaster.push({id:uid(),group:'inventory',name:r.category})}const before=balance(g.id,location)?.qty||0;setBalance(g.id,location,before+qty);r.registeredGoodId=g.id;movements.unshift({id:uid(),goodId:g.id,sourceId:r.id,date,kind:'入庫',item:g.name,qty,unit:g.unit,employeeNo:emp.number,actorName:emp.name,from:'購入先',to:location,reason:'稟議 #'+r.id+' '+r.title,before,after:before+qty});refreshProgress(r);logChange('稟議から入庫',r.id)}
stock=function(mode){const count=mode==='count';if(count&&!allowed('inventory'))return;modal(count?'配置先ごとの棚卸し':'物品の払出・配置',`<form id="stock-form">${employeeField(count?'棚卸し担当者の社員番号':'払出者の社員番号')}${textField('担当者氏名','actorName')}${textField('記録日','date',today(),'date')}<label>物品<select name="goodId">${goods.map(g=>`<option value="${g.id}">${esc(g.name)}（${esc(g.unit)}）</option>`).join('')}</select></label><label>${count?'棚卸しする場所':'払出元'}<select name="from"></select></label>${count?`${textField('確認した実数','qty','','number')}${area('調整理由','reason')}`:`${textField('払出先・配置先','to','','text')}${textField('払出数量','qty','','number')}${area('備考','reason','',false)}<p class="help">払出は場所間の移動として記録します。院内総数は変わりません。</p>`}${formEnd('記録する')}</form>`);const form=$('#stock-form');const selectLocations=()=>{const id=Number(form.elements.goodId.value);form.elements.from.innerHTML=balances.filter(b=>b.goodId===id).map(b=>`<option value="${esc(b.location)}">${esc(b.location)}（${b.qty}）</option>`).join('')};form.elements.goodId.onchange=selectLocations;selectLocations();bindForm('#stock-form',f=>{const emp=employeeCheck(f.get('employeeNo'));if(emp.name!==f.get('actorName').trim())throw Error('社員番号と氏名が一致しません。');const g=goods.find(g=>g.id===Number(f.get('goodId'))),from=f.get('from'),b=g&&balance(g.id,from),n=Number(f.get('qty')),to=count?from:f.get('to').trim();if(!b||!Number.isSafeInteger(n)||n<(count?0:1))throw Error('物品・場所・数量を確認してください。');if(!count&&(!to||to===from||n>b.qty))throw Error('払出元と異なる配置先、在庫以下の数量を指定してください。');const before=b.qty;setBalance(g.id,from,count?n:before-n);if(!count)setBalance(g.id,to,(balance(g.id,to)?.qty||0)+n);movements.unshift({id:uid(),goodId:g.id,date:f.get('date'),kind:count?'棚卸し':'払出',item:g.name,qty:count?n-before:n,unit:g.unit,employeeNo:emp.number,actorName:emp.name,from,to,reason:f.get('reason')||'',before,after:balance(g.id,from).qty});logChange(count?'棚卸し':'払出',g.id);finish('履歴と配置数を更新しました')})};
function aggregateMoves(list){const groups=new Map();for(const m of list){const key=[m.goodId,m.item,m.to,m.unit].join('|');if(!groups.has(key))groups.set(key,{item:m.item,location:m.to,unit:m.unit,incoming:0,issued:0,adjust:0});const row=groups.get(key);if(m.kind==='入庫')row.incoming+=m.qty;else if(m.kind==='払出')row.issued+=m.qty;else row.adjust+=m.qty}return [...groups.values()]}
const inventoryListState = { query: '', order: 'match' };
const inventoryNameOrder = new Intl.Collator('ja', {numeric: true, sensitivity: 'base'});

function normalizeInventoryText(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .trim().replace(/\s+/g, ' ');
}

function inventoryMatchRank(name, fields, query, terms) {
  if (!terms.every(term => fields.some(field => field.includes(term)))) return Infinity;
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  if (terms.every(term => name.includes(term))) return 3;
  return 4;
}

function drawInventoryItems() {
  const query = normalizeInventoryText(inventoryListState.query);
  const terms = query.split(' ').filter(Boolean);
  const locations = new Map();
  for (const entry of balances) {
    if (entry.qty <= 0) continue;
    if (!locations.has(entry.goodId)) locations.set(entry.goodId, []);
    locations.get(entry.goodId).push(entry);
  }
  const matches = [];
  for (const good of goods) {
    const placements = locations.get(good.id) || [];
    const name = normalizeInventoryText(good.name);
    const fields = [name, normalizeInventoryText(good.category), ...placements.map(entry => normalizeInventoryText(entry.location))];
    const rank = inventoryMatchRank(name, fields, query, terms);
    if (Number.isFinite(rank)) matches.push({good, placements, rank});
  }
  const order = inventoryListState.order;
  if (order !== 'match' || query) {
    matches.sort((left, right) => {
      let difference = 0;
      if (order === 'match') difference = left.rank - right.rank;
      if (order === 'quantity-asc') difference = left.good.qty - right.good.qty;
      if (order === 'quantity-desc') difference = right.good.qty - left.good.qty;
      return difference || inventoryNameOrder.compare(left.good.name, right.good.name) || left.good.id - right.good.id;
    });
  }
  $('#inventory-result-count').textContent = `${matches.length} / ${goods.length} 品目`;
  const rows = matches.map(({good, placements}) => [
    esc(good.name), esc(good.category), good.qty + ' ' + esc(good.unit),
    placements.map(entry => esc(entry.location) + '：' + entry.qty + ' ' + esc(good.unit)).join('<br>') || '在庫なし',
    `<button class="btn issue-item" data-issue-item="${good.id}" ${good.qty === 0 ? 'disabled' : ''}>払い出す</button>`
  ]);
  $('#inventory-results').innerHTML = query && !rows.length
    ? '<p class="empty">一致する物品はありません。検索語を変えてください。</p>'
    : table(['物品','カテゴリ','院内総数','配置先ごとの数量','操作'], rows);
}

inventory = function() {
  $('#main').innerHTML = title('在庫・棚卸し', '稟議からの入庫、払出、現在の配置をまとめて確認できます。',
    '<button class="btn primary" data-stock="issue">＋ 物品を払い出す</button>') + `
    <div class="stats"><div class="stat mint"><small>管理品目</small><strong>${goods.length} 品目</strong></div><div class="stat blue"><small>購入・入庫待ちの稟議</small><strong>${records.filter(r=>purchaseRequest(r)&&r.completed&&remaining(r)>0).length} 件</strong></div><div class="stat yellow"><small>入庫・払出の履歴</small><strong>${movements.length} 件</strong></div></div><section class="panel"><div class="section-head"><h2>現在の物品・配置数</h2>${allowed('inventory')?'<button class="btn" data-stock="count">棚卸しを記録</button>':''}</div>
    <div class="toolbar">
      <label class="search">在庫を検索<input id="inventory-search" type="search" placeholder="物品名・カテゴリ・配置先の一部" aria-controls="inventory-results"></label>
      <label>並べ替え<select id="inventory-order" aria-controls="inventory-results">
        <option value="match">一致度順</option><option value="name">物品名順</option>
        <option value="quantity-asc">在庫数が少ない順</option><option value="quantity-desc">在庫数が多い順</option>
      </select></label>
    </div>
    <p class="help" id="inventory-result-count" role="status"></p>
    <div id="inventory-results"></div></section>
    <section class="panel spaced"><h2>入庫・払出の集計</h2><div class="toolbar"><label>開始日<input id="movement-from" type="date"></label><label>終了日<input id="movement-to" type="date"></label><label>物品<select id="movement-item"><option value="">すべて</option>${goods.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label></div><p class="help">集計は指定期間の入庫数と払出先への移動数です。実際の消費量とは区別します。現在の配置数は期間にかかわらない最新の数量です。</p><div id="movement-totals"></div><h3 class="spaced">入庫・払出・棚卸しの履歴</h3><div id="movement-history"></div></section>`;
  const search = $('#inventory-search'), order = $('#inventory-order');
  search.value = inventoryListState.query;
  order.value = inventoryListState.order;
  search.oninput = () => { inventoryListState.query = search.value; drawInventoryItems(); };
  order.onchange = () => { inventoryListState.order = order.value; drawInventoryItems(); };
  drawInventoryItems();
  for (const id of ['#movement-from','#movement-to','#movement-item']) $(id).oninput = drawMovements;
  drawMovements();
};
function drawMovements(){const from=$('#movement-from').value,to=$('#movement-to').value,item=$('#movement-item').value;if(from&&to&&from>to){$('#movement-totals').innerHTML='<p class="form-error">開始日を終了日以前にしてください。</p>';$('#movement-history').innerHTML='';return}const list=movements.filter(m=>(!from||m.date>=from)&&(!to||m.date<=to)&&(!item||String(m.goodId)===item)).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);$('#movement-totals').innerHTML=table(['物品','入庫・払出先','入庫数','払出数','棚卸し等の増減'],aggregateMoves(list).map(m=>[esc(m.item),esc(m.location),m.incoming+' '+esc(m.unit),m.issued+' '+esc(m.unit),m.adjust+' '+esc(m.unit)]));$('#movement-history').innerHTML=table(['日付','区分','物品','数量','移動元','配置先','担当者','社員番号','稟議・理由'],list.map(m=>[esc(m.date),esc(m.kind),esc(m.item),m.qty+' '+esc(m.unit),esc(m.from),esc(m.to),esc(m.actorName),esc(m.employeeNo),esc(m.reason)]))}
const applyBeforeBalances=applyEntity;applyEntity=function(key,obj,existing){if(key!=='goods')return applyBeforeBalances(key,obj,existing);const prev=existing?{...existing}:null;const delta=Number(obj.qty)-(prev?.qty||0),loc=prev?.floor||obj.floor;const b=balance(obj.id,loc);if(prev&&delta<0&&(b?.qty||0)+delta<0)throw Error('他の配置先に在庫があります。在庫・棚卸し画面から場所ごとに調整してください。');applyBeforeBalances(key,obj,existing);if(!prev){setBalance(obj.id,obj.floor,obj.qty);if(obj.qty)movements.unshift({id:uid(),goodId:obj.id,date:today(),kind:'管理者調整',item:obj.name,qty:obj.qty,unit:obj.unit,employeeNo:'管理者',actorName:adminAccount.name,from:'初期登録',to:obj.floor,reason:'物品の初期登録',before:0,after:obj.qty})}else{if(delta)setBalance(obj.id,loc,(b?.qty||0)+delta);if(prev.floor!==obj.floor){const move=balance(obj.id,prev.floor);if(move?.qty){const n=move.qty;setBalance(obj.id,prev.floor,0);setBalance(obj.id,obj.floor,(balance(obj.id,obj.floor)?.qty||0)+n);movements.unshift({id:uid(),goodId:obj.id,date:today(),kind:'払出',item:obj.name,qty:n,unit:obj.unit,employeeNo:'管理者',actorName:adminAccount.name,from:prev.floor,to:obj.floor,reason:'保管場所の変更',before:n,after:0})}}if(delta){const m=movements.find(m=>m.kind==='管理者調整'&&m.goodId==null&&m.item===obj.name);if(m)m.goodId=obj.id}}};
const adminBeforeColors=adminPage;adminPage=function(){adminBeforeColors();const colors={records:'blue',goods:'mint',movements:'mint',notices:'yellow',reads:'yellow',manuals:'purple',manualCategories:'purple',events:'cyan',places:'cyan',limits:'blue'};$('#admin-content').dataset.theme=colors[adminTab]||'mint'};
adminRecords=function(){$('#admin-content').innerHTML='<div class="section-head"><h2>申請・報告の一覧</h2><button class="btn" data-export-approved>決裁済みCSV</button></div><div class="toolbar"><input class="search" id="admin-filter" placeholder="タイトル・社員番号で検索" aria-label="申請検索"><select id="admin-type" aria-label="申請種別"><option value="">すべての申請・報告</option>'+modules.filter(m=>['approval','travel','incident','repair','ideas'].includes(m[0])).map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('')+'</select><select id="record-sort" aria-label="並べ替え"><option value="date">日付順</option><option value="cost">費用順</option><option value="title">タイトル順</option><option value="status">進捗順</option></select><button class="btn" id="sort-direction">昇順 / 降順</button></div><div id="admin-table"></div>';let direction=-1;const draw=()=>{records.forEach(refreshProgress);const type=$('#admin-type').value,q=$('#admin-filter').value,key=$('#record-sort').value,list=records.filter(r=>visibleRecord(r)&&(!type||r.type===type)&&(r.title+String(r.employeeNo||'')).includes(q)).slice().sort((a,b)=>compare(a[key],b[key])*direction);$('#admin-content').dataset.theme=modules.find(m=>m[0]===type)?.[3]||'blue';$('#admin-table').innerHTML=table(['日付','種別','タイトル','申請者','費用','進捗','操作'],list.map(r=>[esc(r.date),`<span class="badge ${modules.find(m=>m[0]===r.type)[3]}">${modules.find(m=>m[0]===r.type)[1]}</span>`,esc(r.title),r.type==='ideas'?'匿名':esc(r.applicantName),r.cost!=null?r.cost.toLocaleString()+' 円':'—',esc(r.status),`<button class="btn" data-detail="${r.id}">詳細</button> ${r.type==='incident'?'':r.type==='approval'?canEditProposal(r)?`<button class="btn" data-owner-edit="${r.id}">本人修正</button>`:'<span class="locked-label">編集不可</span>':`<button class="btn" data-v5-edit-record="${r.id}">編集</button>`}${purchaseRequest(r)&&r.completed&&remaining(r)>0?`<button class="btn" data-receive-purchase="${r.id}">物品リストに追加</button>`:''}`]));$('#admin-table').querySelectorAll('tbody tr').forEach((tr,i)=>tr.dataset.kind=list[i]?.type||'')};$('#admin-filter').oninput=draw;$('#admin-type').onchange=draw;$('#record-sort').onchange=draw;$('#sort-direction').onclick=()=>{direction*=-1;draw()};draw()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.ownerEdit){grantProposalEdit(records.find(r=>r.id===Number(d.ownerEdit)));return}if(d.receivePurchase){receivePurchase(Number(d.receivePurchase));return}if('myProposals'in d){viewMyProposals();return}if(d.purchaseDetail){detail(Number(d.purchaseDetail));return}});
render();
