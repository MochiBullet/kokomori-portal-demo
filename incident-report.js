/* Hospital incident workbook. All entries use the portal's existing in-memory records. */
const incidentReport = (() => {
  const master = incidentWorkbook;
  const explanations = [['Patient', '患者説明'], ['Family', '家族説明']];
  const progress = [['Doctor', '主治医'], ['Supervisor', '所属長'], ['Risk', 'リスクマネジャー'], ['Director', '院長'], ['Grm', 'GRM']];
  const finalReports = [['Director', '院長'], ['Grm', 'GRM'], ['Chief', '所属部長'], ...progress.slice(0, 3)];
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

  function sheet(data, editing) {
    const manage = editing && isEditor();
    function field(key, label, spec = {}, writable = editing) {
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
      } else {
        control = `<input ${attrs} type="${spec.type || 'text'}" value="${esc(value)}" ${spec.extra || ''}>`;
      }
      return `<label class="ir-field${wide}"><span>${esc(label)}${spec.required ? '<small>必須</small>' : ''}</span>${control}${spec.hint ? '<small class="ir-hint">'+esc(spec.hint)+'</small>' : ''}</label>`;
    }

    function contacts(prefix, entries, editable, heading) {
      const rows = entries.map(([key, name]) => {
        const linked = prefix === 'mgrFinal' && ['Supervisor','Risk'].includes(key);
        const stem = (linked ? 'progress' : prefix) + key;
        const cell = (suffix, type, label) => {
          const prop = stem + suffix, value = data[prop] || '';
          if (!editable || linked) {
            return `<output ${linked ? 'data-ir-mirror="'+prop+'"' : ''}>${esc((type === 'date' ? dateLabel(value) : value) || '—')}</output>`;
          }
          const attr = `name="${prop}" aria-label="${heading} ${name} ${label}"`;
          return type === 'select' ? `<select ${attr}>${selectOptions(master.reported, value, '未選択')}</select>`
            : `<input type="${type}" ${attr} value="${esc(value)}">`;
        };
        return `<tr><th scope="row">${name}${linked ? '<small>経過報告と連動</small>' : ''}</th><td>${cell('Status','select','状況')}</td><td>${cell('Date','date','日付')}</td><td>${cell('Time','time','時刻')}</td></tr>`;
      }).join('');
      return `<div class="ir-table-wrap"><table class="ir-contacts"><thead><tr><th scope="col">対象</th><th scope="col">状況</th><th scope="col">日付</th><th scope="col">時刻</th></tr></thead><tbody>${rows}</tbody></table></div>`;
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
      field('reporterName','報告者名',{required:true,hint:'当事者または関係者の氏名'}) +
      field('reporterNumber','社員番号（任意）',{extra:'inputmode="numeric" data-digits',hint:editing ? 'デモ番号 00125・00126・00127 で氏名を入力できます' : ''}) +
      field('profession','職種',{values:master.occupations}) +
      field('department','部署',{values:departments}) +
      field('practice','実務経験年数',{values:master.experience}) +
      field('tenure','入職年数',{values:master.experience}) +
      field('occurredDate','発生日',{type:'date',required:true}) + field('occurredTime','発生時刻',{type:'time'})
    ) + (editing ? `<output class="ir-date" data-ir-date>${esc(dateLabel(data.occurredDate))}</output>` : ''));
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
      field('immediate','その直後の対応（どう対応したのか）',{type:'textarea'}) +
      contacts('explain', explanations, editing, '初回説明')
    );
    const impact = band('影響度',
      field('level','影響度レベル',{values:master.levels.map(item => item.level)}) +
      `<div class="ir-impact" data-ir-impact aria-live="polite">${impactText(data.level)}</div>`
    );
    const course = band('経過報告',
      `<p class="ir-deadline" data-ir-deadline aria-live="polite">${deadlineText(data.level)}</p>` +
      '<p class="ir-hint">所属長・リスクマネジャーにはすべてのインシデントを報告。レベル3b以上は院長・GRMにも報告。</p>' +
      contacts('progress', progress, editing, '経過報告')
    );

    const factors = master.factors.map(factor => {
      const stem = 'factor_' + factor.key, checks = data[stem] || [];
      const choices = editing ? `<div class="ir-checks">${factor.choices.map(choice =>
        `<label><input type="checkbox" name="${stem}" value="${esc(choice)}" ${checks.includes(choice) ? 'checked' : ''}>${esc(choice)}</label>`).join('')}</div>`
        : `<p class="ir-chosen">${esc(checks.join('、') || '—')}</p>`;
      return band(factor.title, choices + grid(
        field(stem+'Note','要因の補足・その他',{type:'textarea',rows:2}) +
        field(stem+'Action','具体的な対策',{type:'textarea',rows:2})
      ));
    }).join('');
    const analysis = '<p class="ir-note">当事者も記載できます。主に所属長・リスクマネジャーが記載し、医療安全管理者が最終確認します。</p>' +
      factors + (data.previousMeasure ? field('previousMeasure','従来の報告に記載された対策',{type:'textarea'}) : '');
    const stamps = [['Director','院長'],['Grm','GRM'],['Chief','所属部長'],['Supervisor','所属長'],['Risk','RM']];
    function officeCheck(key,label) {
      if (!manage) return field(key,label,{values:[['1','済']]},false);
      return `<label class="ir-check"><input type="checkbox" name="${key}" value="1" ${data[key] === '1' ? 'checked' : ''}>${label} 済</label>`;
    }
    const management = (editing && !manage ? '<p class="ir-note">この欄は管理者・RMが記入します。</p>' : '') +
      band('主因・状態変化', grid(
        field('mgrMain','主因（P-mSHELLから1つ）',{values:master.factors.map(item=>item.label)},manage) +
        field('mgrCondition','状態変化',{values:master.states},manage) +
        field('mgrConditionNote','状態変化の詳細',{type:'textarea',wide:true,hint:'「悪化」「悪化したが改善」の場合は具体的な状態を記入'},manage))) +
      band('説明判断', contacts('mgrExplain', explanations, manage, '説明判断')) +
      band('最終経過報告','<p class="ir-hint">レベル3b以上は院長・GRMへの報告が必須です。それ以外でも報告した場合は記入してください。</p>' +
        contacts('mgrFinal', finalReports, manage, '最終経過報告')) +
      band('承認印',grid(stamps.map(([key,label])=>field('mgrStamp'+key,label+' 確認者名',{},manage)).join(''))) +
      band('事務処理',officeCheck('mgrMeasuresEntered','対策と検討への入力') + officeCheck('mgrStatsEntered','統計表への入力'));
    const sections = [
      {key:'report', label:'当事者・関係者', suffix:'記入', contents:patient+reporter+locations+classification+narrative+impact+course},
      {key:'analysis', label:'詳細分析', suffix:'（P-mSHELL）', contents:analysis},
      {key:'review', label:'管理者・RM', suffix:'記載欄', contents:management}
    ];
    return `<div class="ir-tabs" role="tablist" aria-label="報告書の記入欄">${sections.map(({key,label,suffix},i) =>
      `<button type="button" role="tab" id="ir-tab-${key}" aria-label="${label}${suffix}" aria-controls="ir-panel-${key}" aria-selected="${i===0}" tabindex="${i===0?0:-1}"><span>${label}</span><span>${suffix}</span></button>`
    ).join('')}</div>` + sections.map(({key,contents},i) =>
      `<section class="ir-part-body" role="tabpanel" id="ir-panel-${key}" aria-labelledby="ir-tab-${key}" ${i===0?'':'hidden'}>${contents}</section>`).join('');
  }

  function connectTabs() {
    const root = $('#dialog-body .ir-sheet');
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    function activate(tab, focus) {
      for (const item of tabs) {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
      }
      if (focus) { $('#dialog').scrollTop = 0; tab.focus(); }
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
      if (panel?.hidden) activate(document.getElementById(panel.getAttribute('aria-labelledby')),false);
    },true);
    $('#dialog').scrollTop = 0;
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

  function open(existing = null) {
    if (existing && !(isEditor() || submittedHere.has(existing.id))) return;
    const original = reportData(existing);
    modal(existing ? 'インシデント報告を編集' : 'インシデント・アクシデント報告書',
      `<form id="incident-form" class="ir-sheet">${sheet(original,true)}
        ${formEnd(existing ? '変更を保存' : '報告を提出する')}</form>`);
    const form = $('#incident-form');
    connectTabs();
    const elements = form.elements;
    function replaceOptions(name, values, prompt, enabled) {
      const select = elements.namedItem(name);
      select.innerHTML = selectOptions(values, '', prompt);
      select.disabled = !enabled;
    }
    form.addEventListener('change', event => {
      const {name, value} = event.target;
      if (name === 'major') {
        replaceOptions('middle', Object.keys(master.categories[value] || {}), value ? '選択してください' : '大分類を選択', !!value);
        replaceOptions('minor', [], '中分類を選択', false);
      } else if (name === 'middle') {
        replaceOptions('minor', minorOptions(elements.major.value, value), value ? '選択してください' : '中分類を選択', !!value);
      } else if (name === 'placeGroup') {
        replaceOptions('place', master.locations[value] || [], value ? '選択してください' : '大分類を選択', !!value);
      } else if (name === 'level') {
        form.querySelector('[data-ir-impact]').innerHTML = impactText(value);
        form.querySelector('[data-ir-deadline]').textContent = deadlineText(value);
      }
    });
    function updateDisplays(event) {
      const {name,value} = event.target;
      if (name === 'occurredDate') form.querySelector('[data-ir-date]').textContent = dateLabel(value);
      if (name === 'reporterNumber') {
        const person = employees.find(item => item.active && item.number === value);
        if (person) elements.reporterName.value = person.name;
        event.target.setCustomValidity('');
      }
      if (name && name.startsWith('progress')) {
        for (const output of form.querySelectorAll('[data-ir-mirror]')) {
          if (output.dataset.irMirror === name) output.textContent = (name.endsWith('Date') ? dateLabel(value) : value) || '—';
        }
      }
    }
    form.addEventListener('input', updateDisplays);
    form.addEventListener('change', updateDisplays);
    bindForm('#incident-form', values => {
      const number = String(values.get('reporterNumber') || '').trim();
      if (number) {
        const reporter = employeeCheck(number);
        if (values.get('reporterName').trim() !== reporter.name) throw Error('社員番号と報告者名が一致しません。登録名：' + reporter.name);
      }
      const data = {...original};
      for (const [key,value] of values) {
        if (key.startsWith('mgr') && !isEditor()) continue;
        data[key] = value.trim();
      }
      for (const factor of master.factors) {
        const key = 'factor_' + factor.key;
        data[key] = values.getAll(key);
      }
      if (isEditor()) {
        for (const key of ['mgrMeasuresEntered','mgrStatsEntered']) data[key] = values.has(key) ? '1' : '';
      }
      // A disabled dependent select is absent from FormData after a parent was cleared.
      for (const key of ['minor','middle','place']) data[key] = values.get(key) || '';
      if (!data.situation || !data.reporterName || !data.occurredDate) throw Error('報告者名、発生日、発生した状況を記入してください。');
      if (data.middle && !Object.hasOwn(master.categories[data.major] || {}, data.middle) ||
          data.minor && !Object.hasOwn(master.categories[data.major]?.[data.middle] || {}, data.minor) ||
          data.place && !master.locations[data.placeGroup]?.includes(data.place)) throw Error('上位の分類に対応する候補を選択してください。');

      const reportChanged = Object.keys(data).some(key => {
        if (key.startsWith('mgr')) return false;
        const previous = original[key] ?? (Array.isArray(data[key]) ? [] : '');
        return JSON.stringify(previous) !== JSON.stringify(data[key]);
      });
      const record = existing || {id:uid(),type:'incident',attachments:[],history:[]};
      if (existing) {
        const {history, ...before} = existing;
        history.push({at:new Date().toLocaleString('ja-JP'),actor:adminAccount?.name || data.reporterName,before:structuredClone(before)});
      }
      const subject = data.situation.split(/\r?\n/)[0];
      if (!existing || data.situation !== original.situation) record.title = subject.length > 45 ? subject.slice(0,45) + '…' : subject;
      Object.assign(record, {
        incident:data, body:data.situation, applicantName:data.reporterName, employeeNo:number, dept:data.department || '',
        category:data.major || '', date:data.occurredDate,
        countermeasure:master.factors.map(factor => data['factor_'+factor.key+'Action']).filter(Boolean).join('\n') || data.previousMeasure || ''
      });
      if (!existing || reportChanged || (record.returned && submittedHere.has(record.id))) {
        Object.assign(record,{route:routesFor('incident'),approvals:[],completed:false,returned:false,returnReason:''});
        setStatus(record);
      }
      if (!existing) records.unshift(record);
      if (!existing || !adminAccount) submittedHere.add(record.id);
      logChange(existing?'インシデント報告の改訂':'インシデント報告の提出',record.id);
      finish(existing?'報告の変更を保存しました':'インシデント報告を記録しました');
    });
  }

  function view(record, revision = null) {
    if (!visibleRecord(record)) return;
    const shown = revision === null ? record : record.history[revision]?.before;
    if (!shown) return;
    const data = reportData(shown);
    const route = (shown.route || []).map((step,index) => {
      const approval = shown.approvals?.[index];
      return `<div class="stamp ${approval?'':'pending'}"><span>${esc(step)}</span><b>${approval?'確認済み':'未確認'}</b><small>${esc(approval?.name || '')}</small></div>`;
    }).join('');
    let actions = '';
    if (revision === null && approvalAllowed(record)) {
      actions += `<button class="btn danger" data-v5-return="${record.id}">差し戻す</button><button class="btn primary" data-v5-approve="${record.id}">確認する</button>`;
    }
    if (revision === null && (isEditor() || submittedHere.has(record.id))) {
      actions += `<button class="btn" data-v5-edit-record="${record.id}">内容を編集</button>`;
    }
    const history = revision === null && record.history.length ? `<details class="ir-part"><summary>改訂履歴（${record.history.length}件）</summary><div class="ir-part-body">${record.history.map((entry,index) =>
      `<button type="button" class="btn" data-ir-history="${index}">${esc(entry.at)}　${esc(entry.actor)}　変更前の報告</button>`).join('')}</div></details>` : '';
    modal(revision === null ? shown.title : '変更前の報告',
      `<div class="ir-sheet"><div class="ir-record-bar"><span class="badge">${esc(shown.status)}</span>
        ${revision !== null ? '<button class="btn" data-ir-current>現在の報告に戻る</button>' : ''}</div>
        ${sheet(data,false)}${history}<div class="ir-workflow"><h3>ポータルの確認状況</h3><div class="stamps">${route}</div>
        ${shown.returnReason ? '<p class="detail-text">差し戻し理由：'+esc(shown.returnReason)+'</p>' : ''}
        ${actions ? '<div class="form-actions">'+actions+'</div>' : ''}</div></div>`);
    connectTabs();
    for (const button of $('#dialog-body').querySelectorAll('[data-ir-history]')) button.onclick = () => view(record,Number(button.dataset.irHistory));
    const back = $('#dialog-body [data-ir-current]');
    if (back) back.onclick = () => view(record);
  }

  function listing() {
    $('#main').innerHTML = title('インシデント報告','院内の報告書式で、発生状況・対応・その後の経過を記録します。',
      '<button class="btn primary" data-new="incident">＋ 新しく作成</button>') +
      `<div class="toolbar"><input type="search" class="search" id="filter" aria-label="報告を検索" placeholder="件名・状況・分類コードで検索">
        <select id="category-filter" aria-label="大分類">${selectOptions(Object.keys(master.categories),'','すべての大分類')}</select>
        <select id="status-filter" aria-label="状態"><option value="all">すべての状態</option><option value="pending">確認・対応待ち</option><option value="done">完了</option></select></div><div id="records"></div>`;
    $('#filter').oninput = filter;
    $('#category-filter').onchange = filter;
    $('#status-filter').onchange = filter;
    filter();
  }

  function filter() {
    const query = $('#filter').value.trim().normalize('NFKC').toLowerCase();
    const major = $('#category-filter').value, status = $('#status-filter').value;
    const rows = [];
    for (const record of records) {
      if (record.type !== 'incident' || !visibleRecord(record)) continue;
      const data = reportData(record);
      if (major && data.major !== major || status === 'done' && !record.completed || status === 'pending' && record.completed) continue;
      const description = codeIndex.get(data.minor)?.description || '';
      const text = [record.title,data.situation,data.immediate,data.major,data.middle,data.minor,description,data.placeGroup,data.place,data.placeOther].join(' ').normalize('NFKC').toLowerCase();
      if (query && !text.includes(query)) continue;
      rows.push([esc([data.occurredDate,data.occurredTime].filter(Boolean).join(' ')),esc(record.title),
        esc([data.placeGroup,data.place,data.placeOther].filter(Boolean).join(' / ') || '—'),
        esc(data.minor ? data.minor+'：'+description : data.middle || data.major || record.category || '—'),
        esc(data.level || '—'),esc(record.status),`<button class="btn" data-detail="${record.id}">確認</button>`]);
    }
    $('#records').innerHTML = table(['発生日時','報告','発生場所','内容分類','影響度','確認状況','操作'],rows);
  }

  return {open,view,listing,filter};
})();
