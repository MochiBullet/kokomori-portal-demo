/* Hospital incident workbook. All entries use the portal's existing in-memory records. */
const incidentReport = (() => {
  const master = incidentWorkbook;
  const explanations = [['Patient', '患者説明'], ['Family', '家族説明']];
  const progress = [['Doctor', '主治医'], ['Supervisor', '所属長'], ['Risk', 'リスクマネジャー'], ['Director', '院長'], ['Grm', 'GRM']];
  const finalReports = [['Director', '院長'], ['Grm', 'GRM'], ['Chief', '所属部長'], ...progress.slice(0, 3)];
  const stamps = [['Director','院長'],['Grm','GRM'],['Chief','所属部長'],['Supervisor','所属長'],['Risk','RM']];
  const officeTasks = [['mgrMeasuresEntered','対策と検討への入力'],['mgrStatsEntered','統計表への入力']];
  const staffDepartments = {'00125':'グリーン病棟','00126':'ブルー病棟','00127':'医事課'};
  const stampRoles = {director:'Director',grm:'Grm',chief:'Chief',manager:'Supervisor',risk:'Risk'};
  let staffNumber='00125', selectedYear=null, selectedMonth='', currentSheet='data', lastActor='';
  let sortColumn='A', sortDirection=1;
  let listPosition=null;
  const compareCells=new Intl.Collator('ja',{numeric:true,sensitivity:'base'});
  const listFilters = {query:'',major:'',status:'all',columns:{}};

  function actor() {
    if(adminAccount) return {id:'account:'+adminAccount.id+(adminAccount.incidentDepartment?':'+adminAccount.incidentDepartment:''),
      name:adminAccount.name, job:adminAccount.id, department:adminAccount.incidentDepartment||'',number:''};
    const person=employees.find(e=>e.number===staffNumber && e.active) || employees.find(e=>e.active);
    if(!person) return {id:'',name:'',job:'staff',number:'',department:''};
    return {id:'staff:'+person.number,name:person.name,job:'staff',number:person.number,department:staffDepartments[person.number]||person.dept};
  }
  function rights(record) {
    const who=actor(), dept=record?.incident?.department || (master.departments.includes(record?.dept)?record.dept:staffDepartments[record?.employeeNo]);
    const originalStaff=record && (record.demoSample||submittedHere.has(record.id))?'staff:'+record.employeeNo:'';
    const owner=!!(record && who.id) && who.id===(record.incidentOwner || originalStaff);
    const scoped=['manager','risk','chief'].includes(who.job);
    const assigned=!scoped || who.department===dept;
    const manager=assigned && ['manager','risk','chief','director','grm','safety'].includes(who.job);
    const analysis=owner || assigned && ['manager','risk'].includes(who.job);
    return {owner, assigned, contact:owner || (assigned&&['manager','risk'].includes(who.job)),
      analysis, management:manager, safety:who.job==='safety', office:who.job==='office',
      register:who.job==='office'||who.job==='safety'||(assigned&&who.job==='risk'),
      stamp:assigned?stampRoles[who.job]:'',visible:!!record && (owner||record.demoSample||manager||who.job==='office')};
  }
  const initialKeys=['patientName','age','sex','restraint','diagnosis','profession','department','practice','tenure',
    'occurredDate','occurredTime','placeGroup','place','placeOther','major','middle','minor','situation','immediate','level','initialAssignee','immediateAssignee'];
  const contactKeys=(prefix,entries)=>entries.flatMap(([key])=>['Status','Date','Time','Assignee'].map(suffix=>prefix+key+suffix));
  function contactStem(prefix,key) {
    return (prefix==='mgrFinal' && ['Supervisor','Risk'].includes(key) ? 'progress' : prefix) + key;
  }
  const factorKeys=master.factors.flatMap(f=>['','Note','Action'].map(suffix=>'factor_'+f.key+suffix));
  const factorAssignees=master.factors.flatMap(f=>['Assignee','ActionAssignee'].map(suffix=>'factor_'+f.key+suffix));
  const reviewKeys=['mgrMain','mgrMainAssignee','mgrCondition','mgrConditionAssignee','mgrConditionNote',...contactKeys('mgrExplain',explanations),
    ...contactKeys('mgrFinal',finalReports.filter(([key])=>!['Supervisor','Risk'].includes(key)))];
  function permitted(record,mode) {
    const r=rights(record);
    if(!record || mode==='correct') return new Set(!record||r.owner ? initialKeys : []);
    return new Set([...(r.contact?[...contactKeys('explain',explanations),...contactKeys('progress',progress)]:[]),
      ...(r.analysis?[...factorKeys,...factorAssignees,...(reportData(record).previousMeasure?['previousMeasureAssignee']:[])]:[]),...(r.management?reviewKeys:[]),
      ...(r.stamp?['mgrStamp'+r.stamp+'Assignee']:[]),...(r.safety?['analysisReviewAssignee']:[]),
      ...(r.office?officeTasks.flatMap(([key])=>[key,key+'Assignee']):[]),
      ...(r.register?['registerSerious','registerSeriousAssignee','registerOther','registerOtherAssignee']:[])]);
  }
  const jpDate = new Intl.DateTimeFormat('ja-JP-u-ca-japanese', {
    era: 'long', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC'
  });
  const codeIndex = new Map();
  for (const [major, groups] of Object.entries(master.categories)) {
    for (const [middle, codes] of Object.entries(groups)) {
      for (const [code, description] of Object.entries(codes)) codeIndex.set(code, {major, middle, description});
    }
  }

  function dateLabel(date) {
    if (!date) return '';
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isNaN(parsed.valueOf()) ? date : jpDate.format(parsed);
  }

  function reportData(record) {
    if (!record) return {};
    const data = {
      reporterNumber: record.employeeNo || '', reporterName: record.applicantName || '',
      department: record.dept || '', occurredDate: record.date || '',
      situation: record.body || '', ...record.incident
    };
    if (!record.incident) {
      if (record.countermeasure) data.previousMeasure = record.countermeasure;
      if (record.category) {
        const group = Object.keys(master.categories).find(name => Object.hasOwn(master.categories[name],record.category));
        if (group) { data.major = group; data.middle = record.category; }
        else data.previousCategory = record.category;
      }
    }
    const code = codeIndex.get(data.minor);
    if (code) { data.major = code.major; data.middle = code.middle; }
    return data;
  }

  function optionPairs(values) {
    return values.map(value => Array.isArray(value) ? value : [String(value), String(value)]);
  }

  function selectOptions(values, selected, prompt = '選択してください') {
    return `<option value="">${esc(prompt)}</option>` + optionPairs(values).map(([value, label]) =>
      `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
  }

  function minorOptions(major, middle) {
    return Object.entries(master.categories[major]?.[middle] || {}).map(([code, label]) => [code, code + '：' + label]);
  }

  function band(title, content) {
    return `<fieldset class="ir-band"><legend>${esc(title)}</legend>${content}</fieldset>`;
  }

  function grid(content) { return `<div class="ir-grid">${content}</div>`; }

  function sheet(data, mode, record=null) {
    const first=mode==='new'||mode==='correct', scope=rights(record);
    const keys=permitted(record,mode);
    const can=key=>keys.has(key);
    const peopleList='ir-people-'+mode;
    const people=[...new Set([...employees.filter(person=>person.active),...adminAccounts].map(person=>person.name))];
    const suggestions='<datalist id="'+peopleList+'">'+people.map(name=>'<option value="'+esc(name)+'"></option>').join('')+'</datalist>';
    const personAttrs='type="text" list="'+peopleList+'" placeholder="氏名を選択・入力" autocomplete="off"';
    function field(key, label, spec = {}, writable = can(key)) {
      const value = data[key] ?? '';
      const wide = spec.wide ? ' ir-wide' : '';
      if (!writable) {
        const selected = spec.values && optionPairs(spec.values).find(pair => pair[0] === value);
        const display = selected?.[1] || (spec.type === 'date' ? dateLabel(value) : value);
        return `<div class="ir-value${wide}"><span>${esc(label)}</span><p>${esc(display || '—')}</p></div>`;
      }
      const required = spec.required ? ' required' : '';
      const attrs = `name="${key}"${required}`;
      let control;
      if (spec.values) {
        control = `<select ${attrs} ${spec.disabled ? 'disabled' : ''}>${selectOptions(spec.values, value, spec.prompt)}</select>`;
      } else if (spec.type === 'textarea') {
        control = `<textarea ${attrs} rows="${spec.rows || 3}">${esc(value)}</textarea>`;
      } else if(key.endsWith('Assignee')) {
        control=`<input ${attrs} ${personAttrs} value="${esc(value)}">`;
      } else {
        control = `<input ${attrs} type="${spec.type || 'text'}" value="${esc(value)}" ${spec.extra || ''}>`;
      }
      return `<label class="ir-field${wide}"><span>${esc(label)}${spec.required ? '<small>必須</small>' : ''}</span>${control}${spec.hint ? '<small class="ir-hint">'+esc(spec.hint)+'</small>' : ''}</label>`;
    }

    function contacts(prefix, entries, heading) {
      const rows = entries.map(([key, name]) => {
        const stem=contactStem(prefix,key), linked=stem!==prefix+key;
        const cell = (suffix, type, label) => {
          const prop = stem + suffix, value = data[prop] || '';
          if (!can(prop) || linked) {
            return `<output ${linked ? 'data-ir-mirror="'+prop+'"' : ''}>${esc((type === 'date' ? dateLabel(value) : value) || '—')}</output>`;
          }
          const attr = `name="${prop}" aria-label="${heading} ${name} ${label}"`;
          if(suffix==='Assignee') return `<input ${personAttrs} ${attr} value="${esc(value)}">`;
          return type === 'select' ? `<select ${attr}>${selectOptions(master.reported, value, '未選択')}</select>`
            : `<input type="${type}" ${attr} value="${esc(value)}">`;
        };
        return `<tr><th scope="row">${name}${linked ? '<small>経過報告と連動</small>' : ''}</th><td>${cell('Status','select','状況')}</td><td>${cell('Date','date','日付')}</td><td>${cell('Time','time','時刻')}</td><td data-label="担当者">${cell('Assignee','text','担当者')}</td></tr>`;
      }).join('');
      return `<div class="ir-table-wrap"><table class="ir-contacts"><thead><tr><th scope="col">対象</th><th scope="col">状況</th><th scope="col">日付</th><th scope="col">時刻</th><th scope="col">担当者</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }

    const patient = band('患者情報', grid(
      field('patientName','患者氏名',{hint:'患者が関係していない場合は「対象者なし」と記入'}) +
      field('age','年齢（歳）',{values:master.ages}) +
      field('sex','性別',{values:master.sex}) +
      field('restraint','隔離・拘束',{values:master.restraint}) +
      field('diagnosis','病名',{wide:true,hint:'主病名を記入'})
    ));
    const departments = [...master.departments];
    if (data.department && !departments.includes(data.department)) departments.push(data.department);
    const reporter = band('報告者情報', grid(
      field('reporterName','報告者名',{},false) +
      field('reporterNumber','社員番号',{},false) + field('initialAssignee','初報の担当者') +
      field('profession','職種',{values:master.occupations}) +
      field('department','部署',{values:departments}) +
      field('practice','実務経験年数',{values:master.experience}) +
      field('tenure','入職年数',{values:master.experience}) +
      field('occurredDate','発生日',{type:'date',required:true}) + field('occurredTime','発生時刻',{type:'time'})
    ) + `<output class="ir-date" data-ir-date>${esc(dateLabel(data.occurredDate))}</output>`);
    const locations = band('発生場所', grid(
      field('placeGroup','発生場所（大分類）',{values:Object.keys(master.locations)}) +
      field('place','発生場所（詳細）',{values:master.locations[data.placeGroup] || [],disabled:!data.placeGroup,prompt:data.placeGroup?'選択してください':'大分類を選択'}) +
      field('placeOther','分類が不明の場合の記入欄',{wide:true})
    ));
    const classification = band('内容分類', grid(
      field('major','大分類',{values:Object.keys(master.categories)}) +
      field('middle','中分類',{values:Object.keys(master.categories[data.major] || {}),disabled:!data.major,prompt:data.major?'選択してください':'大分類を選択'}) +
      field('minor','小分類',{values:minorOptions(data.major,data.middle),disabled:!data.middle,prompt:data.middle?'選択してください':'中分類を選択',wide:true}) +
      (data.previousCategory ? field('previousCategory','従来の分類',{},false) : '')
    ));
    const narrative = band('インシデント内容',
      field('situation','発生した状況（何が起きたのか）',{type:'textarea',required:true,hint:'わかる範囲で事実を正確に記入してください。憶測や思い込みを記入しないでください。'}) +
      field('immediate','その直後の対応（どう対応したのか）',{type:'textarea'}) + field('immediateAssignee','直後の対応の担当者')
    );
    const impact = band('影響度',
      field('level','影響度レベル',{values:master.levels.map(item => item.level)}) +
      `<div class="ir-impact" data-ir-impact aria-live="polite">${impactText(data.level)}</div><p class="ir-deadline" data-ir-deadline>${deadlineText(data.level)}</p>`
    );
    if(first) return suggestions+patient+reporter+locations+classification+narrative+impact;
    const course = band('経過報告',
      '<p class="ir-hint">所属長・リスクマネジャーにはすべてのインシデントを報告。レベル3b以上は院長・GRMにも報告。</p>' +
      contacts('progress', progress, '経過報告')
    );

    const factors = master.factors.map(factor => {
      const stem = 'factor_' + factor.key, checks = data[stem] || [];
      const choices = can(stem) ? `<div class="ir-checks">${factor.choices.map(choice =>
        `<label><input type="checkbox" name="${stem}" value="${esc(choice)}" ${checks.includes(choice) ? 'checked' : ''}>${esc(choice)}</label>`).join('')}</div>`
        : `<p class="ir-chosen">${esc(checks.join('、') || '—')}</p>`;
      return band(factor.title, choices + grid(
        field(stem+'Note','要因の補足・その他',{type:'textarea',rows:2}) +
        field(stem+'Assignee',factor.label+' 分析の担当者') +
        field(stem+'Action','具体的な対策',{type:'textarea',rows:2}) +
        field(stem+'ActionAssignee',factor.label+' 対策の担当者')
      ));
    }).join('');
    const analysis = '<p class="ir-note">当事者も記載できます。主に所属長・リスクマネジャーが記載し、医療安全管理者が最終確認します。</p>' +
      factors + (data.previousMeasure ? grid(field('previousMeasure','従来の報告に記載された対策',{type:'textarea'})+
        field('previousMeasureAssignee','従来の対策の担当者')) : '');
    function officeCheck(key,label) {
      if (!can(key)) return field(key,label,{values:[['1','済']]},false);
      return `<label class="ir-check"><input type="checkbox" name="${key}" value="1" ${data[key] === '1' ? 'checked' : ''}>${label} 済</label>`;
    }
    const clinical = scope.management ? band('主因・状態変化', grid(
        field('mgrMain','主因（P-mSHELLから1つ）',{values:master.factors.map(item=>item.label)}) +
        field('mgrMainAssignee','主因判定の担当者') +
        field('mgrCondition','状態変化',{values:master.states}) +
        field('mgrConditionAssignee','状態確認の担当者') +
        field('mgrConditionNote','状態変化の詳細',{type:'textarea',wide:true,hint:'「悪化」「悪化したが改善」の場合は具体的な状態を記入'}))) +
      band('説明判断', contacts('mgrExplain', explanations, '説明判断')) +
      band('最終経過報告','<p class="ir-hint">レベル3b以上は院長・GRMへの報告が必須です。それ以外でも報告した場合は記入してください。</p>' +
        contacts('mgrFinal', finalReports, '最終経過報告')) : '';
    const signing=stamps.filter(([key])=>scope.stamp===key).map(([key,label])=>
      field('mgrStamp'+key,label+' 確認者名',{},false)+field('mgrStamp'+key+'Assignee',label+' 承認担当者')).join('')+
      (scope.safety?field('analysisReviewer','詳細分析の最終確認（医療安全管理者）',{},false)+field('analysisReviewAssignee','詳細分析の最終確認担当者'):'');
    const office=scope.office?band('事務処理',grid(officeTasks.map(([key,label])=>officeCheck(key,label)+field(key+'Assignee',label+'の担当者')).join(''))):'';
    const register=scope.register?band('統計表への転記',grid(field('registerSerious','重大事象類型化　A分類・B分類',{values:incidentRegister.serious})+
        field('registerSeriousAssignee','類型転記の担当者')+field('registerOther','その他',{type:'textarea'})+
        field('registerOtherAssignee','その他の転記担当者'))):'';
    const followup=band('患者・家族への説明', contacts('explain',explanations,'初回説明'))+course;
    const sections = [
      {key:'report', label:'説明・経過報告', suffix:'', contents:followup, show:scope.contact},
      {key:'analysis', label:'詳細分析', suffix:'（P-mSHELL）', contents:analysis, show:scope.analysis},
      {key:'review', label:scope.office?'事務・転記':'管理者・RM', suffix:scope.office?'':'記載欄',
        contents:clinical+(signing?band('承認・最終確認',grid(signing)):'')+office+register, show:scope.management||scope.office}
    ].filter(s=>s.show);
    return suggestions+`<div class="ir-tabs" role="tablist" aria-label="報告書の記入欄">${sections.map(({key,label,suffix},i) =>
      `<button type="button" role="tab" id="ir-tab-${key}" aria-label="${label}${suffix}" aria-controls="ir-panel-${key}" aria-selected="${i===0}" tabindex="${i===0?0:-1}"><span>${label}</span><span>${suffix}</span></button>`
    ).join('')}</div>` + sections.map(({key,contents},i) =>
      `<section class="ir-part-body" role="tabpanel" id="ir-panel-${key}" aria-labelledby="ir-tab-${key}" ${i===0?'':'hidden'}>${contents}</section>`).join('');
  }

  function connectTabs(root) {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    function activate(tab, focus) {
      for (const item of tabs) {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        root.querySelector('#'+item.getAttribute('aria-controls')).hidden = !active;
      }
      if (focus) tab.focus();
    }
    tabs.forEach((tab,index) => {
      tab.onclick = () => activate(tab,true);
      tab.onkeydown = event => {
        const next = {ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
        if (next === undefined) return;
        event.preventDefault(); activate(tabs[next],true);
      };
    });
    root.addEventListener('invalid',event => {
      const panel = event.target.closest('[role="tabpanel"]');
      if (panel?.hidden) activate(root.querySelector('#'+panel.getAttribute('aria-labelledby')),false);
    },true);
    if(root.closest('dialog')) $('#dialog').scrollTop = 0;
  }

  function impactText(level) {
    const row = master.levels.find(item => item.level === level);
    if (!row) return '<p>レベルを選ぶと、持続性・程度と内容を表示します。</p>';
    return `<dl><div><dt>障害の持続性・程度</dt><dd>${esc([row.duration,row.severity].filter(Boolean).join('・') || '—')}</dd></div><div><dt>内容</dt><dd>${esc(row.description)}</dd></div></dl>`;
  }

  function deadlineText(level) {
    if (!level) return 'レベル0～3aは72時間以内、3b以上は即時報告（24時間以内）。';
    return ['3b','4','5'].includes(level) ? '原本の報告期限：即時報告（24時間以内）' : '原本の報告期限：72時間以内';
  }

  function snapshot(record, action, changed=[]) {
    const {history, ...before}=record, who=actor();
    history.push({at:new Date().toLocaleString('ja-JP'),actor:who.name,department:who.department,role:adminAccount?.role||'起案者',
      actorId:who.id,action,changed,before:structuredClone(before)});
  }

  function saveRecord(record,data) {
    const previous=reportData(record);
    if(!record.title || data.situation!==previous.situation) {
      const subject=data.situation.split(/\r?\n/)[0];
      record.title=subject.length>45?subject.slice(0,45)+'…':subject;
    }
    Object.assign(record,{incident:data,body:data.situation,date:data.occurredDate,employeeNo:data.reporterNumber||'',
      applicantName:data.reporterName,dept:data.department||'',category:data.major||'',
      countermeasure:master.factors.map(f=>data['factor_'+f.key+'Action']).filter(Boolean).join('\n')||data.previousMeasure||''});
  }

  function showList(record) {
    $('#dialog').close();
    currentSheet='data';
    clearFilters(); selectedYear=incidentRegister.fiscalYear(record.date); lastActor=actor().id;
    if(location.hash==='#incident') render(); else go('incident');
    toast('起案を一覧に登録しました');
  }

  const caseKey=record=>record.incidentKey||String(record.id);
  const caseHash=record=>'#incident/'+caseKey(record);
  const newCaseKey=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  function view(record) {
    if(!rights(record).visible) return;
    if($('#dialog').open) $('#dialog').close();
    if(location.hash===caseHash(record)) renderCase(record);
    else location.hash=caseHash(record);
  }

  function open(existing=null, mode=existing?'progress':'new') {
    if(existing ? !['progress','correct'].includes(mode) : mode!=='new') return;
    const who=actor(), keys=permitted(existing,mode);
    if(!who.id) {toast('記入者として有効な職員を選んでください。');return;}
    if(existing && (!rights(existing).visible || !keys.size)) return;
    if(existing && location.hash!==caseHash(existing)) {location.hash=caseHash(existing)+'/'+mode;return;}
    const original=existing?reportData(existing):{reporterName:who.name,reporterNumber:who.number,department:who.department,initialAssignee:who.name};
    const heading=mode==='new'?'インシデント報告の起案':mode==='correct'?'初報を訂正':'経過入力';
    const action=mode==='new'?'起案して一覧に登録':mode==='correct'?'訂正を保存':'経過を保存';
    const formId=existing?'ir-case-form':'incident-form';
    const content='<form id="'+formId+'" class="ir-sheet"><p class="ir-note">'+
      esc(who.name)+'（'+esc(adminAccount?.role||'職員')+'）'+(existing?'　No. '+esc(existing.registerNo):'　説明・経過報告は起案後に一覧から入力できます。')+
      '</p>'+sheet(original,mode,existing)+formEnd(action)+'</form>';
    if(existing) {
      const editor=$('#ir-case-editor');
      if(!editor) return;
      document.querySelectorAll('.ir-case-actions button').forEach(button=>button.disabled=true);
      editor.hidden=false;
      editor.innerHTML='<h2 tabindex="-1">'+heading+'</h2>'+content;
      const cancel=editor.querySelector('[data-cancel]');
      cancel.removeAttribute('data-cancel');
      cancel.onclick=()=>{renderCase(existing);document.querySelector(mode==='correct'?'[data-ir-correct]':'[data-ir-follow]')?.focus();};
      requestAnimationFrame(()=>{if(editor.isConnected) editor.querySelector('h2')?.focus();});
    } else modal(heading,content);
    const form=$('#'+formId), elements=form.elements;
    connectTabs(form);
    function replaceOptions(name,values,prompt,enabled) {
      const select=elements.namedItem(name);
      select.innerHTML=selectOptions(values,'',prompt); select.disabled=!enabled;
    }
    form.addEventListener('change',event=>{
      const {name,value}=event.target;
      if(name==='major') {
        replaceOptions('middle',Object.keys(master.categories[value]||{}),value?'選択してください':'大分類を選択',!!value);
        replaceOptions('minor',[],'中分類を選択',false);
      } else if(name==='middle') replaceOptions('minor',minorOptions(elements.major.value,value),value?'選択してください':'中分類を選択',!!value);
      else if(name==='placeGroup') replaceOptions('place',master.locations[value]||[],value?'選択してください':'大分類を選択',!!value);
      else if(name==='level') {
        form.querySelector('[data-ir-impact]').innerHTML=impactText(value);
        form.querySelector('[data-ir-deadline]').textContent=deadlineText(value);
      }
    });
    function updateDates(event) {
      const {name,value}=event.target;
      if(name==='occurredDate') form.querySelector('[data-ir-date]').textContent=dateLabel(value);
      if(name?.startsWith('progress')) for(const out of form.querySelectorAll('[data-ir-mirror]'))
        if(out.dataset.irMirror===name) out.textContent=(name.endsWith('Date')?dateLabel(value):value)||'—';
    }
    form.addEventListener('input',updateDates); form.addEventListener('change',updateDates);
    bindForm('#'+formId,values=>{
      if(actor().id!==who.id || (existing&&!rights(existing).visible)) throw Error('記入者が変わりました。一覧から開き直してください。');
      const latest=existing?reportData(existing):{...original}, changes={};
      const checkboxes=new Set(master.factors.map(f=>'factor_'+f.key));
      for(const key of permitted(existing,mode)) {
        const multiple=checkboxes.has(key);
        const val=multiple?values.getAll(key):String(values.get(key)||'').trim();
        const previous=original[key]??(multiple?[]:'');
        if(JSON.stringify(val)===JSON.stringify(previous)) continue;
        const now=latest[key]??(multiple?[]:'');
        if(JSON.stringify(now)!==JSON.stringify(previous) && JSON.stringify(now)!==JSON.stringify(val))
          throw Error('同じ欄に新しい記録があります。一覧から開き直してください。');
        changes[key]=val;
      }
      const data={...latest,...changes};
      if(!data.reporterName||!data.occurredDate||!data.situation) throw Error('発生日と発生した状況を記入してください。');
      if(data.middle&&!Object.hasOwn(master.categories[data.major]||{},data.middle) ||
         data.minor&&!Object.hasOwn(master.categories[data.major]?.[data.middle]||{},data.minor) ||
         data.place&&!master.locations[data.placeGroup]?.includes(data.place)) throw Error('上位の分類に対応する候補を選択してください。');
      const dirty=Object.keys(changes);
      if(existing&&!dirty.length&&!(mode==='correct'&&existing.returned)) {view(existing);return;}
      const record=existing||{id:uid(),type:'incident',incidentKey:newCaseKey(),attachments:[],history:[],incidentOwner:who.id,
        createdBy:who.name,createdRole:adminAccount?.role||'職員',createdDepartment:who.department,createdAt:new Date().toLocaleString('ja-JP')};
      if(existing) snapshot(record,heading,dirty);
      if(dirty.some(key=>factorKeys.includes(key)) || mode==='correct') delete data.analysisReviewer;
      if(mode==='correct') for(const role of Object.values(stampRoles)) delete data['mgrStamp'+role];
      saveRecord(record,data);
      if(!existing||mode==='correct') {
        Object.assign(record,{route:routesFor('incident'),approvals:[],completed:false,returned:false,returnReason:''});
        setStatus(record);
      }
      if(!existing) records.unshift(record);
      incidentRegister.numberRecords(records);
      logChange(heading,record.id);
      if(!existing) {showList(record);return;}
      if(mode==='correct' && incidentRegister.fiscalYear(original.occurredDate)!==record.registerYear) {
        clearFilters();selectedYear=record.registerYear;
      }
      const target=mode==='correct'?'initial':dirty.some(k=>/^(register|mgrMeasuresEntered|mgrStatsEntered)/.test(k))?'office':
        dirty.some(k=>/^(mgrStamp|analysisReview)/.test(k))?'approval':dirty.some(k=>k.startsWith('mgr'))?'management':
        dirty.some(k=>k.startsWith('factor_')||k==='previousMeasureAssignee')?'analysis':'course';
      view(record);focusCaseSection(target);
      toast(mode==='correct'?'訂正を保存しました':'経過を保存しました');
    });
  }

  function canApprove(record) {
    return rights(record).assigned && ['manager','director'].includes(actor().job);
  }
  function approve(record) {
    if(!approvalAllowed(record)||!canApprove(record)) throw Error('この報告の担当者と確認段階を確認してください。');
    const who=actor(), scope=rights(record), data=reportData(record);
    snapshot(record,'ポータルの確認・承認印',['mgrStamp'+scope.stamp]);
    data['mgrStamp'+scope.stamp]=who.name;
    record.incident=data;
    record.approvals.push({role:adminAccount.role,name:who.name,at:new Date().toLocaleString('ja-JP')});
    record.completed=record.approvals.length===record.route.length;
    setStatus(record); logChange('インシデントの確認',record.id);
  }
  function sign(record,kind) {
    const scope=rights(record),data=reportData(record);
    if(!scope.visible) return;
    const safety=kind==='safety';
    if(safety ? !scope.safety : !scope.stamp) return;
    const key=safety?'analysisReviewer':'mgrStamp'+scope.stamp;
    if(data[key]) return;
    snapshot(record,safety?'詳細分析の最終確認':'承認印',[key]);
    data[key]=actor().name; record.incident=data; logChange('インシデントの確認',record.id); view(record);focusCaseSection('approval');
  }

  function caseFacts(pairs) {
    const filled=pairs.filter(([,value])=>value!==''&&value!=null);
    return filled.length ? '<dl class="ir-case-facts">'+filled.map(([label,value])=>
      '<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>' : '';
  }
  function assigned(name) {
    return name?'<span class="ir-case-person">担当者　'+esc(name)+'</span>':'';
  }
  function readContacts(data,prefix,entries,title) {
    const items=entries.flatMap(([key,label])=>{
      const stem=contactStem(prefix,key);
      const [status,date,time,person]=['Status','Date','Time','Assignee'].map(suffix=>data[stem+suffix]);
      if(!status&&!date&&!time&&!person) return [];
      return ['<li><div><strong>'+esc(label)+'</strong> <span>'+esc(status||'状況未記入')+'</span></div><div>'+
        esc([dateLabel(date),time].filter(Boolean).join(' '))+assigned(person)+'</div></li>'];
    });
    return '<div class="ir-read-group"><h3>'+title+'</h3>'+(items.length?
      '<ul class="ir-contact-list">'+items.join('')+'</ul>':'<p class="ir-case-empty">未記入</p>')+'</div>';
  }
  function caseSections(data,live=true) {
    const section=(key,label,body)=>'<section class="ir-case-block"'+(live?' id="ir-case-'+key+'" tabindex="-1"':'')+
      '><h2>'+label+'</h2>'+body+'</section>';
    const narrative=(label,value,person)=>'<div class="ir-read-group"><h3>'+label+'</h3><p class="ir-narrative">'+
      esc(value||'未記入')+'</p>'+assigned(person)+'</div>';
    const code=codeIndex.get(data.minor);
    const initial=section('initial','初報',
      narrative('発生した状況',data.situation,data.initialAssignee)+
      narrative('直後の対応',data.immediate,data.immediateAssignee)+
      caseFacts([['内容分類',[data.major,data.middle,code?data.minor+'：'+code.description:data.minor,data.previousCategory].filter(Boolean).join(' ／ ')]])+
      '<details class="ir-case-more"><summary>患者・報告者と影響度の詳細</summary>'+
      caseFacts([['患者氏名',data.patientName],['年齢',data.age?data.age+'歳':''],['性別',data.sex],['隔離・拘束',data.restraint],['病名',data.diagnosis],
        ['報告者',data.reporterName],['社員番号',data.reporterNumber],['部署',data.department],['職種',data.profession],
        ['実務経験',data.practice],['入職年数',data.tenure],['発生場所の補足',data.placeOther],['影響度',data.level!==''&&data.level!=null?'レベル'+data.level:'']])+
      (data.level!==''&&data.level!=null?'<div class="ir-impact">'+impactText(data.level)+'</div><p class="ir-hint">'+deadlineText(data.level)+'</p>':'')+'</details>');
    const course=section('course','説明・経過報告',readContacts(data,'explain',explanations,'患者・家族への説明')+
      readContacts(data,'progress',progress,'報告先への経過報告'));
    const factors=master.factors.map(f=>{
      const stem='factor_'+f.key, checks=data[stem]||[], note=data[stem+'Note'], action=data[stem+'Action'];
      const analyst=data[stem+'Assignee'], actionPerson=data[stem+'ActionAssignee'];
      if(!checks.length&&!note&&!action&&!analyst&&!actionPerson) return '';
      return '<div class="ir-read-group"><h3>'+esc(f.title)+'</h3>'+
        caseFacts([['要因',checks.join('、')],['補足',note],['分析の担当者',analyst],['具体的な対策',action],['対策の担当者',actionPerson]])+'</div>';
    }).join('')+caseFacts([['従来の対策',data.previousMeasure],['従来の対策の担当者',data.previousMeasureAssignee]]);
    const analysis=section('analysis','要因分析・対策',factors||'<p class="ir-case-empty">分析はまだ記入されていません。</p>');
    const management=section('management','管理者・RMの記録',
      caseFacts([['主因',data.mgrMain],['主因判定の担当者',data.mgrMainAssignee],['状態変化',data.mgrCondition],
        ['状態確認の担当者',data.mgrConditionAssignee],['状態変化の詳細',data.mgrConditionNote]])+
      readContacts(data,'mgrExplain',explanations,'説明判断')+readContacts(data,'mgrFinal',finalReports,'最終経過報告'));
    const approval=section('approval','承認・最終確認','<ul class="ir-sign-list">'+[...stamps,['Analysis','分析の最終確認']].map(([key,label])=>{
      const task=key==='Analysis'?'analysisReview':'mgrStamp'+key;
      const signer=key==='Analysis'?data.analysisReviewer:data[task],person=data[task+'Assignee'];
      return '<li><span>'+label+assigned(person)+'</span><strong class="'+(signer?'ir-signed':'ir-pending')+'">'+(signer?'確認者　'+esc(signer):'未確認')+'</strong></li>';
    }).join('')+'</ul>');
    const office=section('office','事務・統計表への転記','<ul class="ir-sign-list">'+officeTasks.map(([key,label])=>
      '<li><span>'+label+assigned(data[key+'Assignee'])+'</span><strong class="'+(data[key]==='1'?'ir-signed':'ir-pending')+'">'+
      (data[key]==='1'?'済':'未入力')+'</strong></li>').join('')+'</ul>'+caseFacts([['重大事象類型',data.registerSerious],
        ['類型転記の担当者',data.registerSeriousAssignee],['その他',data.registerOther],['その他の転記担当者',data.registerOtherAssignee]]));
    return {initial,course,analysis,management,approval,office};
  }
  function caseHistory(record) {
    const entry=(at,who,action,button='')=>'<li><strong>'+esc(action)+'</strong><span>'+esc(who.filter(Boolean).join(' · '))+
      '</span><small>'+esc(at||'')+'</small>'+button+'</li>';
    const items=record.history.map((h,i)=>entry(h.at,[h.department,h.role,h.actor],h.action||'改訂',
      '<button class="text-link" data-ir-history="'+i+'">変更前を見る</button>')).reverse();
    items.push(entry(record.createdAt,[record.createdDepartment,record.createdRole,record.createdBy||record.applicantName],'起案'));
    return '<section id="ir-case-history" tabindex="-1" class="ir-case-block"><h2>記入履歴 <small>'+items.length+
      '件</small></h2><ol class="ir-case-timeline">'+items.join('')+'</ol></section>';
  }
  function caseMeta(d) {
    const level=d.level===''||d.level==null?'未記入':'レベル'+d.level;
    return caseFacts([['発生日時',[dateLabel(d.occurredDate),d.occurredTime].filter(Boolean).join(' ')||'未記入'],
      ['発生場所',[d.placeGroup,d.place||d.placeOther].filter(Boolean).join(' ／ ')||'未記入'],
      ['影響度',level],['患者',d.patientName],['報告者',[d.reporterName,d.department].filter(Boolean).join(' ／ ')||'未記入']]);
  }
  function focusCaseSection(key) {
    const target=$('#ir-case-'+key);
    if(target) {target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
  }
  function renderCase(record) {
    if(!rights(record).visible) return;
    const data=reportData(record), scope=rights(record);
    const parts=caseSections(data);
    let actions='';
    if(permitted(record,'progress').size) actions+='<button class="btn primary" data-ir-follow>経過入力</button>';
    if(scope.owner) actions+='<button class="btn" data-ir-correct>初報を訂正</button>';
    if(approvalAllowed(record)) actions+='<button class="btn" data-ir-approve>確認する（'+esc(adminAccount.role)+'）</button><button class="btn danger" data-ir-return>差し戻す</button>';
    if(scope.stamp&&!data['mgrStamp'+scope.stamp]&&!approvalAllowed(record)) actions+='<button class="btn" data-ir-sign>自分の承認印を記録</button>';
    if(scope.safety&&!data.analysisReviewer) actions+='<button class="btn" data-ir-safety>詳細分析を最終確認</button>';
    $('#crumb').textContent='インシデント報告 / No. '+record.registerNo;
    document.title='インシデント No. '+record.registerNo+'（'+record.registerYear+'年度）｜ここもりポータル';
    const jumpLinks=[['initial','初報'],['course','説明・経過'],['analysis','分析・対策'],['management','管理者記録'],['approval','承認'],['office','事務・転記'],['history','記入履歴']];
    $('#main').innerHTML='<article class="ir-case" id="ir-case"><a class="ir-back" href="#incident">← インシデント一覧に戻る</a>'+
      '<div class="ir-case-head"><div class="ir-case-kicker"><strong>'+record.registerYear+'年度　No. '+record.registerNo+'</strong><span class="badge">'+esc(record.status)+'</span></div>'+
      '<h1 tabindex="-1">'+esc(record.title)+'</h1>'+caseMeta(data)+
      (record.returnReason?'<p class="ir-note">差し戻し理由　'+esc(record.returnReason)+'</p>':'')+
      (actions?'<div class="ir-case-actions">'+actions+'</div>':'')+'</div>'+
      '<section id="ir-case-editor" class="ir-case-block" hidden></section>'+
      '<div class="ir-case-jumps" role="navigation" aria-label="この報告の項目">'+jumpLinks.map(([key,label])=>
        '<button type="button" data-ir-jump-to="'+key+'">'+label+'</button>').join('')+'</div>'+
      '<div class="ir-case-columns"><div>'+parts.initial+parts.course+parts.analysis+parts.management+'</div><div>'+
        parts.approval+parts.office+caseHistory(record)+'</div></div><section id="ir-case-revision" class="ir-case-block" hidden></section></article>';
    const root=$('#ir-case');
    root.querySelector('h1').focus({preventScroll:true});
    for(const button of root.querySelectorAll('[data-ir-jump-to]')) button.onclick=()=>focusCaseSection(button.dataset.irJumpTo);
    const bind=(selector,fn)=>{const b=root.querySelector(selector);if(b)b.onclick=fn;};
    bind('[data-ir-follow]',()=>open(record,'progress'));bind('[data-ir-correct]',()=>open(record,'correct'));
    bind('[data-ir-sign]',()=>sign(record,'stamp'));bind('[data-ir-safety]',()=>sign(record,'safety'));
    bind('[data-ir-approve]',()=>{approve(record);view(record);focusCaseSection('approval');toast('確認を記録しました');});
    bind('[data-ir-return]',()=>{
      if(!approvalAllowed(record))return;
      const editor=$('#ir-case-editor');
      editor.hidden=false;
      root.querySelectorAll('.ir-case-actions button').forEach(button=>button.disabled=true);
      editor.innerHTML='<h2>初報を差し戻す</h2><form id="ir-return">'+area('理由','reason')+formEnd('差し戻す')+'</form>';
      const cancel=editor.querySelector('[data-cancel]');
      cancel.removeAttribute('data-cancel');cancel.onclick=()=>{view(record);$('[data-ir-return]')?.focus();};
      editor.querySelector('textarea').focus();
      bindForm('#ir-return',values=>{
        if(!approvalAllowed(record))throw Error('この段階の確認担当者が入力してください。');
        const reason=String(values.get('reason')).trim();if(!reason)throw Error('差し戻し理由を記入してください。');
        snapshot(record,'差し戻し',['returnReason']);record.returned=true;record.returnReason=reason;
        setStatus(record);logChange('インシデントの差し戻し',record.id);view(record);toast('起案者に差し戻しました');
      });
    });
    for(const button of root.querySelectorAll('[data-ir-history]')) button.onclick=()=>{
      if(!rights(record).visible) return;
      const event=record.history[Number(button.dataset.irHistory)], previous=event?.before;
      if(!previous) return;
      const oldData=reportData(previous), old=caseSections(oldData,false), panel=$('#ir-case-revision');
      panel.hidden=false;
      panel.innerHTML='<div class="ir-revision-head"><div><h2 tabindex="-1">変更前の報告</h2><p class="help">'+
        esc([event.at,event.actor,event.action].filter(Boolean).join(' ／ '))+'</p></div><button class="btn" data-ir-current>現在の報告に戻る</button></div>'+
        '<h3>'+esc(previous.title)+'</h3><span class="badge">'+esc(previous.status)+'</span>'+caseMeta(oldData)+
        (previous.returnReason?'<p class="ir-note">差し戻し理由　'+esc(previous.returnReason)+'</p>':'')+
        '<div class="ir-case-columns"><div>'+old.initial+old.course+old.analysis+old.management+'</div><div>'+old.approval+old.office+'</div></div>';
      panel.querySelector('h2').focus();
      panel.querySelector('[data-ir-current]').onclick=()=>{panel.hidden=true;panel.replaceChildren();button.focus();};
    };
  }

  function clearFilters() { Object.assign(listFilters,{query:'',major:'',status:'all',columns:{}}); }
  function selected(value,current) {return String(value)===String(current)?' selected':'';}
  function listing() {
    incidentRegister.numberRecords(records);
    const who=actor(), mine=records.filter(r=>r.type==='incident'&&rights(r).visible);
    if(lastActor!==who.id) {clearFilters();listPosition=null;selectedYear=null;selectedMonth='';currentSheet='data';sortColumn='A';sortDirection=1;lastActor=who.id;}
    if(location.hash.startsWith('#incident/')) {
      const match=/^#incident\/(\d+|[a-f0-9]{32})(?:\/(progress|correct))?$/.exec(location.hash);
      const record=match&&mine.find(r=>caseKey(r)===match[1]);
      if(!record) {
        $('#crumb').textContent='インシデント報告';
        $('#main').innerHTML='<a class="ir-back" href="#incident">← インシデント一覧に戻る</a><section class="panel"><h1>報告を表示できません</h1><p>現在の記入者が閲覧できる報告は一覧から確認できます。</p></section>';
        return;
      }
      if(selectedYear===null) selectedYear=record.registerYear;
      renderCase(record);
      if(match[2]) {
        const launch=()=>{
          if(location.hash!==match[0]) return;
          window.history.replaceState(null,'',caseHash(record));
          open(record,match[2]);
        };
        if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',launch,{once:true});
        else launch();
      }
      return;
    }
    const thisYear=incidentRegister.fiscalYear(today());
    const years=[...new Set([thisYear,...mine.map(r=>r.registerYear)])].filter(Boolean).sort((a,b)=>b-a);
    if(!years.includes(selectedYear)) selectedYear=thisYear;
    const staff=!adminAccount?'<label>記入者（デモ）<select id="ir-staff">'+employees.filter(e=>e.active).map(e=>
      '<option value="'+esc(e.number)+'"'+selected(e.number,who.number)+'>'+esc(e.name)+'</option>').join('')+'</select></label>':
      '<span class="ir-who">'+esc([adminAccount.role,who.department,who.name].filter(Boolean).join('　'))+'</span>';
    $('#main').innerHTML=title('インシデント報告','起案した報告は、一覧から経過を入力できます。',
      '<button class="btn primary" data-new="incident">＋ 新しく作成</button>')+
      '<div class="ir-register-bar"><div class="ir-switch"><button class="btn" data-ir-page="data">データ（一覧）</button><button class="btn" data-ir-page="stats">集計</button></div>'+
      '<label>年度<select id="ir-year">'+years.map(year=>'<option value="'+year+'"'+selected(year,selectedYear)+'>'+year+'年度</option>').join('')+'</select></label>'+staff+'</div>'+
      '<div id="ir-register-view"></div>';
    for(const b of document.querySelectorAll('[data-ir-page]')) b.onclick=()=>{currentSheet=b.dataset.irPage;drawRegister();};
    $('#ir-year').onchange=e=>{selectedYear=Number(e.target.value); clearFilters();drawRegister();};
    if($('#ir-staff')) $('#ir-staff').onchange=e=>{staffNumber=e.target.value;clearFilters();listing();};
    drawRegister();
    const scroll=$('#ir-data-scroll');
    if(listPosition&&scroll) {
      scroll.scrollLeft=listPosition.left;scroll.scrollTop=listPosition.top;
      scroll.querySelector('[data-detail="'+listPosition.id+'"]')?.focus({preventScroll:true});
    }
    listPosition=null;
  }
  function drawRegister() {
    const dataView=currentSheet==='data';
    for(const b of document.querySelectorAll('[data-ir-page]')) b.setAttribute('aria-pressed',String(b.dataset.irPage===currentSheet));
    const toolbar=dataView?'<div class="toolbar"><input type="search" class="search" id="filter" aria-label="報告を検索" placeholder="件名・内容・分類コードで検索" value="'+esc(listFilters.query)+'">'+
      '<select id="category-filter" aria-label="大分類">'+selectOptions(Object.keys(master.categories),listFilters.major,'すべての大分類')+'</select>'+
      '<select id="status-filter" aria-label="確認状況"><option value="all">すべての状態</option><option value="pending">確認・対応待ち</option><option value="done">完了</option></select></div>':
      '<div class="ir-register-bar"><label>対象月（集計 A1）<select id="ir-month"><option value="">通年</option>'+
      [4,5,6,7,8,9,10,11,12,1,2,3].map(m=>'<option value="'+m+'"'+selected(m,selectedMonth)+'>'+m+'月</option>').join('')+'</select></label>'+
      '<label>表示位置<select id="ir-jump"><option value="A3">ケア・療養上</option><option value="L2">薬剤関連</option><option value="L27">行動・安全管理</option><option value="W2">診療・管理</option><option value="AI2">分類不明</option><option value="AT2">分類別・職種・部署など</option><option value="AJ12">重大事象</option><option value="AJ18">発生時間帯</option><option value="AT30">発生場所</option></select></label></div>';
    $('#ir-register-view').innerHTML=toolbar+'<div class="ir-filter-summary"><span id="ir-count"></span><button class="text-link" id="ir-reset" hidden>一覧の絞り込みを解除</button></div><div id="records"></div>';
    $('#ir-reset').onclick=()=>{clearFilters();drawRegister();};
    if(dataView) {
      $('#status-filter').value=listFilters.status;
      $('#filter').oninput=e=>{listFilters.query=e.target.value;filter();};
      $('#category-filter').onchange=e=>{listFilters.major=e.target.value;filter();};
      $('#status-filter').onchange=e=>{listFilters.status=e.target.value;filter();};
    } else {
      $('#ir-month').onchange=e=>{selectedMonth=e.target.value;filter();};
      $('#ir-jump').onchange=e=>{const cell=$('[data-cell="'+e.target.value+'"]');cell?.scrollIntoView({block:'nearest',inline:'start'});};
    }
    filter();
  }
  function filter() {
    if(!$('#ir-count')) return;
    const files=records.filter(r=>r.type==='incident'&&r.registerYear===selectedYear&&rights(r).visible)
      .sort((a,b)=>a.registerNo-b.registerNo);
    const cols=incidentRegister.letters.slice(0,22), query=listFilters.query.trim().normalize('NFKC').toLowerCase();
    const all=files.map(record=>{
      const d=reportData(record), cells=incidentRegister.project(record,d,codeIndex.get(d.minor)?.description||'');
      const text=[record.title,d.placeGroup,...Object.values(cells)].join(' ').normalize('NFKC').toLowerCase();
      const shown=(!query||text.includes(query))&&(!listFilters.major||listFilters.major===d.major)&&
        (listFilters.status==='all'||(listFilters.status==='done')===!!record.completed)&&
        Object.entries(listFilters.columns).every(([col,value])=>String(cells[col]??'')===value);
      if(cells.C) cells.T=shown?1:0;
      return {record,cells,shown};
    });
    const visible=all.filter(item=>item.shown).sort((a,b)=>{
      const x=String(a.cells[sortColumn]??''), y=String(b.cells[sortColumn]??'');
      if(!x||!y) return Number(!x)-Number(!y);
      return compareCells.compare(x,y)*sortDirection || a.record.registerNo-b.record.registerNo;
    });
    const active=!!(query||listFilters.major||listFilters.status!=='all'||Object.keys(listFilters.columns).length);
    $('#ir-count').textContent='一覧の表示 '+visible.length+' / '+all.length+'件'+(active?'（絞り込み中）':'');
    $('#ir-reset').hidden=!active;
    if(currentSheet==='stats') {
      $('#records').innerHTML='<form class="ir-formula-bar" id="ir-formula"><label>参照セル<input name="cell" value="AU8" aria-label="集計のセル番地" maxlength="5" required></label><button class="btn">式を表示</button><output aria-live="polite"></output></form>'+
        incidentRegister.statsTable(all.map(x=>x.cells),selectedMonth)+
        '<details class="ir-part"><summary>原本の集計式について</summary><p>通常の件数は一覧に表示された行と対象月を参照します。重大事象は年度内のQ列を直接数えます。A・Bの入力候補と数式の条件、分類不明の月指定時の参照先などに原本上の差があります。<a href="incident-workbook-notes.md" target="_blank" rel="noopener">参照セルと差異を見る</a></p></details>';
      const bar=$('#ir-formula'), scroll=$('#ir-stats-scroll');
      function inspect(key,jump) {
        const cell=/^[A-Z]{1,2}[1-9]\d?$/.test(key)?scroll.querySelector('[data-cell="'+key+'"]'):null;
        bar.querySelector('output').textContent=cell?incidentRegister.expression(key):'表示されているセルの番地を入力してください。';
        scroll.querySelector('.ir-inspected')?.classList.remove('ir-inspected');
        if(cell) {
          bar.elements.cell.value=key;cell.classList.add('ir-inspected');
          if(jump)cell.scrollIntoView({block:'nearest',inline:'nearest'});
        }
      }
      bar.onsubmit=e=>{e.preventDefault();inspect(bar.elements.cell.value.trim().toUpperCase(),true);};
      scroll.onclick=e=>{const cell=e.target.closest('[data-cell]');if(cell)inspect(cell.dataset.cell,false);};
      inspect('AU8',false);
      return;
    }
    const scroll=$('#ir-data-scroll')?.scrollLeft||0;
    const head=cols.map((col,i)=>{
      const label=incidentRegister.headers[i];
      const values=[...new Set(all.map(x=>String(x.cells[col]??'')))].sort((a,b)=>a.localeCompare(b,'ja',{numeric:true}));
      const has=Object.hasOwn(listFilters.columns,col);
      const sorted=col===sortColumn, filterable=!['A','T'].includes(col);
      const menu=label+'の並べ替え'+(filterable?'・絞り込み':'');
      const control='<span class="ir-col-menu'+(has?' active':'')+'" title="'+esc(menu+(has?'　'+(listFilters.columns[col]||'空白'):''))+'"><span aria-hidden="true">'+(sorted?(sortDirection===1?'↑':'↓'):'▾')+'</span><select aria-label="'+esc(menu)+'" data-ir-column="'+col+'"><option value="">'+(filterable?'すべて':'No順に戻す')+'</option><option value="asc">昇順に並べ替え</option><option value="desc">降順に並べ替え</option>'+
        (filterable?values.map((x,n)=>'<option value="'+(n+1)+'" data-choice="'+esc(x)+'"'+(has&&listFilters.columns[col]===x?' selected':'')+'>'+esc(x||'（空白）')+'</option>').join(''):'')+'</select></span>';
      return '<th scope="col"'+(sorted?' aria-sort="'+(sortDirection===1?'ascending':'descending')+'"':'')+'><span>'+esc(label)+'</span>'+control+'</th>';
    }).join('');
    const widths=[124,158,116,84,72,146,380,88,75,148,135,135,210,430,320,350,267,228,92,110,90,99,136];
    function ledgerCell(col,cells) {
      const val=cells[col]??'';
      return '<td data-col="'+col+'">'+esc(val)+'</td>';
    }
    $('#records').innerHTML='<div id="ir-data-scroll" class="ir-excel-scroll" tabindex="0" aria-label="インシデント報告の一覧"><table class="ir-data-grid" style="--ir-stripe:'+incidentRegister.stripe+'"><caption>'+esc(incidentRegister.title)+'</caption><colgroup>'+
      widths.map(w=>'<col style="width:'+w+'px">').join('')+'</colgroup><thead><tr>'+head+'<th>確認状況</th></tr></thead><tbody>'+
      (visible.map(({record:r,cells})=>'<tr>'+cols.map(col=>col==='A'?'<th scope="row"><a class="text-link" href="'+caseHash(r)+'" data-detail="'+r.id+'" aria-label="'+esc('No. '+r.registerNo+' '+r.title+'の詳細')+'">No. '+r.registerNo+' <small>詳細</small></a>'+
        (permitted(r,'progress').size?'<a class="btn" href="'+caseHash(r)+'/progress" data-ir-entry="'+r.id+'">経過入力</a>':'')+'</th>':
        ledgerCell(col,cells)).join('')+'<td>'+esc(r.status)+'</td></tr>').join('')||
        '<tr><td colspan="23" class="empty">該当する報告はありません。</td></tr>')+'</tbody></table></div>';
    $('#ir-data-scroll').scrollLeft=scroll;
    for(const el of document.querySelectorAll('[data-ir-column]')) el.onchange=()=>{
      const col=el.dataset.irColumn;
      if(el.value==='asc'||el.value==='desc') {sortColumn=col;sortDirection=el.value==='asc'?1:-1;}
      else if(el.value==='') {
        delete listFilters.columns[col];
        if(['A','T'].includes(col)){sortColumn='A';sortDirection=1;}
      } else listFilters.columns[col]=el.selectedOptions[0].dataset.choice;
      filter(); $('[data-ir-column="'+el.dataset.irColumn+'"]')?.focus({preventScroll:true});
    };
    const grid=$('#ir-data-scroll');
    grid.onclick=event=>{
      const link=event.target.closest('a[data-detail],a[data-ir-entry]');
      if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey) listPosition={left:grid.scrollLeft,top:grid.scrollTop,id:link.dataset.detail||link.dataset.irEntry};
    };
  }

  return {open,view,listing,filter,visible:record=>rights(record).visible,canApprove,approve};
})();
