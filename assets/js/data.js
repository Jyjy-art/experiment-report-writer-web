/*!
 * 实验报告助手 · data.js
 * 数据读取（CSV / TSV / 粘贴表格 / XLSX）、列类型推断、示例数据。
 * 纯前端、零依赖，所有解析在浏览器本地完成。
 */
(function (root) {
  'use strict';
  const ERW = (root.ERW = root.ERW || {});

  /* ---------------- 基础工具 ---------------- */

  function isBlank(raw) {
    return raw === null || raw === undefined || String(raw).trim() === '';
  }

  /** 把单元格解析为数值；空白、非数字、Infinity 一律返回 NaN */
  function parseNumber(raw) {
    if (raw === null || raw === undefined) return NaN;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    const s = String(raw).trim();
    if (s === '') return NaN;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  /** 若列名形如“净光合速率(mg·L⁻¹·h⁻¹)”，拆出名称与单位提示 */
  function parseColLabel(name) {
    const m = /^(.+?)\s*[（(]([^()（）]{1,24})[）)]\s*$/.exec(String(name || ''));
    if (m) return { base: m[1].trim(), unit: m[2].trim() };
    return { base: String(name || '').trim(), unit: '' };
  }

  function dedupeHeader(header) {
    const seen = new Map();
    return header.map((raw, i) => {
      let name = String(raw === null || raw === undefined ? '' : raw).trim();
      if (!name) name = '列' + (i + 1);
      const count = seen.get(name) || 0;
      seen.set(name, count + 1);
      return count === 0 ? name : name + '_' + (count + 1);
    });
  }

  /* ---------------- 分隔符文本解析 ---------------- */

  function detectDelimiter(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '').slice(0, 8);
    const candidates = ['\t', ',', ';', '|'];
    let best = ',';
    let bestScore = -1;
    for (const delim of candidates) {
      let score = 0;
      for (const line of lines) {
        let count = 0;
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') inQuotes = !inQuotes;
          else if (ch === delim && !inQuotes) count++;
        }
        if (count > 0) score++;
      }
      // 制表符优先（从 Excel 直接粘贴的表格）
      if (score > bestScore || (score === bestScore && delim === '\t' && score > 0)) {
        best = delim;
        bestScore = score;
      }
    }
    return best;
  }

  function parseDelimited(text, delimiter) {
    let src = String(text || '').replace(/^\uFEFF/, '');
    const delim = delimiter || detectDelimiter(src);
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    let i = 0;
    const pushRow = () => {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    };
    while (i < src.length) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += ch;
        i++;
        continue;
      }
      if (ch === '"' && field === '') {
        inQuotes = true;
        i++;
        continue;
      }
      if (ch === delim) {
        row.push(field);
        field = '';
        i++;
        continue;
      }
      if (ch === '\r') {
        if (src[i + 1] === '\n') i++;
        pushRow();
        i++;
        continue;
      }
      if (ch === '\n') {
        pushRow();
        i++;
        continue;
      }
      field += ch;
      i++;
    }
    if (field !== '' || row.length > 0) pushRow();

    // 去掉尾部全空行
    while (rows.length && rows[rows.length - 1].every((cell) => String(cell).trim() === '')) rows.pop();
    if (!rows.length) throw new Error('没有读取到任何数据，请检查文件内容是否为空。');

    const header = dedupeHeader(rows[0]);
    const body = rows
      .slice(1)
      .filter((r) => r.some((cell) => String(cell).trim() !== ''))
      .map((r) => {
        const out = new Array(header.length);
        for (let c = 0; c < header.length; c++) out[c] = c < r.length ? String(r[c]).trim() : '';
        return out;
      });
    if (!body.length) throw new Error('只找到了表头，没有数据行。');
    return { header, rows: body, delimiter: delim };
  }

  /* ---------------- XLSX 读取（内置极简解析器） ---------------- */

  function xmlUnescape(s) {
    return String(s)
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  async function unzipEntries(buffer) {
    const u8 = new Uint8Array(buffer);
    const dv = new DataView(buffer);
    let eocd = -1;
    const min = Math.max(0, u8.length - 65557);
    for (let i = u8.length - 22; i >= min; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error('不是有效的 .xlsx 文件（未找到 ZIP 结构）。');
    const total = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = {};
    const utf8 = new TextDecoder('utf-8');
    for (let e = 0; e < total; e++) {
      if (off + 46 > u8.length || dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const csize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const localOff = dv.getUint32(off + 42, true);
      const name = utf8.decode(u8.subarray(off + 46, off + 46 + nameLen));
      if (localOff + 30 <= u8.length && dv.getUint32(localOff, true) === 0x04034b50) {
        const lNameLen = dv.getUint16(localOff + 26, true);
        const lExtraLen = dv.getUint16(localOff + 28, true);
        const dataStart = localOff + 30 + lNameLen + lExtraLen;
        entries[name] = { method, data: u8.subarray(dataStart, dataStart + csize) };
      }
      off += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  async function entryBytes(entry) {
    if (!entry) throw new Error('xlsx 内部文件缺失');
    if (entry.method === 0) return entry.data;
    if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('当前浏览器不支持解压 xlsx，请把表格另存为 CSV 后再上传。');
      }
      try {
        const stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      } catch (err) {
        throw new Error('xlsx 解压失败，请把表格另存为 CSV 后再上传。');
      }
    }
    throw new Error('xlsx 使用了不支持的压缩方式，请另存为 CSV 后再上传。');
  }

  async function entryText(entries, name) {
    if (!entries[name]) return null;
    const bytes = await entryBytes(entries[name]);
    return new TextDecoder('utf-8').decode(bytes);
  }

  function colRefToIndex(ref) {
    const m = /^([A-Z]+)/i.exec(ref || '');
    if (!m) return -1;
    let n = 0;
    const letters = m[1].toUpperCase();
    for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }

  async function readXlsx(buffer) {
    const entries = await unzipEntries(buffer);
    const workbook = await entryText(entries, 'xl/workbook.xml');
    if (!workbook) throw new Error('xlsx 文件缺少 workbook.xml，无法读取。');

    // 找到第一个工作表对应的文件
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const sheetMatch = /<(?:[\w-]+:)?sheet\b([^>]*?)\/?>/.exec(workbook);
    const relsXml = await entryText(entries, 'xl/_rels/workbook.xml.rels');
    if (sheetMatch && relsXml) {
      const rid = /r:id="([^"]+)"/.exec(sheetMatch[1]);
      if (rid) {
        const relRe = new RegExp('<Relationship\\b[^>]*Id="' + rid[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>');
        const rel = relRe.exec(relsXml);
        if (rel) {
          const target = /Target="([^"]+)"/.exec(rel[0]);
          const mode = /TargetMode="External"/.test(rel[0]);
          if (target && !mode) {
            let t = target[1];
            if (t.startsWith('/')) t = t.slice(1);
            else t = 'xl/' + t.replace(/^\.\//, '');
            t = t.replace(/\/\.\//g, '/');
            if (entries[t]) sheetPath = t;
          }
        }
      }
    }
    if (!entries[sheetPath]) {
      const alt = Object.keys(entries).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
      if (alt) sheetPath = alt;
    }
    const sheetXml = await entryText(entries, sheetPath);
    if (!sheetXml) throw new Error('xlsx 中未找到工作表数据。');

    // 共享字符串
    const shared = [];
    const sst = await entryText(entries, 'xl/sharedStrings.xml');
    if (sst) {
      const siRe = /<(?:[\w-]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?si>/g;
      let m;
      while ((m = siRe.exec(sst))) {
        const inner = m[1].replace(/<(?:[\w-]+:)?rPh\b[\s\S]*?<\/(?:[\w-]+:)?rPh>/g, '');
        let text = '';
        const tRe = /<(?:[\w-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?t>/g;
        let tm;
        while ((tm = tRe.exec(inner))) text += xmlUnescape(tm[1]);
        shared.push(text);
      }
    }

    // 解析单元格
    const parsedRows = [];
    let maxCol = 0;
    const rowRe = /<(?:[\w-]+:)?row\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?row>/g;
    let rm;
    while ((rm = rowRe.exec(sheetXml))) {
      const cells = [];
      const cellRe = /<(?:[\w-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w-]+:)?c>)/g;
      let cm;
      while ((cm = cellRe.exec(rm[1]))) {
        const attrs = cm[1] || '';
        const body = cm[2] || '';
        const refM = /r="([A-Za-z]+\d+)"/.exec(attrs);
        const typeM = /\bt="([^"]+)"/.exec(attrs);
        const colIdx = refM ? colRefToIndex(refM[1]) : cells.length;
        const type = typeM ? typeM[1] : 'n';
        let value = '';
        if (type === 's') {
          const v = /<(?:[\w-]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?v>/.exec(body);
          value = v ? shared[parseInt(v[1], 10)] || '' : '';
        } else if (type === 'inlineStr') {
          let text = '';
          const tRe = /<(?:[\w-]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?t>/g;
          let tm;
          while ((tm = tRe.exec(body))) text += xmlUnescape(tm[1]);
          value = text;
        } else if (type === 'b') {
          const v = /<(?:[\w-]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?v>/.exec(body);
          value = v && String(v[1]).trim() === '1' ? 'TRUE' : 'FALSE';
        } else if (type === 'str' || type === 'e') {
          const v = /<(?:[\w-]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?v>/.exec(body);
          value = v ? xmlUnescape(v[1]) : '';
        } else {
          const v = /<(?:[\w-]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?v>/.exec(body);
          if (v) {
            const raw = String(v[1]).trim();
            const num = Number(raw);
            // 消除浮点存储噪声（如 8.199999999999999 → 8.2）
            value = Number.isFinite(num) ? String(Number(num.toPrecision(12))) : raw;
          } else {
            value = '';
          }
        }
        if (colIdx >= 0) {
          cells[colIdx] = value;
          if (colIdx + 1 > maxCol) maxCol = colIdx + 1;
        }
      }
      if (cells.length) parsedRows.push(cells);
    }

    const matrix = parsedRows
      .map((cells) => {
        const out = new Array(maxCol);
        for (let c = 0; c < maxCol; c++) out[c] = cells[c] === undefined ? '' : String(cells[c]).trim();
        return out;
      })
      .filter((r) => r.some((cell) => cell !== ''));
    if (matrix.length < 2) throw new Error('xlsx 第一个工作表中没有足够的数据行。');

    // 去掉右侧全空列
    let lastCol = -1;
    for (let c = 0; c < maxCol; c++) {
      if (matrix.some((r) => r[c] !== '')) lastCol = c;
    }
    const trimmed = matrix.map((r) => r.slice(0, lastCol + 1));
    const header = dedupeHeader(trimmed[0]);
    return { header, rows: trimmed.slice(1) };
  }

  /* ---------------- 数据集构建 ---------------- */

  function inferType(values) {
    let nonBlank = 0;
    let numeric = 0;
    const uniq = new Set();
    for (const v of values) {
      if (isBlank(v)) continue;
      nonBlank++;
      const s = String(v).trim();
      uniq.add(s);
      if (!Number.isNaN(parseNumber(s))) numeric++;
    }
    if (nonBlank === 0) return 'text';
    if (numeric / nonBlank >= 0.6) return 'numeric';
    if (uniq.size <= 12 || uniq.size <= nonBlank * 0.5) return 'category';
    return 'text';
  }

  function buildDataset(fileName, header, rows) {
    const columns = header.map((name, c) => {
      const values = rows.map((r) => (r[c] === undefined || r[c] === null ? '' : String(r[c]).trim()));
      return { name, values, type: inferType(values) };
    });
    return {
      name: fileName || '未命名数据',
      rowCount: rows.length,
      columns,
    };
  }

  /* ---------------- 内置示例数据 ---------------- */

  const SAMPLES = {
    twoGroup: {
      id: 'twoGroup',
      tag: '两组独立样本',
      title: '光照强度对小球藻净光合速率的影响',
      desc: '对照 / 强光两组，各 10 次重复；适合演示 Welch t 检验。',
      fileName: '光照强度_小球藻净光合速率.csv',
      csv: [
        '组别,净光合速率(μmol·m⁻²·s⁻¹)',
        '对照,8.2',
        '对照,7.9',
        '对照,8.6',
        '对照,8.1',
        '对照,8.4',
        '对照,7.7',
        '对照,8.3',
        '对照,8.0',
        '对照,8.5',
        '对照,8.9',
        '强光,11.4',
        '强光,12.1',
        '强光,11.8',
        '强光,12.6',
        '强光,11.2',
        '强光,12.9',
        '强光,11.5',
        '强光,12.3',
        '强光,11.9',
        '强光,12.4',
      ].join('\n'),
    },
    paired: {
      id: 'paired',
      tag: '配对设计',
      title: '4 周有氧训练前后静息心率变化',
      desc: '8 名受试者训练前后配对测量；适合演示配对 t 检验。',
      fileName: '有氧训练_静息心率.csv',
      csv: [
        '受试者编号,阶段,静息心率(次/min)',
        'P01,训练前,72',
        'P01,训练后,68',
        'P02,训练前,75',
        'P02,训练后,70',
        'P03,训练前,68',
        'P03,训练后,67',
        'P04,训练前,80',
        'P04,训练后,74',
        'P05,训练前,74',
        'P05,训练后,70',
        'P06,训练前,71',
        'P06,训练后,69',
        'P07,训练前,77',
        'P07,训练后,72',
        'P08,训练前,69',
        'P08,训练后,66',
      ].join('\n'),
    },
    anova: {
      id: 'anova',
      tag: '三组方差分析',
      title: '氮浓度对幼苗株高的影响',
      desc: '低氮 / 中氮 / 高氮三组；数据中含 1 个缺失值与 1 个疑似录入异常的高值，适合演示审计。',
      fileName: '氮浓度_幼苗株高.csv',
      csv: [
        '氮浓度,株高(cm)',
        '低氮,12.1',
        '低氮,11.8',
        '低氮,12.5',
        '低氮,11.9',
        '低氮,12.3',
        '低氮,12.0',
        '低氮,12.4',
        '低氮,11.7',
        '中氮,15.2',
        '中氮,14.8',
        '中氮,15.6',
        '中氮,15.1',
        '中氮,14.9',
        '中氮,15.4',
        '中氮,15.0',
        '中氮,15.3',
        '高氮,17.1',
        '高氮,16.8',
        '高氮,17.5',
        '高氮,17.0',
        '高氮,16.6',
        '高氮,28.6',
        '高氮,17.2',
        '高氮,',
      ].join('\n'),
    },
  };

  /** 把示例数据转成 dataset，并给出推荐的变量角色 */
  function samplePayload(id) {
    const sample = SAMPLES[id];
    const parsed = parseDelimited(sample.csv);
    const dataset = buildDataset(sample.fileName, parsed.header, parsed.rows);
    const roles = { groupCol: null, pairCol: null, paired: false, valueCols: [] };
    if (id === 'twoGroup') {
      roles.groupCol = '组别';
      roles.valueCols = [{ name: '净光合速率(μmol·m⁻²·s⁻¹)', unit: 'μmol·m⁻²·s⁻¹' }];
    } else if (id === 'paired') {
      roles.groupCol = '阶段';
      roles.pairCol = '受试者编号';
      roles.paired = true;
      roles.valueCols = [{ name: '静息心率(次/min)', unit: '次/min' }];
    } else if (id === 'anova') {
      roles.groupCol = '氮浓度';
      roles.valueCols = [{ name: '株高(cm)', unit: 'cm' }];
    }
    return { dataset, roles, title: sample.title };
  }

  /** 根据数据集推测一版默认角色（用户可在第 2 步调整） */
  function suggestRoles(dataset) {
    const cols = dataset.columns;
    const numeric = cols.filter((c) => c.type === 'numeric');
    const categorical = cols.filter((c) => c.type !== 'numeric');
    let groupCol = null;
    // 优先选择基数在 2–6 之间的分类列作为分组变量
    let bestScore = -1;
    for (const c of categorical) {
      const uniq = new Set(c.values.filter((v) => !isBlank(v)).map((v) => String(v).trim()));
      let score = 0;
      if (uniq.size >= 2 && uniq.size <= 6) score = 10 - Math.abs(uniq.size - 3);
      if (score > bestScore) {
        bestScore = score;
        groupCol = c.name;
      }
    }
    // 像“编号 / id / 序号”的数值列更像标识，不作为指标
    const isIdLike = (name) => /(^|[_\s-])(id|编号|序号|no\.?|学号)$/i.test(name);
    const valueCols = numeric
      .filter((c) => c.name !== groupCol && !(isIdLike(c.name) && numeric.length > 1))
      .map((c) => ({ name: c.name, unit: parseColLabel(c.name).unit }));
    return { groupCol, pairCol: null, paired: false, valueCols };
  }

  ERW.data = {
    isBlank,
    parseNumber,
    parseColLabel,
    detectDelimiter,
    parseDelimited,
    readXlsx,
    buildDataset,
    inferType,
    SAMPLES,
    samplePayload,
    suggestRoles,
  };
})(typeof window !== 'undefined' ? window : globalThis);
