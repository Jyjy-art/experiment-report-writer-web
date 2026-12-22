/*!
 * 实验报告助手 · app.js
 * 界面状态、五步工作流渲染、交互与导出。
 */
(function () {
  'use strict';
  const ERW = window.ERW;
  const D = ERW.data;
  const S = ERW.stats;
  const C = ERW.charts;
  const R = ERW.report;
  const X = ERW.docx;

  /* ======================================================================
   * 0. 基础工具
   * ==================================================================== */

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const ICON = {
    upload:
      '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
    folder:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>',
    clipboard:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="M8 12h8M8 16h5"/></svg>',
    flask:
      '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6"/><path d="M10 3v6.2L5.3 18a2.4 2.4 0 0 0 2.1 3.6h9.2a2.4 2.4 0 0 0 2.1-3.6L14 9.2V3"/><path d="M7.5 15h9"/></svg>',
    check:
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    info:
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
    warn:
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4"/><path d="M12 17h.01"/></svg>',
    copy:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    download:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg>',
    chevron:
      '<svg class="edit-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    arrowRight:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
    arrowLeft:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/></svg>',
    file:
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    spark:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/></svg>',
  };

  const pad2 = (n) => String(n).padStart(2, '0');
  const typeLabel = (t) => (t === 'numeric' ? '数值' : t === 'category' ? '分类' : '文本');
  const dateStamp = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  };

  let toastTimer = null;
  function toast(msg, type) {
    const el = $('#toast');
    el.className = 'toast is-show' + (type ? ' is-' + type : '');
    el.innerHTML = '<span class="toast-dot"></span><span>' + esc(msg) + '</span>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 4200);
  }

  function downloadBytes(data, filename, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }
  function fallbackCopy(text) {
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        resolve();
      } catch (err) {
        reject(err);
      }
      ta.remove();
    });
  }

  function safeTitle() {
    const raw = (state.draft && state.draft.meta && state.draft.meta.title) || '实验报告';
    const cleaned = String(raw).replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 36);
    return cleaned || '实验报告';
  }

  /* ======================================================================
   * 1. 状态与持久化
   * ==================================================================== */

  const STORAGE_KEY = 'erw_workspace_v1';

  const state = {
    step: 1,
    dataset: null,
    roles: null,
    datasetTitle: '',
    sourceType: 'file',
    analysis: null,
    figures: [],
    draft: null,
    draftSig: '',
    draftNotice: false,
    checklist: {},
  };

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 450);
  }
  function save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          v: 1,
          step: state.step,
          dataset: state.dataset,
          roles: state.roles,
          datasetTitle: state.datasetTitle,
          sourceType: state.sourceType,
          draft: state.draft,
          draftSig: state.draftSig,
          checklist: state.checklist,
        })
      );
    } catch (err) {
      /* 本地存储不可用或超出配额时静默忽略，不影响本次会话 */
    }
  }
  function loadSaved() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return false;
    }
    if (!raw) return false;
    try {
      const data = JSON.parse(raw);
      if (!data || data.v !== 1 || !data.dataset || !Array.isArray(data.dataset.columns) || !data.roles) return false;
      const colsOk = data.dataset.columns.every((c) => c && typeof c.name === 'string' && Array.isArray(c.values) && c.values.length === data.dataset.rowCount);
      if (!colsOk || !data.dataset.rowCount) return false;
      state.dataset = data.dataset;
      state.roles = data.roles;
      state.datasetTitle = data.datasetTitle || '';
      state.sourceType = data.sourceType || 'file';
      state.draft = data.draft || null;
      state.draftSig = data.draftSig || '';
      state.checklist = data.checklist && typeof data.checklist === 'object' ? data.checklist : {};
      recompute();
      if (state.draft && state.draftSig !== draftSignature()) {
        assignAutoDraft();
        state.draftNotice = true;
      }
      const savedStep = Number(data.step) || 1;
      state.step = Math.min(5, Math.max(1, savedStep));
      if (!state.draft) state.step = Math.min(state.step, 3);
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ======================================================================
   * 2. 分析管线
   * ==================================================================== */

  function normalizeRoles() {
    const r = state.roles || {};
    const names = new Set(state.dataset.columns.map((c) => c.name));
    return {
      groupCol: r.groupCol && names.has(r.groupCol) ? r.groupCol : null,
      pairCol: r.pairCol && names.has(r.pairCol) ? r.pairCol : null,
      paired: !!r.paired,
      valueCols: (r.valueCols || [])
        .filter((v) => v && names.has(v.name))
        .map((v) => ({ name: v.name, unit: String(v.unit || '').trim() })),
    };
  }

  function recompute() {
    if (!state.dataset) {
      state.analysis = null;
      state.figures = [];
      return;
    }
    state.roles = normalizeRoles();
    state.analysis = S.runAnalysis(state.dataset, state.roles);
    state.figures = C.buildFigures(state.dataset, state.analysis);
  }

  function draftSignature() {
    return JSON.stringify({ f: state.dataset.name, n: state.dataset.rowCount, c: state.dataset.columns.length, roles: state.roles });
  }

  function assignAutoDraft() {
    const auto = R.generateAuto(state.dataset, state.analysis);
    if (!state.draft) {
      state.draft = R.createDraft(state.dataset, state.analysis, state.datasetTitle ? { title: state.datasetTitle } : {});
    } else {
      Object.assign(state.draft, auto);
    }
    state.draftSig = draftSignature();
  }

  function ensureDraft() {
    if (!state.analysis) return;
    if (!state.draft) {
      assignAutoDraft();
      return;
    }
    if (state.draftSig !== draftSignature()) {
      assignAutoDraft();
      state.draftNotice = true;
    }
  }

  /* ======================================================================
   * 3. 数据导入
   * ==================================================================== */

  let fileInput = null;

  function decodeText(buffer) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch (err) {
      try {
        return new TextDecoder('gbk').decode(buffer);
      } catch (err2) {
        return new TextDecoder('utf-8').decode(buffer);
      }
    }
  }

  async function handleFile(file) {
    const name = file.name || '数据文件';
    const lower = name.toLowerCase();
    if (file.size > 30 * 1024 * 1024) {
      toast('文件超过 30 MB，请先在表格软件中精简后再导入', 'error');
      return;
    }
    try {
      let header;
      let rows;
      if (lower.endsWith('.xlsx')) {
        const res = await D.readXlsx(await file.arrayBuffer());
        header = res.header;
        rows = res.rows;
      } else if (lower.endsWith('.xls')) {
        throw new Error('旧版 .xls 暂不支持，请在 Excel / WPS 中另存为 .xlsx 或 CSV 后再上传。');
      } else if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
        const text = decodeText(await file.arrayBuffer());
        const parsed = D.parseDelimited(text);
        header = parsed.header;
        rows = parsed.rows;
      } else {
        throw new Error('不支持的文件类型，请上传 .csv / .tsv / .xlsx 文件，或直接粘贴表格数据。');
      }
      if (rows.length > 20000) throw new Error('数据行数超过 20,000 行，建议先在表格软件中汇总或筛选后再导入。');
      const dataset = D.buildDataset(name, header, rows);
      applyDataset(dataset, D.suggestRoles(dataset), 'file', '');
    } catch (err) {
      toast(err && err.message ? err.message : '文件读取失败，请检查数据格式', 'error');
    }
  }

  function applyDataset(dataset, roles, sourceType, title) {
    state.dataset = dataset;
    state.roles = roles || D.suggestRoles(dataset);
    state.sourceType = sourceType || 'file';
    state.datasetTitle = title || '';
    state.draft = null;
    state.draftSig = '';
    state.draftNotice = false;
    state.checklist = {};
    state.figures = [];
    state.step = 2;
    recompute();
    save();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'auto' });
    toast('已读取 ' + dataset.rowCount + ' 行 × ' + dataset.columns.length + ' 列，请确认变量角色', 'success');
  }

  function loadSample(id) {
    const sample = D.SAMPLES[id];
    if (!sample) return;
    try {
      const payload = D.samplePayload(id);
      applyDataset(payload.dataset, payload.roles, 'sample', payload.title);
    } catch (err) {
      toast('示例数据加载失败：' + (err && err.message ? err.message : '未知错误'), 'error');
    }
  }

  function openPasteModal() {
    const modal = $('#modal-paste');
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('#paste-area').focus(), 30);
  }

  function confirmPaste() {
    const area = $('#paste-area');
    const text = area.value;
    if (!text || !text.trim()) {
      toast('请先粘贴表格数据', 'error');
      return;
    }
    try {
      const parsed = D.parseDelimited(text);
      const dataset = D.buildDataset('粘贴的表格数据', parsed.header, parsed.rows);
      closeModals();
      area.value = '';
      applyDataset(dataset, D.suggestRoles(dataset), 'paste', '');
    } catch (err) {
      toast(err && err.message ? err.message : '粘贴内容解析失败', 'error');
    }
  }

  function closeModals() {
    $$('.modal').forEach((m) => (m.hidden = true));
    document.body.style.overflow = '';
  }

  /* ======================================================================
   * 4. 导航与步骤渲染
   * ==================================================================== */

  const STEP_SUBTITLES = {
    1: '导入数据',
    2: '数据字典与审计',
    3: '统计与图表',
    4: '报告草稿',
    5: '质量检查与导出',
  };

  function updateStepper() {
    $$('#stepper .step-btn').forEach((btn) => {
      const n = Number(btn.dataset.step);
      btn.classList.toggle('is-active', n === state.step);
      btn.classList.toggle('is-done', n < state.step && !!state.dataset);
      btn.classList.toggle('is-locked', n > 1 && !state.dataset);
      if (n === state.step) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
  }

  function showPanel(n) {
    for (let i = 1; i <= 5; i++) {
      const p = document.getElementById('panel-' + i);
      if (p) p.hidden = i !== n;
    }
  }

  function goStep(n, opts) {
    n = Math.min(5, Math.max(1, Number(n) || 1));
    if (n > 1 && !state.dataset) {
      toast('请先导入数据或选择一个内置示例');
      return;
    }
    state.step = n;
    save();
    updateStepper();
    showPanel(n);
    renderPanel(n);
    if (!opts || opts.scroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAll() {
    updateStepper();
    showPanel(state.step);
    renderPanel(state.step);
  }

  function renderPanel(n) {
    switch (n) {
      case 1: return renderStep1();
      case 2: return renderStep2();
      case 3: return renderStep3();
      case 4: return renderStep4();
      case 5: return renderStep5();
    }
  }

  function renderEmpty(panel, step) {
    panel.innerHTML =
      '<div class="empty-state"><div class="empty-icon">' + ICON.flask + '</div>' +
      '<h3>还没有可分析的数据</h3>' +
      '<p>先导入实验数据或选择一个内置示例，再回到第 0' + step + ' 步。</p>' +
      '<button class="btn btn-primary" type="button" data-action="go" data-step="1">去导入数据' + ICON.arrowRight + '</button></div>';
  }

  function stepHead(eyebrow, title, lead) {
    return (
      '<header class="step-head"><span class="eyebrow">' + esc(eyebrow) + '</span>' +
      '<h2>' + title + '</h2><p>' + lead + '</p></header>'
    );
  }

  /* ======================================================================
   * 5. 第 1 步：导入数据
   * ==================================================================== */

  function sampleCardsHtml() {
    return Object.keys(D.SAMPLES)
      .map((id) => {
        const s = D.SAMPLES[id];
        return (
          '<button class="sample-card" type="button" data-action="sample" data-sample="' + esc(s.id) + '">' +
          '<span class="sample-tag">' + esc(s.tag) + '</span>' +
          '<h4>' + esc(s.title) + '</h4>' +
          '<p>' + esc(s.desc) + '</p>' +
          '<span class="sample-go">用这个示例' + ICON.arrowRight + '</span></button>'
        );
      })
      .join('');
  }

  function heroHtml() {
    const points = ['数据审计与质量标记', '描述统计与假设检验', '图表与规范图注', 'Word 草稿与检查清单'];
    return (
      '<div class="hero">' +
      '<div class="hero-copy">' +
      '<span class="eyebrow">Experiment Report Writer · 实验报告助手</span>' +
      '<h1>把原始实验数据，<br>整理成一份<em>可核查</em>的<br>实验报告草稿</h1>' +
      '<p class="hero-lead">上传数据表，自动完成数据审计、描述统计与检验、图表与图注，并按实验报告结构生成可编辑的 Word 草稿和质量检查清单。所有数值都能追溯到同一份数据。</p>' +
      '<div class="hero-points">' +
      points.map((p) => '<span class="hero-point"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>' + p + '</span>').join('') +
      '</div>' +
      '<p class="hero-note"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>纯前端本地运行：数据不会上传，原始文件只读、不会被修改；不伪造缺失数据。</p>' +
      '</div>' +
      '<div class="hero-upload">' +
      '<div class="dropzone" id="dropzone" role="button" tabindex="0" aria-label="拖入数据文件，或点击选择文件">' +
      '<div class="dropzone-icon">' + ICON.upload + '</div>' +
      '<h3>把数据表拖到这里</h3>' +
      '<p>支持 CSV / TSV / XLSX 文件，也可以从 Excel、WPS 复制单元格后直接粘贴。<br>第一行作为表头，每一行代表一次观测。</p>' +
      '<div class="dropzone-actions">' +
      '<button class="btn btn-primary" type="button" data-action="open-file">' + ICON.folder + '选择文件</button>' +
      '<button class="btn btn-secondary" type="button" data-action="open-paste">' + ICON.clipboard + '粘贴表格数据</button>' +
      '</div>' +
      '<div class="dropzone-formats"><span><b>.csv</b> 逗号分隔</span><span><b>.tsv</b> 制表符分隔</span><span><b>.xlsx</b> 读取首个工作表</span></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<section class="samples" aria-label="示例数据">' +
      '<div class="samples-head"><span class="mono-label">No data yet</span><span>没有现成数据？用内置示例体验完整流程</span></div>' +
      '<div class="sample-grid">' + sampleCardsHtml() + '</div>' +
      '</section>'
    );
  }

  function datasetViewHtml() {
    const ds = state.dataset;
    const rowsToShow = Math.min(ds.rowCount, 50);
    const ths =
      '<th class="rowno">#</th>' +
      ds.columns
        .map((c) => {
          const align = c.type === 'numeric' ? ' class="num"' : '';
          return '<th' + align + '>' + esc(c.name) + '<span class="th-sub type-chip type-' + c.type + '">' + typeLabel(c.type) + '</span></th>';
        })
        .join('');
    let body = '';
    for (let i = 0; i < rowsToShow; i++) {
      body += '<tr><td class="rowno">' + (i + 1) + '</td>';
      ds.columns.forEach((c) => {
        const raw = c.values[i];
        const numCls = c.type === 'numeric' ? 'num' : '';
        if (D.isBlank(raw)) body += '<td class="' + numCls + ' cell-missing">（缺失）</td>';
        else body += '<td class="' + numCls + '">' + esc(String(raw).trim()) + '</td>';
      });
      body += '</tr>';
    }
    const roleSummary = [];
    if (state.roles.groupCol) roleSummary.push('分组变量：' + state.roles.groupCol);
    if (state.roles.paired && state.roles.pairCol) roleSummary.push('配对键：' + state.roles.pairCol);
    if (state.roles.valueCols.length) roleSummary.push('观测指标：' + state.roles.valueCols.map((v) => D.parseColLabel(v.name).base).join('、'));
    return (
      '<div class="step-pad">' +
      stepHead('Step 01 · Data import', '当前数据集', '数据只读加载到浏览器内存中。你可以在下方确认读取结果，或更换一份新数据。') +
      '<div class="card dataset-bar">' +
      '<div class="dataset-file"><span class="file-tile">' + ICON.file + '</span><div><strong>' + esc(ds.name) + '</strong>' +
      '<span>' + ds.rowCount + ' 行 × ' + ds.columns.length + ' 列' + (roleSummary.length ? ' · ' + esc(roleSummary.join('　')) : '') + '</span></div></div>' +
      '<div class="dataset-actions">' +
      '<button class="btn btn-ghost btn-sm" type="button" data-action="open-paste">' + ICON.clipboard + '粘贴新数据</button>' +
      '<button class="btn btn-secondary btn-sm" type="button" data-action="open-file">' + ICON.folder + '更换数据文件</button>' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="go" data-step="2">下一步：确认变量角色' + ICON.arrowRight + '</button>' +
      '</div></div>' +
      '<h3 class="block-title">数据预览 <span class="muted">' + (ds.rowCount > rowsToShow ? '前 ' + rowsToShow + ' 行，共 ' + ds.rowCount + ' 行' : '共 ' + ds.rowCount + ' 行') + '</span></h3>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr>' + ths + '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      (ds.rowCount > rowsToShow ? '<p class="table-foot">仅预览前 ' + rowsToShow + ' 行；全部 ' + ds.rowCount + ' 行都会参与审计与统计。</p>' : '') +
      '<div class="callout callout-neutral block-gap">' + ICON.info + '<div>表头形如 <code>净光合速率(μmol·m⁻²·s⁻¹)</code> 时，括号内的内容会被自动识别为单位提示，可在下一步修改。若整张表被识别成一列，请检查分隔符或改用“粘贴表格数据”。</div></div>' +
      '</div>'
    );
  }

  function renderStep1() {
    const panel = document.getElementById('panel-1');
    if (!state.dataset) {
      panel.innerHTML = heroHtml();
      bindDropzone();
      return;
    }
    panel.innerHTML = datasetViewHtml();
  }

  function bindDropzone() {
    const dz = $('#dropzone');
    if (!dz) return;
    let depth = 0;
    dz.addEventListener('dragenter', (e) => {
      e.preventDefault();
      depth++;
      dz.classList.add('is-drag');
    });
    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    });
    dz.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) dz.classList.remove('is-drag');
    });
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      depth = 0;
      dz.classList.remove('is-drag');
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) handleFile(files[0]);
    });
    dz.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
  }

  /* ======================================================================
   * 6. 第 2 步：数据字典与审计
   * ==================================================================== */

  function uniqueCount(col) {
    const set = new Set();
    col.values.forEach((v) => {
      if (!D.isBlank(v)) set.add(String(v).trim());
    });
    return set.size;
  }

  function roleValidation() {
    const msgs = [];
    const an = state.analysis;
    const roles = state.roles;
    if (!roles.valueCols.length) msgs.push({ type: 'error', text: '至少勾选 1 个观测指标（数值列）。' });
    if (roles.valueCols.length) {
      const missingUnit = roles.valueCols.filter((v) => !v.unit).map((v) => D.parseColLabel(v.name).base);
      if (missingUnit.length) msgs.push({ type: 'warn', text: '未填写单位：' + missingUnit.join('、') + '。图注与报告会标注“材料未提供”，建议补填后再生成报告。' });
    }
    if (roles.paired) {
      if (!roles.pairCol) msgs.push({ type: 'error', text: '已开启配对设计，请选择配对键（如受试者编号）。' });
      else if (!roles.groupCol) msgs.push({ type: 'error', text: '配对设计需要同时指定分组变量，且分组变量恰好 2 个水平。' });
      else if (an.groups.length !== 2) msgs.push({ type: 'error', text: '配对设计要求分组变量恰好 2 个水平，当前为 ' + an.groups.length + ' 个（' + (an.groups.join('、') || '无') + '）。' });
      else msgs.push({ type: 'ok', text: '配对设计：按「' + roles.pairCol + '」在「' + an.groups[0] + '」与「' + an.groups[1] + '」之间配对，采用配对样本 t 检验。' });
    } else if (roles.groupCol) {
      if (an.groups.length < 2) msgs.push({ type: 'warn', text: '分组变量少于 2 个有效水平，只会生成描述统计。' });
      else if (an.groups.length === 2) msgs.push({ type: 'ok', text: '两组比较采用独立样本 Welch t 检验（水平：' + an.groups.join('、') + '）。' });
      else msgs.push({ type: 'ok', text: an.groups.length + ' 组比较采用单因素方差分析，不自动执行事后比较（水平：' + an.groups.join('、') + '）。' });
    } else {
      msgs.push({ type: 'ok', text: '未指定分组变量：仅生成总体描述统计与直方图，不做显著性检验。' });
    }
    return { msgs, hasError: msgs.some((m) => m.type === 'error') };
  }

  function updateRoleValidation() {
    const box = $('#role-validation');
    if (!box) return;
    const { msgs, hasError } = roleValidation();
    box.innerHTML = msgs
      .map((m) => '<div class="validation-msg ' + (m.type === 'ok' ? 'is-ok' : m.type === 'error' ? 'is-error' : '') + '">' + (m.type === 'ok' ? ICON.check : ICON.warn) + '<span>' + esc(m.text) + '</span></div>')
      .join('');
    const btn = $('#btn-to-step3');
    if (btn) btn.disabled = hasError;
  }

  function auditAreaHtml() {
    const an = state.analysis;
    const ds = state.dataset;
    const outlierTotal = an.audit.reduce((a, c) => a + c.outlierRows.length, 0);
    const tiles = [
      { v: ds.rowCount, k: '数据行数', warn: false },
      { v: ds.columns.length, k: '数据列数', warn: false },
      { v: an.combinedMissingCells, k: '缺失单元格', warn: an.combinedMissingCells > 0 },
      { v: an.duplicateRows, k: '完全重复行', warn: an.duplicateRows > 0 },
      { v: outlierTotal, k: 'IQR 离群标记', warn: outlierTotal > 0 },
    ];
    const tilesHtml = tiles
      .map((t) => '<div class="stat-tile' + (t.warn ? ' is-warn' : '') + '"><div class="v">' + t.v + '</div><div class="k">' + t.k + '</div></div>')
      .join('');

    const roleClass = (role) => (role === '未使用' ? 'muted' : '');
    const flag = (val, warn) => '<span class="cell-flag ' + (val > 0 ? 'is-warn' : 'is-zero') + '">' + val + '</span>';

    const rows = an.audit
      .map((c) => {
        const isNum = c.type === 'numeric';
        return (
          '<tr><td><strong>' + esc(c.column) + '</strong></td>' +
          '<td><span class="type-chip type-' + c.type + '">' + typeLabel(c.type) + '</span></td>' +
          '<td class="' + roleClass(c.role) + '">' + esc(c.role) + '</td>' +
          '<td class="num">' + flag(c.missing, true) + '</td>' +
          '<td class="num">' + (isNum ? flag(c.invalidNumeric, true) : '<span class="cell-flag is-zero">—</span>') + '</td>' +
          '<td class="num">' + c.unique + '</td>' +
          '<td class="num">' + (isNum ? flag(c.outlierRows.length, true) : '<span class="cell-flag is-zero">—</span>') + '</td></tr>'
        );
      })
      .join('');

    const outlierNotes = an.audit
      .filter((c) => c.outlierRows.length > 0)
      .map(
        (c) =>
          '<div class="callout callout-warn">' + ICON.warn + '<div><strong>离群标记 · ' + esc(c.column) + '</strong>：第 ' +
          c.outlierRows.join('、') + ' 行（' +
          c.outlierValues.map((v) => String(Number(Number(v).toPrecision(6)))).join('、') +
          '）超出 Q1 − 1.5×IQR ~ Q3 + 1.5×IQR 范围。未删除任何观测，请对照原始记录确认是录入错误、重测还是真实极端值。</div></div>'
      )
      .join('');
    const invalidNotes = an.audit
      .filter((c) => c.type === 'numeric' && c.invalidNumeric > 0)
      .map((c) => '<div class="callout callout-warn">' + ICON.warn + '<div><strong>无法解析为数值 · ' + esc(c.column) + '</strong>：有 ' + c.invalidNumeric + ' 个非空单元格无法解析为数值，未纳入统计计算，原始值保留在数据中。</div></div>')
      .join('');

    return (
      '<div class="stat-tiles">' + tilesHtml + '</div>' +
      outlierNotes + invalidNotes +
      '<div class="card audit-card"><div class="card-head"><h3>' + ICON.spark + '列级审计</h3><span class="muted">缺失值与离群值仅标记，不删除、不填补</span></div>' +
      '<div class="table-wrap" style="box-shadow:none"><table class="data-table audit-table"><thead><tr><th>列名</th><th>类型</th><th>角色</th><th class="num">缺失</th><th class="num">无法解析</th><th class="num">唯一值</th><th class="num">离群标记</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="table-foot">“无法解析”指无法解析为数值的非空单元格；“离群标记”按 Q1 − 1.5×IQR ~ Q3 + 1.5×IQR 规则统计（与常用箱线图一致），仅标记、不删除，IQR 为 0 时不标记。</p></div>' +
      '<div class="card manual-check"><h4>' + ICON.info + '必须人工确认</h4><ul>' +
      '<li>核对每个变量的单位、仪器量程和有效数字。</li>' +
      '<li>核对缺失值和离群值是否来自原始记录错误、重测或真实极端值；工具不会删除任何观测。</li>' +
      '<li>核对组别含义、样本独立性、配对关系和重复测量次数。</li>' +
      '<li>在报告统计显著性前，确认检验与设计匹配并检查必要前提。</li>' +
      '</ul></div>'
    );
  }

  function renderAuditArea() {
    const area = $('#audit-area');
    if (!area || !state.analysis) return;
    area.innerHTML = auditAreaHtml();
  }

  function roleFormHtml() {
    const ds = state.dataset;
    const roles = state.roles;
    const numericCols = ds.columns.filter((c) => c.type === 'numeric');
    const groupOpts =
      '<option value="">不分组（仅描述统计）</option>' +
      ds.columns
        .map((c) => '<option value="' + esc(c.name) + '"' + (roles.groupCol === c.name ? ' selected' : '') + '>' + esc(c.name) + '（' + typeLabel(c.type) + '，' + uniqueCount(c) + ' 个取值）</option>')
        .join('');
    const pairOpts =
      '<option value="">选择配对键（如受试者编号）</option>' +
      ds.columns
        .map((c) => '<option value="' + esc(c.name) + '"' + (roles.pairCol === c.name ? ' selected' : '') + '>' + esc(c.name) + '（' + typeLabel(c.type) + '，' + uniqueCount(c) + ' 个取值）</option>')
        .join('');

    const valueRows = numericCols.length
      ? numericCols
          .map((c) => {
            const vc = roles.valueCols.find((v) => v.name === c.name);
            const checked = !!vc;
            const label = D.parseColLabel(c.name);
            const unit = vc ? vc.unit : label.unit;
            const cid = 'vc-' + Math.random().toString(36).slice(2, 8);
            return (
              '<div class="col-check' + (checked ? ' is-checked' : '') + '">' +
              '<input type="checkbox" id="' + cid + '" data-role="value" value="' + esc(c.name) + '"' + (checked ? ' checked' : '') + '>' +
              '<label class="col-check-name" for="' + cid + '">' + esc(label.base) + (label.base !== c.name ? '<span class="raw">' + esc(c.name) + '</span>' : '') + '</label>' +
              '<input type="text" class="input unit-input" data-role="unit" data-col="' + esc(c.name) + '" value="' + esc(unit || '') + '" placeholder="单位（如 cm）" aria-label="' + esc(label.base) + ' 的单位"' + (checked ? '' : ' disabled') + '>' +
              '</div>'
            );
          })
          .join('')
      : '<div class="callout callout-warn">' + ICON.warn + '<div>没有识别到数值列。请检查数据表是否包含数字列；若数字中混入了大量文字或符号，请先在表格软件中整理原始数据。</div></div>';

    return (
      '<div class="card card-pad">' +
      '<div class="card-head"><h3>' + ICON.spark + '变量角色</h3><span class="muted">修改后审计与图表立即更新</span></div>' +
      '<div id="role-form">' +
      '<div class="field"><div class="field-label"><span>分组变量</span><span class="hint">用于组间比较</span></div>' +
      '<select class="select" id="role-group" aria-label="分组变量">' + groupOpts + '</select>' +
      '<p class="field-help">对应实验中的处理组 / 对照组 / 时间点等。宽表请先在表格软件中整理为“组别”列在长表中。</p></div>' +
      '<div class="field"><div class="field-label"><span>观测指标（可多选）</span><span class="hint">数值列 · 可填单位</span></div>' +
      '<div class="col-checks">' + valueRows + '</div>' +
      '<p class="field-help">只有数值列能作为指标。单位会写入图表坐标轴、图注与报告；留空时报告标注“材料未提供”。</p></div>' +
      '<div class="field"><div class="field-label"><span>研究设计</span><span class="hint">默认独立样本</span></div>' +
      '<label class="switch-row"><span class="switch"><input type="checkbox" id="role-paired"' + (roles.paired ? ' checked' : '') + '><span class="switch-track"></span></span>' +
      '<span>配对设计 <span class="sub">同一对象的前后测量或配对观测</span></span></label>' +
      '<div class="pair-select-wrap' + (roles.paired ? '' : ' is-disabled') + '" id="pair-select-wrap"><select class="select" id="role-paircol" aria-label="配对键"' + (roles.paired ? '' : ' disabled') + '>' + pairOpts + '</select></div>' +
      '<p class="field-help">配对数据（如 8 名受试者训练前后）开启后使用配对样本 t 检验，分组变量需恰好 2 个水平；未开启时使用独立样本 Welch t 检验。</p></div>' +
      '</div>' +
      '<div class="validation-box" id="role-validation" aria-live="polite"></div>' +
      '<div class="role-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="go" data-step="1">' + ICON.arrowLeft + '返回数据</button>' +
      '<button class="btn btn-primary" type="button" id="btn-to-step3" data-action="go" data-step="3">下一步：查看统计与图表' + ICON.arrowRight + '</button></div>' +
      '</div>'
    );
  }

  function renderStep2() {
    const panel = document.getElementById('panel-2');
    if (!state.dataset) return renderEmpty(panel, 2);
    if (!state.analysis) recompute();
    panel.innerHTML =
      stepHead('Step 02 · Data dictionary & audit', '确认变量角色，先做数据质量审计', '指定分组变量、观测指标、单位与配对关系。审计会检查缺失、无法解析的数值、重复行与 IQR 离群值——只标记、不删除。') +
      '<div class="role-grid">' +
      '<div>' + roleFormHtml() + '</div>' +
      '<div id="audit-area">' + auditAreaHtml() + '</div>' +
      '</div>';
    updateRoleValidation();
  }

  function afterRoleChange() {
    recompute();
    renderAuditArea();
    updateRoleValidation();
    scheduleSave();
  }

  /* ======================================================================
   * 7. 第 3 步：统计与图表
   * ==================================================================== */

  function resultCardHtml(an, vc, idx, fig) {
    const rows = an.descriptives.filter((d) => d.variable === vc.name);
    const cmp = an.comparisons.find((c) => c.variable === vc.name);
    const prec = R.precisionFor(an, vc.name);
    const fmt = (v) => R.fmtNum(v, prec);
    const unitChip = vc.unit ? '<span class="unit-chip">' + esc(vc.unit) + '</span>' : '<span class="unit-chip is-missing">单位未提供</span>';

    let badge;
    if (!cmp || !cmp.test) badge = '<span class="chip chip-muted">仅描述统计</span>';
    else if (cmp.significant) badge = '<span class="chip chip-sig">' + (cmp.test === '单因素方差分析' ? '组别主效应显著' : '差异具有统计学意义') + '</span>';
    else badge = '<span class="chip chip-ns">未观察到显著差异</span>';

    const descTable =
      '<div class="rc-table-wrap"><table class="rc-table"><thead><tr><th>' + esc(an.groupCol || '样本') + '</th><th>n</th><th>均值</th><th>标准差</th><th>标准误</th><th>中位数</th><th>最小值</th><th>最大值</th></tr></thead><tbody>' +
      rows
        .map((r) => '<tr><td>' + esc(r.group) + '</td><td>' + r.n + '</td><td>' + fmt(r.mean) + '</td><td>' + fmt(r.sd) + '</td><td>' + fmt(r.se) + '</td><td>' + fmt(r.median) + '</td><td>' + fmt(r.min) + '</td><td>' + fmt(r.max) + '</td></tr>')
        .join('') +
      '</tbody></table></div>';

    let testPanel;
    if (cmp && cmp.test) {
      const isAnova = cmp.test === '单因素方差分析';
      const statBig = isAnova
        ? 'F(' + cmp.df[0] + ', ' + cmp.df[1] + ') = ' + Number(cmp.statistic).toFixed(2)
        : 't(' + R.fmtDf(cmp.df) + ') = ' + Number(cmp.statistic).toFixed(2);
      const esDigits = cmp.effectSizeName === 'η²' ? 3 : 2;
      const esPill = cmp.effectSize !== null && cmp.effectSize !== undefined ? '<span class="stat-pill">' + esc(cmp.effectSizeName) + ' = ' + Number(cmp.effectSize).toFixed(esDigits) + '</span>' : '';
      const pPill = '<span class="stat-pill is-accent">' + esc(R.fmtP(cmp.p)) + '</span>';
      const nText = cmp.test === '配对样本 t 检验' ? '有效配对 ' + cmp.nPairs + ' 对' : '各组 n = ' + rows.map((r) => r.n).join(' / ');

      let narrative = '';
      if (cmp.test === '独立样本 Welch t 检验') {
        const a = rows.find((r) => r.group === cmp.groups[0]);
        const b = rows.find((r) => r.group === cmp.groups[1]);
        if (a && b) {
          const diff = Number(cmp.meanDifference);
          narrative = esc(cmp.groups[1]) + '组均值较' + esc(cmp.groups[0]) + '组' + (diff > 0 ? '高' : diff < 0 ? '低' : '持平') + ' ' + fmt(Math.abs(diff)) + (vc.unit ? ' ' + esc(vc.unit) : '（单位未提供）') + '。';
        }
      } else if (cmp.test === '配对样本 t 检验') {
        narrative = '配对差值均值（' + esc(cmp.groups[1]) + ' − ' + esc(cmp.groups[0]) + '）= ' + R.fmtNum(cmp.meanDifference, prec) + (vc.unit ? ' ' + esc(vc.unit) : '') + '，有效配对 ' + cmp.nPairs + ' 对。';
      } else {
        narrative = rows.length + ' 组均值分别为 ' + rows.map((r) => esc(r.group) + ' ' + fmt(r.mean)).join('、') + (vc.unit ? ' ' + esc(vc.unit) : '') + '；η² = ' + Number(cmp.effectSize).toFixed(3) + '，即组别平方和约占总平方和的 ' + (Number(cmp.effectSize) * 100).toFixed(1) + '%。';
      }
      const verdict = cmp.significant
        ? isAnova ? '按 α = 0.05，组别主效应具有统计学意义。' : '按 α = 0.05，差异具有统计学意义。'
        : isAnova ? '按 α = 0.05，未观察到组别主效应的统计学显著差异；该结果不表示各组相同。' : '按 α = 0.05，未观察到统计学显著差异；该结果不表示两组相同或效应为零。';

      testPanel =
        '<div class="test-panel">' +
        '<div class="test-name">' + ICON.check + esc(cmp.test) + '</div>' +
        '<div class="test-big">' + esc(statBig) + '</div>' +
        '<div class="stat-pills">' + pPill + esPill + '<span class="stat-pill">' + esc(nText) + '</span></div>' +
        '<div class="test-verdict ' + (cmp.significant ? 'is-sig' : 'is-ns') + '">' + narrative + verdict + (isAnova ? '该检验不自动说明具体哪两组不同；本工具未执行事后比较。' : '') + '</div>' +
        '<p class="test-caution">p ≥ α 仅表示当前数据未提供足够证据拒绝原假设，不表示效应为零；工具不会自动判断独立性、正态性与方差齐性，请结合实验设计确认。</p>' +
        '</div>';
    } else {
      testPanel = '<div class="test-panel"><div class="test-name">最多只能确认描述统计</div><div class="test-none">' + esc((cmp && cmp.note) || '未指定分组变量，仅报告描述统计，不进行显著性检验。') + '</div></div>';
    }

    const chart = fig
      ? '<div class="fig-block">' + fig.svg +
        '<div class="fig-cap"><div><span class="fig-cap-label">Figure ' + fig.number + ' · 自动图注</span><p>' + esc(fig.caption) + '</p></div>' +
        '<div class="fig-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="copy-caption" data-fig="' + esc(fig.id) + '">' + ICON.copy + '复制图注</button>' +
        '<button class="btn btn-secondary btn-sm" type="button" data-action="download-png" data-fig="' + esc(fig.id) + '">' + ICON.download + 'PNG</button></div></div></div>'
      : '';

    return (
      '<article class="result-card">' +
      '<div class="rc-head"><div><span class="rc-eyebrow">指标 0' + (idx + 1) + '</span><h3 class="rc-title">' + esc(vc.base) + unitChip + '</h3></div>' + badge + '</div>' +
      '<div class="rc-grid"><div><div class="sub-label">描述统计</div>' + descTable + '</div><div><div class="sub-label">统计检验</div>' + testPanel + '</div></div>' +
      chart +
      '</article>'
    );
  }

  function renderStep3() {
    const panel = document.getElementById('panel-3');
    if (!state.dataset || !state.analysis) return renderEmpty(panel, 3);
    const an = state.analysis;
    const figsByVar = new Map();
    state.figures.forEach((f) => figsByVar.set(f.variable, f));
    if (!an.valueCols.length) {
      panel.innerHTML = renderEmpty(panel, 3);
      return;
    }
    const limitations = '<div class="callout callout-info">' + ICON.info + '<div><div class="callout-title">读图与解释边界</div><ul>' + an.limitations.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul></div></div>';
    const warnings = an.datasetWarnings.map((w) => '<div class="callout callout-warn">' + ICON.warn + '<div>' + esc(w) + '</div></div>').join('');
    const cards = an.valueCols.map((vc, i) => resultCardHtml(an, vc, i, figsByVar.get(vc.name))).join('');
    panel.innerHTML =
      stepHead('Step 03 · Statistics & figures', '统计结果与图表', '所有数值、统计量与图注均由第 2 步确认的同一份数据计算。图形使用箱线图叠加个体散点（或直方图），不绘制拟合线或显著性标记。') +
      '<div class="notice-stack">' + limitations + warnings + '</div>' + cards +
      '<div class="step-nav"><button class="btn btn-ghost" type="button" data-action="go" data-step="2">' + ICON.arrowLeft + '上一步：变量角色与审计</button>' +
      '<button class="btn btn-primary" type="button" data-action="go" data-step="4">下一步：生成报告草稿' + ICON.arrowRight + '</button></div>';
  }

  /* ======================================================================
   * 8. 第 4 步：报告草稿
   * ==================================================================== */

  function metaFormHtml(meta) {
    const fields = [
      { key: 'title', label: '实验名称', wide: true, placeholder: '例如：光照强度对小球藻净光合速率的影响' },
      { key: 'studentName', label: '姓名', placeholder: '姓名' },
      { key: 'studentId', label: '学号', placeholder: '学号' },
      { key: 'course', label: '课程', placeholder: '课程名称' },
      { key: 'group', label: '组别', placeholder: '所在实验组' },
      { key: 'date', label: '日期', type: 'date' },
      { key: 'instructor', label: '指导教师', placeholder: '指导教师' },
    ];
    return (
      '<div class="meta-grid">' +
      fields
        .map(
          (f) =>
            '<div class="meta-field' + (f.wide ? ' is-wide' : '') + '"><label for="meta-' + f.key + '">' + f.label + '</label>' +
            '<input class="input" id="meta-' + f.key + '" type="' + (f.type || 'text') + '" data-meta="' + f.key + '" value="' + esc((meta && meta[f.key]) || '') + '" placeholder="' + esc(f.placeholder || '') + '"></div>'
        )
        .join('') +
      '</div>'
    );
  }

  function charCount(v) {
    return String(v || '').replace(/\s+/g, '').length;
  }

  function editCardHtml(it, value) {
    const text = String(value || '');
    const todo = it.flag && text.trim().startsWith('材料未提供');
    const flag = it.flag
      ? '<span class="edit-flag' + (todo ? '' : ' is-ok') + '" data-flag="' + it.field + '">' + (todo ? '待补充' : '已填写') + '</span>'
      : '';
    return (
      '<details class="edit-card"' + (it.open ? ' open' : '') + '>' +
      '<summary><span class="edit-no">' + esc(it.no) + '</span><span class="edit-title">' + esc(it.title) + '</span>' + flag +
      '<span class="edit-count" data-count="' + it.field + '">' + charCount(text) + ' 字</span>' + ICON.chevron + '</summary>' +
      '<div class="edit-body"><textarea class="edit-textarea" rows="' + (it.rows || 4) + '" data-field="' + it.field + '" spellcheck="false" aria-label="' + esc(it.title) + '">' + esc(text) + '</textarea>' +
      (it.note ? '<p class="edit-note">' + it.note + '</p>' : '') + '</div></details>'
    );
  }

  function editorHtml(draft) {
    const head = [
      { no: '摘要', title: '摘要', field: 'abstract', rows: 5, open: true },
      { no: '关键词', title: '关键词', field: 'keywords', rows: 1 },
      { no: '1', title: '实验目的', field: 'objective', rows: 4, flag: true, note: '建议写成可观察、可检验的任务，不要在目的中提前给出结论。' },
      { no: '2', title: '实验原理', field: 'theory', rows: 4, flag: true },
      { no: '3', title: '材料与仪器', field: 'materials', rows: 4, flag: true },
      { no: '4', title: '实验方法', field: 'methods', rows: 4, flag: true, note: '只写实际执行的方法：对象、仪器、操作条件、重复次数与数据采集方式。' },
      { no: '5', title: '数据处理', field: 'dataProcessing', rows: 5, note: '由审计与统计方案自动生成，可手动微调；修改变量角色后会重新生成。' },
    ];
    let html = head.map((it) => editCardHtml(it, draft[it.field] || '')).join('');

    const items = draft.resultItems || [];
    const subHtml = items
      .map((item, i) => {
        const descKey = 'resultItems-' + i + '-descText';
        const cmpKey = 'resultItems-' + i + '-cmpText';
        return (
          '<div class="edit-sub">' +
          '<label><span>6.' + (i + 1) + ' ' + esc(item.title || item.base) + ' · 描述统计</span><span class="edit-count" data-count="' + descKey + '">' + charCount(item.descText) + ' 字</span></label>' +
          '<textarea class="edit-textarea" rows="3" data-field="resultItems" data-index="' + i + '" data-key="descText" spellcheck="false">' + esc(item.descText || '') + '</textarea>' +
          (state.analysis.groupCol
            ? '<label style="margin-top:12px"><span>组间比较与统计检验</span><span class="edit-count" data-count="' + cmpKey + '">' + charCount(item.cmpText) + ' 字</span></label>' +
              '<textarea class="edit-textarea" rows="3" data-field="resultItems" data-index="' + i + '" data-key="cmpText" spellcheck="false">' + esc(item.cmpText || '') + '</textarea>'
            : '') +
          '<p class="edit-note">对应的描述统计表、统计检验表与图 ' + (i + 1) + ' 会根据第 3 步分析结果自动插入本节，无需手工复制。</p>' +
          '</div>'
        );
      })
      .join('');
    html +=
      '<details class="edit-card" open><summary><span class="edit-no">6</span><span class="edit-title">结果</span><span class="edit-count">' + items.length + ' 个指标</span>' + ICON.chevron + '</summary>' +
      '<div class="edit-body">' + (subHtml || '<p class="edit-note">还没有观测指标，请回到第 2 步勾选。</p>') + '</div></details>';

    const tail = [
      { no: '7', title: '讨论', field: 'discussion', rows: 7, note: '讨论解释“为什么”：与假设、理论和文献比较，说明偏差来源与局限；不要把结果段复制进讨论。' },
      { no: '8', title: '结论', field: 'conclusion', rows: 5, note: '每条结论都需要结果支持，并写明适用范围；不要超出数据与实验设计。' },
      { no: '9', title: '常见错误与数据质量检查', field: 'qualityCheck', rows: 5 },
      { no: '10', title: '参考文献', field: 'references', rows: 3, flag: true, note: '按课程要求的格式补充；未填写时保留“材料未提供”。' },
      { no: '附录 B', title: '原始记录与补充材料', field: 'appendixB', rows: 3, flag: true },
    ];
    html += tail.map((it) => editCardHtml(it, draft[it.field] || '')).join('');
    return html;
  }

  function autosize(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(560, Math.max(46, ta.scrollHeight + 2)) + 'px';
  }
  function autosizeAll() {
    $$('#editor-pane .edit-textarea').forEach(autosize);
  }

  function renderStep4() {
    const panel = document.getElementById('panel-4');
    if (!state.dataset) return renderEmpty(panel, 4);
    ensureDraft();
    if (state.draftNotice) {
      toast('变量角色或单位已更新，自动草稿内容已同步（手动填写的章节保留）');
      state.draftNotice = false;
    }
    const draft = state.draft;
    panel.innerHTML =
      stepHead('Step 04 · Report draft', '编辑报告草稿，实时预览排版', '左侧内容可直接修改，右侧按 A4 纸张实时预览。标有“待补充”的章节仍是占位文字，请依据实验指导书替换；表格与图形随分析结果自动生成。') +
      '<div class="card meta-card">' + metaFormHtml(draft.meta) + '</div>' +
      '<div class="toolbar"><div class="toolbar-title"><b>报告草稿</b><span class="muted">先写事实，再写统计，再写有限的解释</span></div>' +
      '<div class="toolbar-group">' +
      '<button class="btn btn-ghost btn-sm" type="button" data-action="regen-draft">重新生成自动内容</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-action="copy-md">' + ICON.copy + '复制 Markdown</button>' +
      '<button class="btn btn-secondary btn-sm" type="button" data-action="print-report">打印 / PDF</button>' +
      '<button class="btn btn-secondary btn-sm" type="button" data-action="download-md">' + ICON.download + 'Markdown</button>' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="download-docx">' + ICON.download + '下载 Word (.docx)</button>' +
      '</div></div>' +
      '<div class="report-layout">' +
      '<div class="editor-pane" id="editor-pane">' + editorHtml(draft) + '</div>' +
      '<aside class="preview-pane" aria-label="报告预览">' +
      '<div class="preview-bar"><span class="label"><span class="live-dot"></span>实时预览</span><span class="preview-stats" id="preview-stats"></span></div>' +
      '<div class="preview-scroll" id="preview-scroll"><div class="paper" id="paper"></div></div>' +
      '</aside></div>' +
      '<div class="step-nav"><button class="btn btn-ghost" type="button" data-action="go" data-step="3">' + ICON.arrowLeft + '上一步：统计与图表</button>' +
      '<button class="btn btn-primary" type="button" data-action="go" data-step="5">下一步：质量检查与导出' + ICON.arrowRight + '</button></div>';
    autosizeAll();
    renderPreview();
  }

  /* ---------- 报告文档构建与预览 ---------- */

  function buildDoc() {
    return R.buildReportDocument(state.draft, {
      dataset: state.dataset,
      analysis: state.analysis,
      figures: state.figures,
      checklistPending: pendingItems(),
    });
  }

  function renderPaperHtml(blocks) {
    let html = '';
    blocks.forEach((b) => {
      if (b.type === 'cover') {
        const meta = (b.meta || [])
          .map((pair) => '<span><em>' + esc(pair[0]) + '：</em>' + (pair[1] ? esc(pair[1]) : '<span class="blank">＿＿＿＿</span>') + '</span>')
          .join('');
        html += '<header class="paper-cover"><h1>' + esc(b.title || '实验报告') + '</h1><div class="paper-meta">' + meta + '</div><div class="paper-rule"></div></header>';
      } else if (b.type === 'heading') {
        html += b.level === 2 ? '<h3 class="paper-h2">' + esc(b.text) + '</h3>' : '<h2 class="paper-h1">' + esc(b.text) + '</h2>';
      } else if (b.type === 'paragraph') {
        const text = String(b.text || '');
        const cls = 'paper-p' + (b.small ? ' is-small' : '') + (!b.small && text.trim().startsWith('材料未提供') ? ' is-todo' : '');
        html += '<p class="' + cls + '">' + esc(text).replace(/\n/g, '<br>') + '</p>';
      } else if (b.type === 'keywords') {
        html += '<p class="paper-keywords"><strong>关键词：</strong>' + esc(b.text || '') + '</p>';
      } else if (b.type === 'table') {
        const headers = b.headers || [];
        const align = b.align || [];
        html +=
          '<figure class="paper-table"><figcaption>' + esc(b.caption || '') + '</figcaption><div class="table-scroll"><table><thead><tr>' +
          headers.map((h) => '<th>' + esc(h) + '</th>').join('') +
          '</tr></thead><tbody>' +
          (b.rows || [])
            .map((r) => '<tr>' + headers.map((_, i) => '<td class="ta-' + (align[i] === 'right' ? 'right' : align[i] === 'center' ? 'center' : 'left') + '">' + esc(r[i] === undefined ? '' : r[i]) + '</td>').join('') + '</tr>')
            .join('') +
          '</tbody></table></div></figure>';
      } else if (b.type === 'figure') {
        const fig = b.figure || {};
        html += '<figure class="paper-figure">' + (fig.svg || '') + '<figcaption>' + esc(b.caption || '') + '</figcaption></figure>';
      }
    });
    return html;
  }

  let previewTimer = null;
  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 120);
  }

  function renderPreview() {
    const paper = $('#paper');
    if (!paper || !state.draft || !state.analysis) return;
    const blocks = buildDoc().blocks;
    paper.innerHTML = renderPaperHtml(blocks);
    const statsEl = $('#preview-stats');
    if (statsEl) {
      let chars = 0;
      blocks.forEach((b) => {
        if (b.type === 'paragraph' || b.type === 'keywords') chars += charCount(b.text);
        else if (b.type === 'table' || b.type === 'figure') chars += charCount(b.caption);
      });
      statsEl.textContent = '约 ' + chars + ' 字 · 图 ' + blocks.filter((b) => b.type === 'figure').length + ' 幅 · 表 ' + blocks.filter((b) => b.type === 'table').length + ' 张';
    }
  }

  function updateEditorBadges(t) {
    const isResult = t.dataset.field === 'resultItems';
    const key = isResult ? 'resultItems-' + t.dataset.index + '-' + t.dataset.key : t.dataset.field;
    const scope = isResult ? t.closest('.edit-sub') : t.closest('.edit-card');
    if (!scope) return;
    const cnt = scope.querySelector('[data-count="' + key + '"]');
    if (cnt) cnt.textContent = charCount(t.value) + ' 字';
    if (!isResult) {
      const flag = scope.querySelector('[data-flag="' + t.dataset.field + '"]');
      if (flag) {
        const todo = t.value.trim().startsWith('材料未提供');
        flag.textContent = todo ? '待补充' : '已填写';
        flag.classList.toggle('is-ok', !todo);
      }
    }
  }

  /* ======================================================================
   * 9. 第 5 步：质量检查清单
   * ==================================================================== */

  function collectDraftText(draft) {
    const parts = [draft.abstract, draft.keywords, draft.objective, draft.theory, draft.materials, draft.methods, draft.dataProcessing, draft.discussion, draft.conclusion, draft.qualityCheck, draft.references, draft.appendixB];
    (draft.resultItems || []).forEach((it) => parts.push(it.title, it.descText, it.cmpText));
    if (draft.meta) parts.push(draft.meta.title);
    return parts.filter(Boolean).join('\n');
  }

  function checklistContext() {
    const an = state.analysis;
    const draft = state.draft;
    const textAll = collectDraftText(draft);
    const unitsMissing = an.valueCols.filter((v) => !v.unit).map((v) => v.base);
    const todoCount = (textAll.match(/材料未提供/g) || []).length;
    const absWords = ['证明', '完全一致', '非常准确', '显著优于'].filter((w) => textAll.includes(w));
    const hasNonSig = an.comparisons.some((c) => c.test && c.significant === false);
    const claimedEqual = /没有差异|无差异|效果完全一致|两组完全相同|两组效果相同|各组完全相同/.test(textAll);
    const refs = String(draft.references || '').trim();
    const nList = an.valueCols.map((v) => an.descriptives.filter((d) => d.variable === v.name).reduce((a, r) => a + r.n, 0));
    const nPhrase = nList.length ? (Math.min.apply(null, nList) === Math.max.apply(null, nList) ? nList[0] + ' 个' : Math.min.apply(null, nList) + '–' + Math.max.apply(null, nList) + ' 个') : '—';
    const tests = Array.from(new Set(an.comparisons.filter((c) => c.test).map((c) => c.test)));
    const figKinds = new Set(state.figures.map((f) => f.kind));
    let figKindsText = '当前没有图表。';
    if (state.figures.length) {
      if (figKinds.size === 1 && figKinds.has('box')) figKindsText = '全部图表为箱线图叠加个体散点（标注 IQR、中位数与须线），未使用会掩盖个体分布的柱状图。';
      else if (figKinds.size === 1 && figKinds.has('histogram')) figKindsText = '使用直方图展示观测分布，未使用柱状图。';
      else figKindsText = '分组数据使用箱线图叠加个体散点，未分组数据使用直方图。';
    }
    const doc = R.buildReportDocument(draft, { dataset: state.dataset, analysis: an, figures: state.figures });
    return {
      analysis: an,
      dataset: state.dataset,
      draft,
      figures: state.figures,
      textAll,
      unitsMissing,
      todoCount,
      absWords,
      hasNonSig,
      claimedEqual,
      refsFilled: refs !== '' && !refs.startsWith('材料未提供'),
      placeholders: /\{\{|TODO|}}/.test(textAll),
      nPhrase,
      testList: tests.length ? tests.join('、') : '未执行显著性检验',
      effectList: an.comparisons
        .filter((c) => c.test && c.effectSize !== null && c.effectSize !== undefined)
        .map((c) => c.effectSizeName + ' = ' + Number(c.effectSize).toFixed(c.effectSizeName === 'η²' ? 3 : 2))
        .join('、'),
      designText: an.paired ? '配对设计（配对键「' + an.pairCol + '」，分组「' + an.groupCol + '」）' : an.groupCol ? '独立样本（分组「' + an.groupCol + '」，' + an.groups.length + ' 个水平）' : '未指定分组变量（仅描述统计）',
      pairedNote: an.paired ? '配对数据使用配对样本 t 检验，未使用独立样本检验。' : an.groupCol ? '数据按独立样本处理，未使用配对检验。' : '未进行组间检验。',
      multiGroup: an.groups.length > 2,
      figCount: state.figures.length,
      tableCount: doc.summary.tableCount,
      outlierTotal: an.audit.reduce((a, c) => a + c.outlierRows.length, 0),
      figKindsText,
    };
  }

  /** 清单定义：每条文字对应仓库 references/error-checklist.md 的检查项 */
  function buildChecklistDefs() {
    return [
      {
        id: 'data',
        title: '数据与计算',
        items: [
          { id: 'd1', text: '原始数据和报告使用同一个版本；没有覆盖原始文件。', auto: () => ({ status: 'pass', note: '只读分析：数据仅在浏览器内存中计算，原文件不会被写入或覆盖。' }) },
          { id: 'd2', text: '列名、单位、组别和重复关系已经确认。' },
          { id: 'd3', text: '正文、摘要、表格和图中的 n 一致。', auto: (c) => ({ status: 'pass', note: '正文、表格与图注中的 n 均由同一分析结果生成（有效观测：' + c.nPhrase + '）；如手工改写过正文请复核。' }) },
          { id: 'd4', text: '均值、差值、百分比、SD/SE、p 值和效应量能由同一数据复算。', auto: () => ({ status: 'pass', note: '所有统计量、p 值与效应量由同一份数据一次计算；analysis_summary.json 随交付包导出，可用于复核。' }) },
          { id: 'd5', text: '没有混用百分比与百分点、SD 与 SE、秒与分钟、mg 与 g 等单位。' },
          { id: 'd6', text: '缺失值、离群值和排除记录均说明理由。', auto: (c) => ({ status: 'pending', note: '自动统计：缺失单元格 ' + c.analysis.combinedMissingCells + ' 个、IQR 离群标记 ' + c.outlierTotal + ' 个，均未删除；处理规则已写入第 5 节，需你对照原始记录确认理由。' }) },
          { id: 'd7', text: '有效数字和保留位数在使用同一指标时保持一致。', auto: () => ({ status: 'pass', note: '同一指标的均值、标准差等使用统一小数位，全文由同一格式化规则生成。' }) },
        ],
      },
      {
        id: 'stat',
        title: '统计',
        items: [
          { id: 's1', text: '检验方法与实验设计匹配。', auto: (c) => ({ status: 'pending', note: '当前设计：' + c.designText + '；检验：' + c.testList + '。检验由所选变量角色自动匹配，请确认设计声明本身正确。' }) },
          { id: 's2', text: '两组独立数据没有误用配对检验，配对数据没有误用独立样本检验。', auto: (c) => ({ status: 'pass', note: '已按所选设计执行：' + c.designText + '；' + c.pairedNote }) },
          { id: 's3', text: '三组及以上没有反复做未校正的两两 t 检验。', auto: (c) => ({ status: 'pass', note: c.multiGroup ? '多组数据仅执行单因素方差分析，未进行未校正的两两比较，也未自动执行事后比较。' : '当前不涉及三组及以上比较，未做两两 t 检验。' }) },
          { id: 's4', text: 'p 值没有被解释为“原假设为真的概率”。' },
          { id: 's5', text: '不显著没有被写成“两组效果相同”或“没有差异”。', auto: (c) => (c.hasNonSig ? (c.claimedEqual ? { status: 'pending', note: '草稿中可能出现“相同 / 无差异”类表述，请复核是否把不显著写成了等效。' } : { status: 'pass', note: '草稿对不显著结果的表述为“未观察到统计学显著差异”，未写成两组相同。' }) : { status: 'pass', note: '当前没有“不显著”的检验结果需要核对。' }) },
          { id: 's6', text: '显著性与效应量、置信区间和实际意义一起解释。', auto: (c) => ({ status: 'pending', note: '已报告 p 值与效应量（' + (c.effectList || '—') + '）；本工具未计算置信区间，请结合置信区间与实际意义补充解释。' }) },
          { id: 's7', text: '相关关系没有被写成因果关系。', auto: () => ({ status: 'pending', note: '草稿结论已声明“不能单独支持因果结论”；请复核手写讨论中没有把组间差异或相关写成因果。' }) },
          { id: 's8', text: '回归报告包含系数、CI、模型拟合和基本残差检查。', auto: () => ({ status: 'pass', note: '本报告未执行回归分析，本项不适用。' }) },
          { id: 's9', text: '脚本或软件名称、版本及使用了何种检验已写明，必要时提供原始输出。', auto: (c) => ({ status: 'pass', note: '第 5 节已写明检验名称（' + c.testList + '）与 α 水平；计算由浏览器内置分析模块完成，analysis_summary.json 提供完整原始输出。' }) },
        ],
      },
      {
        id: 'chart',
        title: '图表',
        items: [
          { id: 'c1', text: '图题在图下，表题在表上。', auto: () => ({ status: 'pass', note: '预览与 Word 导出均按“图题在下、表题在上”生成。' }) },
          {
            id: 'c2',
            text: '图注写明条件、变量、n、统计量、误差线定义和单位。',
            auto: (c) => (c.unitsMissing.length
              ? { status: 'pending', note: '以下指标未填写单位：' + c.unitsMissing.join('、') + '，图注中已标注“材料未提供”，请补填单位后重新生成。' }
              : { status: 'pass', note: '图注包含分组条件、变量、各组 n、箱体/须线/散点定义与单位。' }),
          },
          {
            id: 'c3',
            text: '每个图都有轴标题和单位。',
            auto: (c) => (c.unitsMissing.length
              ? { status: 'pending', note: '以下指标的坐标轴缺少单位：' + c.unitsMissing.join('、') + '。' }
              : { status: 'pass', note: '所有图表的横纵轴均带标题，数值轴标注了单位。' }),
          },
          { id: 'c4', text: '柱状图没有掩盖有意义的个体分布；适合时使用箱线图加散点。', auto: (c) => ({ status: 'pass', note: c.figKindsText }) },
          { id: 'c5', text: '颜色、线型、标记在灰度打印或色觉差异下仍可区分。', auto: () => ({ status: 'pass', note: '各组按横轴位置区分，并叠加个体散点与离群菱形标记；颜色不是唯一区分方式，灰度打印可辨。' }) },
          { id: 'c6', text: '不用平滑线、拟合线或显著性标记掩盖不支持的结论。', auto: () => ({ status: 'pass', note: '图表未绘制平滑线、拟合线或显著性标记。' }) },
          { id: 'c7', text: '图表编号连续，正文按顺序引用。', auto: (c) => ({ status: 'pass', note: '图 1–' + c.figCount + '、表 1–' + c.tableCount + ' 连续编号，并在结果正文中按顺序出现。' }) },
        ],
      },
      {
        id: 'writing',
        title: '写作',
        items: [
          { id: 'w1', text: '目的是任务，方法是操作，结果是事实，讨论是解释，结论是有限推断。' },
          { id: 'w2', text: '结果段先给数值，再给统计，再给有限解释。', auto: () => ({ status: 'pass', note: '结果段按“描述数值 → 统计量与 p 值 → 有限解释”的句式生成。' }) },
          {
            id: 'w3',
            text: '“证明”“完全一致”“非常准确”等绝对化措辞有真实依据。',
            auto: (c) => (c.absWords.length
              ? { status: 'pending', note: '草稿中检出绝对化措辞：' + c.absWords.join('、') + '，请确认有真实数据依据或改写。' }
              : { status: 'pass', note: '草稿中未检出“证明 / 完全一致 / 非常准确 / 显著优于”等绝对化措辞。' }),
          },
          { id: 'w4', text: '没有把教师材料中的预期结果当成实测结果。' },
          { id: 'w5', text: '没有补写未执行的步骤、缺失的仪器读数或未计算的统计量。', auto: () => ({ status: 'pass', note: '未执行的事后比较、未检验的前提假设均未写入结果与结论；缺失材料保留“材料未提供”。' }) },
          { id: 'w6', text: '摘要和结论没有超出结果数据或实验设计。', auto: () => ({ status: 'pending', note: '摘要与结论由结果模板生成并声明了适用范围；如手工改写，请确认没有超出数据与设计。' }) },
          {
            id: 'w7',
            text: '参考文献和引用格式符合课程要求。',
            auto: (c) => (c.refsFilled ? { status: 'pass', note: '参考文献章节已填写，请核对是否符合课程要求的引用格式。' } : { status: 'pending', note: '参考文献仍为占位内容，请按课程要求补充。' }),
          },
        ],
      },
      {
        id: 'deliver',
        title: '交付',
        items: [
          {
            id: 'v1',
            text: 'Word 中无 {{PLACEHOLDER}}、TODO 或示例文字。',
            auto: (c) => (c.todoCount > 0 || c.placeholders
              ? { status: 'pending', note: '草稿中仍有 ' + c.todoCount + ' 处“材料未提供”占位说明' + (c.placeholders ? '，并检出 {{ }} / TODO' : '') + '；请在“报告草稿”中替换或确认确属材料不足。' }
              : { status: 'pass', note: '草稿中未发现未替换的占位符、TODO 或示例文字。' }),
          },
          { id: 'v2', text: '目录、页码、图号、表号、标题层级和分页正常。', auto: () => ({ status: 'pending', note: 'Word 已自动生成页脚页码、连续图表编号与标题层级；本工具不自动生成目录，如课程要求目录请在 Word 中补充后确认。' }) },
          { id: 'v3', text: '图片清晰，文件可打开，表格未超出页边距。', auto: () => ({ status: 'pass', note: '图表以 2× 分辨率 PNG 嵌入 Word，表格宽度按版心（约 15.98 cm）自适应；建议导出后打开 Word 再核对一次。' }) },
          { id: 'v4', text: 'quality_check.md 列出了所有“材料不足，待确认”项。', auto: () => ({ status: 'pass', note: 'quality_check.md 与本节状态同步生成，文末列出全部待确认项。' }) },
        ],
      },
    ];
  }

  function evaluateChecklist() {
    const ctx = checklistContext();
    const defs = buildChecklistDefs();
    const groups = defs.map((g) => ({
      id: g.id,
      title: g.title,
      items: g.items.map((it) => {
        const auto = it.auto ? it.auto(ctx) : null;
        const override = state.checklist[it.id];
        const status = override || (auto ? auto.status : 'pending');
        return { id: it.id, text: it.text, auto: !!it.auto, note: auto ? auto.note : '', status, overridden: !!override };
      }),
    }));
    const all = groups.reduce((acc, g) => acc.concat(g.items), []);
    const counts = {
      total: all.length,
      pass: all.filter((i) => i.status === 'pass').length,
      fixed: all.filter((i) => i.status === 'fixed').length,
      pending: all.filter((i) => i.status === 'pending').length,
    };
    return { groups, all, counts, ctx };
  }

  function pendingItems() {
    if (!state.draft || !state.analysis) return [];
    return evaluateChecklist().all.filter((i) => i.status === 'pending').map((i) => i.text);
  }

  function renderStep5() {
    const panel = document.getElementById('panel-5');
    if (!state.dataset) return renderEmpty(panel, 5);
    ensureDraft();
    const ev = evaluateChecklist();
    const c = ev.counts;
    const donePct = c.total ? Math.round(((c.pass + c.fixed) / c.total) * 100) : 0;
    const statusLabel = { pass: '通过', fixed: '已修正', pending: '待确认' };

    const groupsHtml = ev.groups
      .map((g, gi) => {
        const gPass = g.items.filter((i) => i.status === 'pass').length;
        const gDone = g.items.filter((i) => i.status === 'pass' || i.status === 'fixed').length;
        return (
          '<section class="check-group" aria-label="' + esc(g.title) + '"><header class="check-group-head">' +
          '<h3><span class="gnum">0' + (gi + 1) + '</span>' + esc(g.title) + '</h3><span class="cnt">已确认 ' + gDone + ' / ' + g.items.length + '</span></header><ul>' +
          g.items
            .map(
              (it) =>
                '<li class="check-item" data-status="' + it.status + '"><div class="check-main">' +
                '<p class="check-text">' + esc(it.text) + (it.auto ? '<span class="auto-badge" title="依据当前数据与分析结果自动给出，可手动覆盖">自动核验</span>' : '') + '</p>' +
                (it.note ? '<p class="check-note">' + esc(it.note) + '</p>' : '') +
                '</div><div class="seg" role="group" aria-label="检查状态">' +
                ['pass', 'fixed', 'pending']
                  .map((st) => '<button type="button" data-action="set-check" data-check="' + it.id + '" data-status="' + st + '" class="' + (it.status === st ? 'is-active' : '') + '" aria-pressed="' + (it.status === st) + '">' + statusLabel[st] + '</button>')
                  .join('') +
                '</div></li>'
            )
            .join('') +
          '</ul></section>'
        );
      })
      .join('');

    const pending = ev.all.filter((i) => i.status === 'pending');
    const pendingHtml = pending.length
      ? '<ol>' + pending.map((i) => '<li>' + esc(i.text) + '</li>').join('') + '</ol>'
      : '<div class="pending-none">' + ICON.check + '全部检查项已确认，无待确认事项。</div>';

    panel.innerHTML =
      stepHead('Step 05 · Quality check & export', '提交前逐项复核', '每项状态只能写“通过”“已修正”或“材料不足，待确认”。标注“自动核验”的条目依据当前数据与分析结果给出，可手动覆盖；其余条目需要你逐项确认。') +
      '<div class="check-summary">' +
      '<div class="sum-tile t-total"><div class="v">' + c.total + '</div><div class="k"><span class="dot"></span>检查项总数</div></div>' +
      '<div class="sum-tile t-pass"><div class="v">' + c.pass + '</div><div class="k"><span class="dot"></span>通过</div></div>' +
      '<div class="sum-tile t-fixed"><div class="v">' + c.fixed + '</div><div class="k"><span class="dot"></span>已修正</div></div>' +
      '<div class="sum-tile t-pending"><div class="v">' + c.pending + '</div><div class="k"><span class="dot"></span>材料不足，待确认</div></div>' +
      '</div>' +
      '<div class="check-progress" aria-hidden="true"><span style="width:' + donePct + '%"></span></div>' +
      groupsHtml +
      '<div class="card pending-card"><h4>' + ICON.warn + '待确认事项（' + pending.length + '）</h4>' + pendingHtml + '</div>' +
      '<div class="card export-card">' +
      '<div class="export-copy"><span class="eyebrow">Deliverables</span><h3>导出交付文件</h3>' +
      '<p>交付包内容与 skill 默认交付物对应：可编辑的 Word 报告、<code>figures/</code> 图表、<code>analysis_summary.json</code>、<code>data_audit.csv</code> 与 <code>quality_check.md</code>，另附 Markdown 版报告便于二次编辑。</p>' +
      '<ul class="file-list">' +
      '<li><code>实验报告.docx</code><span>含标题层级、三线表、2× 分辨率 PNG 图表与页脚页码</span></li>' +
      '<li><code>实验报告.md</code><span>Markdown 版本，图片以 figures/ 相对路径引用</span></li>' +
      '<li><code>figures/*.png</code><span>每张图表的 2× 分辨率 PNG（1440 × 840）</span></li>' +
      '<li><code>analysis_summary.json</code><span>审计、描述统计、检验结果、局限性与图注的机器可读汇总</span></li>' +
      '<li><code>data_audit.csv</code><span>列级审计表（UTF-8 BOM，可直接用 Excel 打开）</span></li>' +
      '<li><code>quality_check.md</code><span>本页清单逐项状态与待确认事项汇总</span></li>' +
      '</ul></div>' +
      '<div class="export-actions">' +
      '<button class="btn btn-primary" type="button" data-action="download-zip">' + ICON.download + '下载交付包 (.zip)</button>' +
      '<button class="btn btn-secondary" type="button" data-action="download-docx">' + ICON.download + '仅下载 Word (.docx)</button>' +
      '<button class="btn btn-secondary" type="button" data-action="download-checklist">' + ICON.download + '下载质量检查清单 (.md)</button>' +
      '<button class="btn btn-ghost" type="button" data-action="go" data-step="4">' + ICON.arrowLeft + '返回报告草稿修改</button>' +
      '</div></div>' +
      '<div class="step-nav"><button class="btn btn-ghost" type="button" data-action="go" data-step="4">' + ICON.arrowLeft + '上一步：报告草稿</button>' +
      '<button class="btn btn-ghost btn-danger-ghost" type="button" data-action="reset">清空当前工作区，重新开始</button></div>';
  }

  /* ======================================================================
   * 10. 导出内容构建
   * ==================================================================== */

  function csvCell(v) {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function buildAuditCsv() {
    const header = ['列名', '数据类型', '角色', '单位', '缺失单元格', '无法解析为数值', '唯一值数量', 'IQR离群标记数', '离群标记行号(数据行,从1开始)', '离群值'];
    const rows = [header].concat(
      state.analysis.audit.map((c) => [
        c.column,
        c.type,
        c.role,
        c.unit || '',
        c.missing,
        c.type === 'numeric' ? c.invalidNumeric : '',
        c.unique,
        c.type === 'numeric' ? c.outlierRows.length : '',
        c.outlierRows.join(' '),
        c.outlierValues.join(' '),
      ])
    );
    return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  function buildAnalysisSummary() {
    const an = state.analysis;
    const ds = state.dataset;
    return {
      generated_at: new Date().toISOString(),
      generator: '实验报告助手（网页版，浏览器本地计算）',
      source_file: ds.name,
      shape: { rows: ds.rowCount, columns: ds.columns.length },
      group_column: an.groupCol,
      pair_column: an.pairCol,
      paired: an.paired,
      numeric_columns: an.valueCols.map((v) => v.name),
      alpha: an.alpha,
      combined_missing_cells: an.combinedMissingCells,
      duplicate_rows: an.duplicateRows,
      audit: an.audit.map((c) => ({
        column: c.column,
        dtype: c.type,
        role: c.role,
        unit: c.unit || null,
        missing: c.missing,
        invalid_numeric: c.invalidNumeric,
        unique: c.unique,
        iqr_outliers: c.outlierRows.length,
        outlier_rows: c.outlierRows,
        outlier_values: c.outlierValues,
        q1: c.q1,
        q3: c.q3,
        iqr: c.iqr,
        lower_fence: c.lower,
        upper_fence: c.upper,
      })),
      descriptives: an.descriptives.map((d) => ({
        group: d.group,
        variable: d.variable,
        unit: d.unit || null,
        n: d.n,
        mean: d.mean,
        median: d.median,
        sd: d.sd,
        se: d.se,
        min: d.min,
        max: d.max,
      })),
      comparisons: an.comparisons.map((c) => ({
        variable: c.variable,
        design: c.design,
        test: c.test,
        statistic: c.statistic,
        df: c.df,
        p: c.p,
        effect_size: c.effectSize,
        effect_size_name: c.effectSizeName,
        mean_difference: c.meanDifference === undefined ? null : c.meanDifference,
        n_pairs: c.nPairs === undefined ? null : c.nPairs,
        groups: c.groups || null,
        significant: c.significant === undefined ? null : c.significant,
        alpha: an.alpha,
        note: c.note || null,
      })),
      limitations: an.limitations.concat(an.datasetWarnings),
      figures: state.figures.map((f) => ({ path: f.fileName, variable: f.variable, kind: f.kind, suggested_caption: f.caption, caption: f.caption })),
    };
  }

  function buildQualityCheckMd() {
    const ev = evaluateChecklist();
    const lines = [];
    lines.push('# 质量检查清单', '');
    lines.push('- 数据文件：' + state.dataset.name);
    lines.push('- 生成时间：' + dateStamp());
    lines.push('- 设计：' + ev.ctx.designText + '；检验：' + ev.ctx.testList + '；α = ' + state.analysis.alpha);
    lines.push('- 状态统计：共 ' + ev.counts.total + ' 项；通过 ' + ev.counts.pass + ' 项，已修正 ' + ev.counts.fixed + ' 项，材料不足，待确认 ' + ev.counts.pending + ' 项');
    lines.push('');
    lines.push('每项状态只能为“通过”“已修正”或“材料不足，待确认”。标注“自动核验”的条目依据当前数据与分析结果自动给出，可手动覆盖。', '');
    ev.groups.forEach((g, i) => {
      lines.push('## ' + (i + 1) + '. ' + g.title, '');
      g.items.forEach((it) => {
        const label = it.status === 'pass' ? '通过' : it.status === 'fixed' ? '已修正' : '材料不足，待确认';
        lines.push('- [' + label + '] ' + it.text);
        if (it.note) lines.push('  - ' + (it.auto ? '自动核验：' : '说明：') + it.note);
      });
      lines.push('');
    });
    const pending = ev.all.filter((i) => i.status === 'pending');
    lines.push('## 待确认事项汇总', '');
    if (pending.length) pending.forEach((it, i) => lines.push(i + 1 + '. ' + it.text));
    else lines.push('无。全部检查项已确认。');
    lines.push('');
    return lines.join('\n');
  }

  async function renderFigurePng(fig) {
    const blob = await C.svgToPngBlob(fig.svg, fig.width, fig.height, 2);
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function buildDocxBytes() {
    const doc = buildDoc();
    const images = {};
    for (const b of doc.blocks) {
      if (b.type !== 'figure') continue;
      const fig = b.figure;
      images[fig.id] = { png: await renderFigurePng(fig), width: fig.width, height: fig.height };
    }
    const bytes = X.buildDocx(doc.blocks, { images, title: doc.meta.title || '实验报告' });
    return { bytes, blocks: doc.blocks, doc };
  }

  async function withBusy(btn, fn) {
    if (!btn) {
      try {
        await fn();
      } catch (err) {
        toast(err && err.message ? err.message : '操作失败，请重试', 'error');
      }
      return;
    }
    if (btn.disabled) return;
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span>生成中…';
    try {
      await fn();
    } catch (err) {
      console.error(err);
      toast(err && err.message ? err.message : '操作失败，请重试', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  }

  async function actionDownloadDocx(btn) {
    await withBusy(btn, async () => {
      const { bytes } = await buildDocxBytes();
      downloadBytes(bytes, '实验报告_' + safeTitle() + '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast('已生成 Word 文档（含表格、图表与页脚页码）', 'success');
    });
  }

  function actionDownloadMd(btn) {
    const md = X.buildMarkdown(buildDoc().blocks);
    downloadBytes(md, '实验报告_' + safeTitle() + '.md', 'text/markdown;charset=utf-8');
    toast('已下载 Markdown 报告；图片可在第 3 步分别下载，或直接下载交付包获取 figures/', 'success');
  }

  function actionCopyMd(btn) {
    const md = X.buildMarkdown(buildDoc().blocks);
    copyText(md)
      .then(() => toast('已复制 Markdown 报告到剪贴板', 'success'))
      .catch(() => toast('复制失败，请改用“下载 Markdown”', 'error'));
  }

  function actionDownloadChecklist(btn) {
    downloadBytes(buildQualityCheckMd(), 'quality_check.md', 'text/markdown;charset=utf-8');
    toast('已下载 quality_check.md（含全部检查项状态与待确认汇总）', 'success');
  }

  async function actionDownloadZip(btn) {
    await withBusy(btn, async () => {
      const { bytes: docxBytes, blocks } = await buildDocxBytes();
      const payload = [];
      payload.push({ name: '实验报告.docx', data: docxBytes });
      payload.push({ name: '实验报告.md', data: X.buildMarkdown(blocks) });
      for (const fig of state.figures) {
        payload.push({ name: fig.fileName, data: await renderFigurePng(fig) });
      }
      payload.push({ name: 'analysis_summary.json', data: JSON.stringify(buildAnalysisSummary(), null, 2) + '\n' });
      payload.push({ name: 'data_audit.csv', data: buildAuditCsv() });
      payload.push({ name: 'quality_check.md', data: buildQualityCheckMd() });
      const zip = X.zipStore(payload, new Date());
      downloadBytes(zip, '实验报告交付包_' + safeTitle() + '.zip', 'application/zip');
      toast('已生成交付包：Word、Markdown、figures/、analysis_summary.json、data_audit.csv、quality_check.md', 'success');
    });
  }

  function actionDownloadPng(btn, figId) {
    const fig = state.figures.find((f) => f.id === figId);
    if (!fig) return;
    withBusy(btn, async () => {
      const png = await renderFigurePng(fig);
      const base = (fig.fileName || 'figures/figure.png').split('/').pop();
      downloadBytes(png, base, 'image/png');
      toast('已下载 2× 分辨率 PNG（1440 × 840）', 'success');
    });
  }

  function actionCopyCaption(btn, figId) {
    const fig = state.figures.find((f) => f.id === figId);
    if (!fig) return;
    copyText(fig.caption)
      .then(() => toast('已复制图注', 'success'))
      .catch(() => toast('复制失败，请手动选择图注文字', 'error'));
  }

  async function actionRegenDraft() {
    const ok = window.confirm('将根据当前分析结果重新生成“摘要、数据处理、结果段、讨论、结论、质量检查”等自动内容；你手动填写的“实验目的、实验原理、材料与仪器、实验方法、参考文献、附录 B”与元信息会保留。继续吗？');
    if (!ok) return;
    assignAutoDraft();
    save();
    renderStep4();
    toast('已重新生成自动内容', 'success');
  }

  /* ======================================================================
   * 11. 事件绑定
   * ==================================================================== */

  const ACTIONS = {
    go: (el) => goStep(Number(el.dataset.step)),
    sample: (el) => loadSample(el.dataset.sample),
    'open-file': () => fileInput.click(),
    'open-paste': () => openPasteModal(),
    'copy-caption': (el) => actionCopyCaption(el, el.dataset.fig),
    'download-png': (el) => actionDownloadPng(el, el.dataset.fig),
    'regen-draft': () => actionRegenDraft(),
    'copy-md': (el) => actionCopyMd(el),
    'download-md': (el) => actionDownloadMd(el),
    'print-report': () => window.print(),
    'download-docx': (el) => actionDownloadDocx(el),
    'download-checklist': (el) => actionDownloadChecklist(el),
    'download-zip': (el) => actionDownloadZip(el),
    'set-check': (el) => {
      const id = el.dataset.check;
      const status = el.dataset.status;
      state.checklist[id] = status;
      save();
      renderStep5();
    },
    reset: () => {
      const ok = window.confirm('确定清空当前数据、报告草稿与检查清单，重新开始吗？此操作不可撤销。');
      if (!ok) return;
      state.dataset = null;
      state.roles = null;
      state.analysis = null;
      state.figures = [];
      state.draft = null;
      state.draftSig = '';
      state.checklist = {};
      state.datasetTitle = '';
      state.step = 1;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (err) {
        /* ignore */
      }
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;

      if (t.closest('[data-close-modal]')) {
        closeModals();
        return;
      }

      const actionEl = t.closest('[data-action]');
      if (actionEl) {
        const fn = ACTIONS[actionEl.dataset.action];
        if (fn) {
          if (actionEl.dataset.action === 'go' && actionEl.disabled) return;
          fn(actionEl, e);
        }
        return;
      }

      const stepBtn = t.closest('#stepper .step-btn');
      if (stepBtn) {
        goStep(Number(stepBtn.dataset.step));
        return;
      }

      if (t.closest('#brand-home')) {
        e.preventDefault();
        goStep(1);
        return;
      }
      if (t.closest('#btn-guide')) {
        const modal = $('#modal-guide');
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        return;
      }
      if (t.closest('#btn-paste-confirm')) {
        confirmPaste();
        return;
      }
      const dz = t.closest('#dropzone');
      if (dz && !t.closest('button')) {
        fileInput.click();
      }
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (!(t instanceof Element) || !state.dataset) return;

      if (t.id === 'role-group') {
        state.roles.groupCol = t.value || null;
        afterRoleChange();
        return;
      }
      if (t.id === 'role-paired') {
        state.roles.paired = t.checked;
        const wrap = $('#pair-select-wrap');
        const sel = $('#role-paircol');
        if (wrap) wrap.classList.toggle('is-disabled', !t.checked);
        if (sel) sel.disabled = !t.checked;
        afterRoleChange();
        return;
      }
      if (t.id === 'role-paircol') {
        state.roles.pairCol = t.value || null;
        afterRoleChange();
        return;
      }
      if (t.matches('input[data-role="value"]')) {
        const name = t.value;
        if (t.checked) {
          if (!state.roles.valueCols.some((v) => v.name === name)) state.roles.valueCols.push({ name, unit: D.parseColLabel(name).unit });
          const order = state.dataset.columns.map((c) => c.name);
          state.roles.valueCols.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
        } else {
          state.roles.valueCols = state.roles.valueCols.filter((v) => v.name !== name);
        }
        const row = t.closest('.col-check');
        if (row) {
          row.classList.toggle('is-checked', t.checked);
          const ui = row.querySelector('.unit-input');
          if (ui) ui.disabled = !t.checked;
        }
        afterRoleChange();
        return;
      }
      if (t.matches('#role-form .unit-input')) {
        const vc = state.roles.valueCols.find((v) => v.name === t.dataset.col);
        if (vc) {
          vc.unit = t.value.trim();
          recompute();
          updateRoleValidation();
          scheduleSave();
        }
      }
    });

    document.addEventListener('input', (e) => {
      const t = e.target;
      if (!(t instanceof Element) || !state.dataset) return;

      if (t.matches('#role-form .unit-input')) {
        const vc = state.roles.valueCols.find((v) => v.name === t.dataset.col);
        if (vc) {
          vc.unit = t.value.trim();
          recompute();
          updateRoleValidation();
          scheduleSave();
        }
        return;
      }
      if (!state.draft) return;
      if (t.matches('.meta-field .input')) {
        state.draft.meta[t.dataset.meta] = t.value;
        schedulePreview();
        scheduleSave();
        return;
      }
      if (t.matches('#editor-pane .edit-textarea')) {
        if (t.dataset.field === 'resultItems') {
          const item = state.draft.resultItems[Number(t.dataset.index)];
          if (item) item[t.dataset.key] = t.value;
        } else {
          state.draft[t.dataset.field] = t.value;
        }
        autosize(t);
        updateEditorBadges(t);
        schedulePreview();
        scheduleSave();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if ($$('.modal').some((m) => !m.hidden)) closeModals();
      }
    });

    window.addEventListener('beforeprint', () => {
      if (state.step !== 4) {
        /* 打印仅对报告草稿步骤提供；其他步骤由 CSS 隐藏，不做额外处理 */
      }
    });
  }

  /* ======================================================================
   * 12. 启动
   * ==================================================================== */

  function init() {
    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.csv,.tsv,.txt,.xlsx,.xls';
    fileInput.hidden = true;
    document.body.appendChild(fileInput);
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (f) handleFile(f);
    });

    bindEvents();
    const restored = loadSaved();
    if (restored) {
      renderAll();
      if (state.draftNotice) {
        toast('已恢复上次的工作进度');
        state.draftNotice = false;
      }
    } else {
      state.step = 1;
      renderAll();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
