/*!
 * 实验报告助手 · stats.js
 * 数据审计、描述统计、Welch t 检验、配对 t 检验、单因素方差分析。
 * 算法与仓库 scripts/analyze_experiment.py 保持一致（pandas / SciPy 口径）。
 */
(function (root) {
  'use strict';
  const ERW = (root.ERW = root.ERW || {});
  const D = ERW.data;
  const ALPHA = 0.05;

  /* ---------------- 特殊函数 ---------------- */

  const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];

  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1;
    let a = LANCZOS[0];
    const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }

  function betacf(a, b, x) {
    const MAXIT = 400;
    const EPS = 3e-14;
    const FPMIN = 1e-300;
    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;
    let c = 1;
    let d = 1 - (qab * x) / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      h *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }

  /** 正则化不完全 Beta 函数 I_x(a, b) */
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
    return 1 - (bt * betacf(b, a, 1 - x)) / b;
  }

  /** 双侧 t 检验 p 值 */
  function tTwoSidedP(t, df) {
    if (!Number.isFinite(t) || !Number.isFinite(df) || df <= 0) return NaN;
    if (t === 0) return 1;
    return betai(df / 2, 0.5, df / (df + t * t));
  }

  /** F 检验上尾 p 值 P(F >= f) */
  function fUpperP(f, df1, df2) {
    if (!Number.isFinite(f) || f <= 0) return Number.isFinite(f) ? 1 : NaN;
    return betai(df2 / 2, df1 / 2, df2 / (df2 + df1 * f));
  }

  /* ---------------- 描述统计 ---------------- */

  function r6(v) {
    if (v === null || v === undefined) return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 1e6) / 1e6;
  }

  function quantileSorted(sorted, p) {
    const n = sorted.length;
    if (!n) return NaN;
    if (n === 1) return sorted[0];
    const pos = (n - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  function sum(arr) {
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s;
  }

  function describeValues(values) {
    const n = values.length;
    if (!n) return { n: 0, mean: null, sd: null, se: null, median: null, min: null, max: null, q1: null, q3: null };
    const sorted = values.slice().sort((a, b) => a - b);
    const mean = sum(values) / n;
    let ss = 0;
    for (let i = 0; i < n; i++) ss += (values[i] - mean) * (values[i] - mean);
    const sd = n > 1 ? Math.sqrt(ss / (n - 1)) : null;
    return {
      n,
      mean,
      sd,
      se: n > 1 ? sd / Math.sqrt(n) : null,
      median: quantileSorted(sorted, 0.5),
      q1: quantileSorted(sorted, 0.25),
      q3: quantileSorted(sorted, 0.75),
      min: sorted[0],
      max: sorted[n - 1],
    };
  }

  /** 取某列指定行集合中的有效数值 */
  function numericValues(col, rowIdx) {
    const out = [];
    for (const i of rowIdx) {
      const v = D.parseNumber(col.values[i]);
      if (!Number.isNaN(v)) out.push(v);
    }
    return out;
  }

  /* ---------------- 数据审计 ---------------- */

  function auditColumn(col) {
    const values = col.values;
    let missing = 0;
    let invalid = 0;
    const uniq = new Set();
    const numeric = [];
    for (let i = 0; i < values.length; i++) {
      const raw = values[i];
      if (D.isBlank(raw)) {
        missing++;
        continue;
      }
      const s = String(raw).trim();
      uniq.add(s);
      const num = D.parseNumber(s);
      if (Number.isNaN(num)) invalid++;
      else numeric.push({ value: num, row: i + 1 });
    }
    let q1 = null;
    let q3 = null;
    let iqr = null;
    let lower = null;
    let upper = null;
    let outliers = [];
    if (col.type === 'numeric' && numeric.length) {
      const sorted = numeric.map((x) => x.value).sort((a, b) => a - b);
      q1 = quantileSorted(sorted, 0.25);
      q3 = quantileSorted(sorted, 0.75);
      iqr = q3 - q1;
      lower = q1 - 1.5 * iqr;
      upper = q3 + 1.5 * iqr;
      if (iqr > 0) outliers = numeric.filter((x) => x.value < lower || x.value > upper);
    }
    return {
      column: col.name,
      type: col.type,
      nonBlank: values.length - missing,
      missing,
      invalidNumeric: col.type === 'numeric' ? invalid : 0,
      invalidAny: invalid,
      unique: uniq.size,
      q1: r6(q1),
      q3: r6(q3),
      iqr: r6(iqr),
      lower: r6(lower),
      upper: r6(upper),
      outlierRows: outliers.map((o) => o.row),
      outlierValues: outliers.map((o) => o.value),
    };
  }

  function auditDataset(dataset) {
    const columns = dataset.columns.map(auditColumn);
    let missingCells = 0;
    for (const c of dataset.columns) for (const v of c.values) if (D.isBlank(v)) missingCells++;
    const seen = new Set();
    let duplicateRows = 0;
    for (let i = 0; i < dataset.rowCount; i++) {
      const key = dataset.columns.map((c) => String(c.values[i] === null || c.values[i] === undefined ? '' : c.values[i]).trim()).join('\u0001');
      if (seen.has(key)) duplicateRows++;
      else seen.add(key);
    }
    return {
      columns,
      missingCells,
      duplicateRows,
      outlierTotal: columns.reduce((acc, c) => acc + c.outlierRows.length, 0),
    };
  }

  /* ---------------- 检验 ---------------- */

  function groupLabels(dataset, groupCol) {
    const gcol = dataset.columns.find((c) => c.name === groupCol);
    const labels = [];
    const map = new Map();
    for (let i = 0; i < dataset.rowCount; i++) {
      const raw = gcol.values[i];
      const label = D.isBlank(raw) ? '（缺失）' : String(raw).trim();
      if (!map.has(label)) {
        map.set(label, []);
        labels.push(label);
      }
      map.get(label).push(i);
    }
    return { labels, map };
  }

  function compareIndependent(dataset, variable, groupCol) {
    const col = dataset.columns.find((c) => c.name === variable);
    const { labels, map } = groupLabels(dataset, groupCol);
    const result = {
      variable,
      design: 'independent',
      test: null,
      statistic: null,
      df: null,
      p: null,
      effectSize: null,
      effectSizeName: null,
      meanDifference: null,
      groups: labels.slice(0, 2),
      note: null,
    };
    if (labels.length !== 2) {
      result.note = '组数不是 2，未执行两组比较。';
      return result;
    }
    const a = numericValues(col, map.get(labels[0]));
    const b = numericValues(col, map.get(labels[1]));
    if (a.length < 2 || b.length < 2) {
      result.note = '每组有效观测少于 2，未执行 Welch t 检验。';
      return result;
    }
    const da = describeValues(a);
    const db = describeValues(b);
    const se2 = (da.sd * da.sd) / da.n + (db.sd * db.sd) / db.n;
    if (!(se2 > 0)) {
      result.note = '两组方差均为 0，无法计算 Welch t 统计量。';
      return result;
    }
    const t = (db.mean - da.mean) / Math.sqrt(se2);
    const denom = (da.sd * da.sd / da.n) ** 2 / (da.n - 1) + (db.sd * db.sd / db.n) ** 2 / (db.n - 1);
    const df = denom > 0 ? (se2 * se2) / denom : NaN;
    const pooled = Math.sqrt(((da.n - 1) * da.sd * da.sd + (db.n - 1) * db.sd * db.sd) / (da.n + db.n - 2));
    result.test = '独立样本 Welch t 检验';
    result.statistic = r6(t);
    result.df = r6(df);
    result.p = r6(tTwoSidedP(t, df));
    result.effectSize = pooled > 0 ? r6((db.mean - da.mean) / pooled) : null;
    result.effectSizeName = "Cohen's d";
    result.meanDifference = r6(db.mean - da.mean);
    return result;
  }

  function comparePaired(dataset, variable, groupCol, pairCol) {
    const col = dataset.columns.find((c) => c.name === variable);
    const pcol = dataset.columns.find((c) => c.name === pairCol);
    const gcol = dataset.columns.find((c) => c.name === groupCol);
    const { labels } = groupLabels(dataset, groupCol);
    const result = {
      variable,
      design: 'paired',
      test: null,
      statistic: null,
      df: null,
      p: null,
      effectSize: null,
      effectSizeName: null,
      meanDifference: null,
      nPairs: null,
      groups: labels.slice(0, 2),
      note: null,
    };
    if (!pairCol || !pcol) {
      result.note = '配对分析需要指定配对列（如受试者编号）。';
      return result;
    }
    if (labels.length !== 2) {
      result.note = '组数不是 2，未执行配对 t 检验。';
      return result;
    }
    // 类似 pandas pivot_table(index=pair, columns=group, values=col, aggfunc="first").dropna()
    const pairOrder = [];
    const table = new Map(); // pair -> Map(group -> first numeric value)
    for (let i = 0; i < dataset.rowCount; i++) {
      const key = pcol.values[i];
      if (D.isBlank(key)) continue;
      const k = String(key).trim();
      const g = D.isBlank(gcol.values[i]) ? '（缺失）' : String(gcol.values[i]).trim();
      if (g !== labels[0] && g !== labels[1]) continue;
      const num = D.parseNumber(col.values[i]);
      if (Number.isNaN(num)) continue;
      if (!table.has(k)) {
        table.set(k, new Map());
        pairOrder.push(k);
      }
      const cell = table.get(k);
      if (!cell.has(g)) cell.set(g, num); // first 有效值
    }
    const a = [];
    const b = [];
    for (const k of pairOrder) {
      const cell = table.get(k);
      if (cell.has(labels[0]) && cell.has(labels[1])) {
        a.push(cell.get(labels[0]));
        b.push(cell.get(labels[1]));
      }
    }
    if (a.length < 2) {
      result.note = '有效配对数少于 2，未执行配对 t 检验。';
      result.nPairs = a.length;
      return result;
    }
    const diffs = b.map((v, i) => v - a[i]);
    const dd = describeValues(diffs);
    if (!(dd.sd > 0)) {
      result.note = '配对差值标准差为 0，无法计算配对 t 统计量。';
      result.nPairs = a.length;
      return result;
    }
    const t = dd.mean / (dd.sd / Math.sqrt(a.length));
    result.test = '配对样本 t 检验';
    result.statistic = r6(t);
    result.df = a.length - 1;
    result.p = r6(tTwoSidedP(t, a.length - 1));
    result.effectSize = r6(dd.mean / dd.sd);
    result.effectSizeName = "Cohen's d_z";
    result.meanDifference = r6(dd.mean);
    result.nPairs = a.length;
    return result;
  }

  function compareMany(dataset, variable, groupCol) {
    const col = dataset.columns.find((c) => c.name === variable);
    const { labels, map } = groupLabels(dataset, groupCol);
    const result = {
      variable,
      design: 'anova',
      test: null,
      statistic: null,
      df: null,
      p: null,
      effectSize: null,
      effectSizeName: 'η²',
      groups: labels,
      note: null,
    };
    const groups = [];
    const usedLabels = [];
    labels.forEach((label) => {
      const vals = numericValues(col, map.get(label));
      if (vals.length) {
        groups.push(vals);
        usedLabels.push(label);
      }
    });
    if (groups.length < 2 || groups.some((g) => g.length < 2)) {
      result.note = '存在有效观测不足 2 的组，未执行方差分析。';
      return result;
    }
    const all = [].concat(...groups);
    const grand = sum(all) / all.length;
    let ssBetween = 0;
    let ssTotal = 0;
    let ssWithin = 0;
    for (const g of groups) {
      const m = sum(g) / g.length;
      ssBetween += g.length * (m - grand) * (m - grand);
      for (const v of g) {
        ssTotal += (v - grand) * (v - grand);
        ssWithin += (v - m) * (v - m);
      }
    }
    const df1 = groups.length - 1;
    const df2 = all.length - groups.length;
    const msBetween = ssBetween / df1;
    const msWithin = ssWithin / df2;
    result.groups = usedLabels;
    if (!(msWithin > 0)) {
      result.note = '组内均方为 0，无法计算 F 统计量。';
      return result;
    }
    const f = msBetween / msWithin;
    result.test = '单因素方差分析';
    result.statistic = r6(f);
    result.df = [df1, df2];
    result.p = r6(fUpperP(f, df1, df2));
    result.effectSize = ssTotal > 0 ? r6(ssBetween / ssTotal) : null;
    return result;
  }

  /* ---------------- 主分析入口 ---------------- */

  function runAnalysis(dataset, roles) {
    const groupCol = roles.groupCol || null;
    const pairCol = roles.pairCol || null;
    const pairedRequested = !!roles.paired;
    const paired = !!(pairedRequested && pairCol && groupCol);
    const groupInfo = groupCol ? groupLabels(dataset, groupCol) : null;
    const groups = groupInfo ? groupInfo.labels : [];

    const valueCols = (roles.valueCols || []).map((v) => {
      const label = D.parseColLabel(v.name);
      return { name: v.name, base: label.base, unit: (v.unit || '').trim() };
    });

    // 审计
    const audit = auditDataset(dataset);
    const valueNames = valueCols.map((v) => v.name);
    const auditCols = audit.columns.map((c) => {
      const meta = {
        ...c,
        role: c.column === groupCol ? '分组变量' : c.column === pairCol ? '配对键' : valueNames.includes(c.column) ? '观测指标' : '未使用',
        unit: '',
        base: c.column,
      };
      const vc = valueCols.find((v) => v.name === c.column);
      if (vc) {
        meta.unit = vc.unit;
        meta.base = vc.base;
      }
      return meta;
    });
    const roleByCol = new Map(auditCols.map((c) => [c.column, c]));

    // 描述统计
    const descriptives = [];
    for (const vc of valueCols) {
      const col = dataset.columns.find((c) => c.name === vc.name);
      if (!col) continue;
      if (groupCol && groupInfo) {
        for (const label of groupInfo.labels) {
          const vals = numericValues(col, groupInfo.map.get(label));
          const d = describeValues(vals);
          if (d.n === 0) continue;
          descriptives.push({
            variable: vc.name,
            base: vc.base,
            unit: vc.unit,
            group: label,
            n: r6(d.n),
            mean: r6(d.mean),
            sd: r6(d.sd),
            se: r6(d.se),
            median: r6(d.median),
            min: r6(d.min),
            max: r6(d.max),
            q1: r6(d.q1),
            q3: r6(d.q3),
          });
        }
      } else {
        const vals = numericValues(col, dataset.columns[0].values.map((_, i) => i));
        const d = describeValues(vals);
        descriptives.push({
          variable: vc.name,
          base: vc.base,
          unit: vc.unit,
          group: '总体',
          n: r6(d.n),
          mean: r6(d.mean),
          sd: r6(d.sd),
          se: r6(d.se),
          median: r6(d.median),
          min: r6(d.min),
          max: r6(d.max),
          q1: r6(d.q1),
          q3: r6(d.q3),
        });
      }
    }

    // 检验
    const comparisons = [];
    if (groupCol) {
      for (const vc of valueCols) {
        if (!dataset.columns.find((c) => c.name === vc.name)) continue;
        let cmp;
        if (groups.length === 2) {
          cmp = paired
            ? comparePaired(dataset, vc.name, groupCol, pairCol)
            : compareIndependent(dataset, vc.name, groupCol);
        } else if (groups.length > 2) {
          cmp = pairedRequested
            ? {
                variable: vc.name,
                design: 'anova',
                test: null,
                statistic: null,
                df: null,
                p: null,
                effectSize: null,
                effectSizeName: null,
                groups: groups.slice(),
                note: '配对设计仅支持两组比较；当前分组多于 2 组，未自动执行检验。',
              }
            : compareMany(dataset, vc.name, groupCol);
        } else {
          cmp = {
            variable: vc.name,
            design: 'none',
            test: null,
            statistic: null,
            df: null,
            p: null,
            effectSize: null,
            effectSizeName: null,
            groups: groups.slice(),
            note: '分组变量少于 2 个有效水平，未执行组间比较。',
          };
        }
        cmp.base = vc.base;
        cmp.unit = vc.unit;
        if (cmp.p !== null && cmp.p !== undefined && cmp.test) {
          cmp.significant = cmp.p < ALPHA;
        }
        comparisons.push(cmp);
      }
    }

    // 分组统计（便于撰写结果段）
    const groupSummaries = [];
    if (groupCol) {
      for (const label of groups) {
        const ids = groupInfo.map.get(label);
        const nByVar = {};
        for (const vc of valueCols) {
          const col = dataset.columns.find((c) => c.name === vc.name);
          if (col) nByVar[vc.name] = numericValues(col, ids).length;
        }
        groupSummaries.push({ group: label, rows: ids.length, nByVar });
      }
    }

    const limitations = [
      '离群值仅按 IQR 规则（低于 Q1 − 1.5×IQR 或高于 Q3 + 1.5×IQR）标记，未自动删除；需结合原始记录确认。',
      '工具不会自动判断测量独立性、正态性和方差齐性是否满足；显著性与检验选择需结合实验设计人工确认。',
      'p ≥ α 仅表示当前数据未提供足够证据拒绝原假设，不表示效应为零；显著性与效应量、置信区间和实际意义需一起解释。',
      '组间差异与相关关系不能单独支持因果结论，除非实验设计支持因果识别。',
    ];
    const datasetWarnings = [];
    if (!groupCol) datasetWarnings.push('未指定分组变量，仅生成总体描述统计与直方图，不进行组间检验。');
    if (pairedRequested && !pairCol) datasetWarnings.push('已声明配对设计但未指定配对键，配对检验无法执行。');
    if (pairedRequested && pairCol && groupCol && groups.length !== 2) datasetWarnings.push('配对设计要求恰好 2 个组别，当前分组水平数为 ' + groups.length + '，未执行配对检验。');
    for (const cmp of comparisons) if (cmp.note) datasetWarnings.push('「' + D.parseColLabel(cmp.variable).base + '」：' + cmp.note);

    return {
      alpha: ALPHA,
      rows: dataset.rowCount,
      columnsCount: dataset.columns.length,
      groupCol,
      pairCol,
      paired,
      pairedRequested,
      groups,
      valueCols,
      combinedMissingCells: audit.missingCells,
      duplicateRows: audit.duplicateRows,
      audit: auditCols,
      roleByCol,
      descriptives,
      comparisons,
      groupSummaries,
      limitations,
      datasetWarnings,
    };
  }

  /** 取某指标某组的描述统计（找不到返回 null） */
  function descFor(analysis, variable, group) {
    return analysis.descriptives.find((d) => d.variable === variable && d.group === group) || null;
  }
  function comparisonFor(analysis, variable) {
    return analysis.comparisons.find((c) => c.variable === variable) || null;
  }

  ERW.stats = {
    ALPHA,
    r6,
    quantileSorted,
    describeValues,
    lgamma,
    betai,
    tTwoSidedP,
    fUpperP,
    auditColumn,
    auditDataset,
    runAnalysis,
    descFor,
    comparisonFor,
  };
})(typeof window !== 'undefined' ? window : globalThis);
