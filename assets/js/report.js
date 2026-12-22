/*!
 * 实验报告助手 · report.js
 * 按仓库模板结构与写作指南，把分析结果转成可核查的报告草稿：
 * 摘要、数据处理、结果段、图表标题、讨论提示、结论、质量检查。
 */
(function (root) {
  'use strict';
  const ERW = (root.ERW = root.ERW || {});

  const PLACEHOLDER = '材料未提供。';

  /* ---------------- 数字格式 ---------------- */

  function precisionFor(analysis, variable) {
    const rows = analysis.descriptives.filter((d) => d.variable === variable);
    let maxAbs = 0;
    rows.forEach((d) => {
      ['mean', 'sd', 'se', 'median', 'min', 'max'].forEach((k) => {
        if (d[k] !== null && d[k] !== undefined) maxAbs = Math.max(maxAbs, Math.abs(d[k]));
      });
    });
    if (maxAbs >= 1000) return 1;
    if (maxAbs >= 1) return 2;
    return 3;
  }

  function fmtNum(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    const d = digits === undefined ? 2 : digits;
    let s = Number(v).toFixed(d);
    if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
    return s;
  }

  /** p 值：保留 3 位小数，小于 0.001 写作 p < 0.001 */
  function fmtP(p) {
    if (p === null || p === undefined || !Number.isFinite(Number(p))) return 'p = —';
    return Number(p) < 0.001 ? 'p < 0.001' : 'p = ' + Number(p).toFixed(3);
  }

  function fmtPShort(p) {
    if (p === null || p === undefined || !Number.isFinite(Number(p))) return '—';
    return Number(p) < 0.001 ? '< 0.001' : Number(p).toFixed(3);
  }

  function fmtDf(df) {
    if (df === null || df === undefined) return '—';
    if (Array.isArray(df)) return df.join(', ');
    return Number.isInteger(df) ? String(df) : Number(df).toFixed(2);
  }

  function withUnit(text, unit) {
    return unit ? text + ' ' + unit : text + '（单位：材料未提供）';
  }

  function unitNote(unit) {
    return unit ? '单位：' + unit : '单位：材料未提供';
  }

  function testShortName(cmp) {
    if (!cmp || !cmp.test) return '';
    if (cmp.test === '独立样本 Welch t 检验') return 'Welch t 检验';
    if (cmp.test === '配对样本 t 检验') return '配对 t 检验';
    if (cmp.test === '单因素方差分析') return '单因素方差分析';
    return cmp.test;
  }

  /** 统计量描述片段，如 t(15.42) = 18.08、p < 0.001、Cohen's d = 8.08 */
  function statParts(cmp) {
    if (!cmp || !cmp.test) return [];
    const parts = [];
    if (cmp.test === '单因素方差分析') {
      parts.push('F(' + cmp.df[0] + ', ' + cmp.df[1] + ') = ' + Number(cmp.statistic).toFixed(2));
    } else {
      parts.push('t(' + fmtDf(cmp.df) + ') = ' + Number(cmp.statistic).toFixed(2));
    }
    parts.push(fmtP(cmp.p));
    if (cmp.effectSize !== null && cmp.effectSize !== undefined) {
      const digits = cmp.effectSizeName === 'η²' ? 3 : 2;
      parts.push(cmp.effectSizeName + ' = ' + Number(cmp.effectSize).toFixed(digits));
    }
    return parts;
  }

  function statSummary(cmp) {
    return statParts(cmp).join('、');
  }

  /* ---------------- 单变量结果表述 ---------------- */

  function descRows(analysis, variable) {
    return analysis.descriptives.filter((d) => d.variable === variable);
  }

  function totalN(rows) {
    return rows.reduce((acc, r) => acc + (r.n || 0), 0);
  }

  function groupValueText(row, prec, unit) {
    if (row.n === 0) return '无有效观测';
    if (row.sd === null || row.sd === undefined) return withUnit(fmtNum(row.mean, prec), unit) + '（n = ' + row.n + '，标准差不可计算）';
    return withUnit(fmtNum(row.mean, prec) + ' ± ' + fmtNum(row.sd, prec), unit) + '（n = ' + row.n + '）';
  }

  /** 结果段第 1 段：描述统计（先写事实与数值） */
  function buildDescText(analysis, variable) {
    const rows = descRows(analysis, variable);
    if (!rows.length) return '该指标没有可用观测。';
    const vc = analysis.valueCols.find((v) => v.name === variable) || { base: variable, unit: '' };
    const prec = precisionFor(analysis, variable);
    const nAll = totalN(rows);
    if (!analysis.groupCol) {
      const r = rows[0];
      if (r.n === 0) return '在全部观测中，' + vc.base + '没有可解析为数值的有效观测。';
      const range = withUnit(fmtNum(r.min, prec) + '–' + fmtNum(r.max, prec), vc.unit);
      const core =
        r.sd === null
          ? withUnit(fmtNum(r.mean, prec), vc.unit) + '（n = ' + r.n + '，标准差不可计算）'
          : withUnit(fmtNum(r.mean, prec) + ' ± ' + fmtNum(r.sd, prec), vc.unit) + '（n = ' + r.n + '）';
      return '在全部 ' + r.n + ' 个有效观测中，' + vc.base + '为 ' + core + '，中位数为 ' + withUnit(fmtNum(r.median, prec), vc.unit) + '，范围为 ' + range + '。';
    }
    const parts = rows.filter((r) => r.n > 0).map((r) => r.group + '组' + vc.base + '为 ' + groupValueText(r, prec, vc.unit));
    const empty = rows.filter((r) => r.n === 0).map((r) => r.group + '组无有效观测');
    return (
      '在「' + analysis.groupCol + '」条件下共获得 ' + nAll + ' 个有效观测。' +
      (parts.length ? parts.join('，') + '。' : '') +
      (empty.length ? empty.join('，') + '。' : '')
    );
  }

  /** 结果段第 2 段：组间比较与统计检验 */
  function buildCompareText(analysis, variable) {
    const cmp = analysis.comparisons.find((c) => c.variable === variable);
    const vc = analysis.valueCols.find((v) => v.name === variable) || { base: variable, unit: '' };
    if (!analysis.groupCol) {
      return '未指定分组变量，本报告仅报告描述统计，不进行显著性检验，不据此作显著性判断。';
    }
    if (!cmp) return '';
    if (!cmp.test) {
      return (cmp.note || '未执行统计检验。') + ' 本报告仅报告描述统计，不据此作显著性判断。';
    }
    const prec = precisionFor(analysis, variable);
    const rows = descRows(analysis, variable).filter((r) => r.n > 0);
    if (cmp.test === '独立样本 Welch t 检验') {
      const a = rows.find((r) => r.group === cmp.groups[0]);
      const b = rows.find((r) => r.group === cmp.groups[1]);
      const diff = cmp.meanDifference;
      const dir = diff > 0 ? '高' : diff < 0 ? '低' : '持平于';
      const diffText = diff === 0 ? '' : withUnit(fmtNum(Math.abs(diff), prec), vc.unit);
      const lead =
        b && a
          ? cmp.groups[1] + '组' + vc.base + '均值较' + cmp.groups[0] + '组' + dir + (diff === 0 ? '' : ' ' + diffText) + '。'
          : '';
      const verdict = cmp.significant
        ? '按 α = ' + analysis.alpha + '，差异具有统计学意义。'
        : '按 α = ' + analysis.alpha + '，未观察到统计学显著差异；该结果不表示两组相同或效应为零。';
      return lead + '独立样本 Welch t 检验结果为 ' + statSummary(cmp) + '。' + verdict;
    }
    if (cmp.test === '配对样本 t 检验') {
      const diff = cmp.meanDifference;
      const dir = diff > 0 ? '高' : diff < 0 ? '低' : '相等';
      const lead =
        '按「' + analysis.pairCol + '」配对的 ' + cmp.nPairs + ' 对有效观测中，' + cmp.groups[1] + '组' + vc.base + '平均较' + cmp.groups[0] + '组' +
        (diff === 0 ? '相等' : dir + ' ' + withUnit(fmtNum(Math.abs(diff), prec), vc.unit)) +
        '（配对差值均值 = ' + withUnit(fmtNum(diff, prec), vc.unit) + '）。';
      const verdict = cmp.significant
        ? '按 α = ' + analysis.alpha + '，差异具有统计学意义。'
        : '按 α = ' + analysis.alpha + '，未观察到统计学显著差异；该结果不表示两组相同或效应为零。';
      return lead + '配对样本 t 检验结果为 ' + statSummary(cmp) + '。' + verdict;
    }
    if (cmp.test === '单因素方差分析') {
      const means = rows.map((r) => r.group + ' ' + withUnit(fmtNum(r.mean, prec), vc.unit)).join('、');
      const verdict = cmp.significant
        ? '按 α = ' + analysis.alpha + '，组别主效应具有统计学意义。'
        : '按 α = ' + analysis.alpha + '，未观察到组别主效应的统计学显著差异；该结果不表示各组相同。';
      return (
        rows.length + ' 组' + vc.base + '的均值分别为 ' + means + '。' +
        '单因素方差分析显示组别主效应' + (cmp.significant ? '显著' : '不显著') + '，' + statSummary(cmp) + '。' +
        verdict + '该检验不自动说明具体哪两组不同；本报告未执行事后比较。'
      );
    }
    return '';
  }

  /* ---------------- 摘要 ---------------- */

  function buildAbstract(dataset, analysis) {
    const names = analysis.valueCols.map((v) => v.base).join('、');
    let text =
      '本报告基于数据文件「' + dataset.name + '」的 ' + dataset.rowCount + ' 条记录，对' + (names || '实验指标') +
      '进行了数据审计、描述统计与' + (analysis.comparisons.some((c) => c.test) ? '假设检验' : '数据整理') + '。';
    analysis.valueCols.forEach((vc) => {
      const rows = descRows(analysis, vc.name).filter((r) => r.n > 0);
      const cmp = analysis.comparisons.find((c) => c.variable === vc.name);
      const prec = precisionFor(analysis, vc.name);
      if (!analysis.groupCol) {
        if (rows[0]) {
          text += vc.base + '的有效观测为 ' + rows[0].n + ' 个，' + withUnit(fmtNum(rows[0].mean, prec) + ' ± ' + fmtNum(rows[0].sd, prec), vc.unit) + '。';
        }
        return;
      }
      if (!cmp || !cmp.test) {
        text += vc.base + '仅报告描述统计（' + rows.map((r) => r.group + ' ' + withUnit(fmtNum(r.mean, prec), vc.unit)).join('，') + '），未执行显著性检验。';
        return;
      }
      if (cmp.test === '独立样本 Welch t 检验') {
        const a = rows.find((r) => r.group === cmp.groups[0]);
        const b = rows.find((r) => r.group === cmp.groups[1]);
        if (a && b) {
          const dir = (b.mean - a.mean) > 0 ? '高于' : (b.mean - a.mean) < 0 ? '低于' : '接近';
          text +=
            cmp.groups[1] + '组' + vc.base + '为 ' + groupValueText(b, prec, vc.unit) + '，' + dir + cmp.groups[0] + '组的 ' + groupValueText(a, prec, vc.unit) + '；' +
            '独立样本 Welch t 检验结果为 ' + statSummary(cmp) + '，' +
            (cmp.significant ? '差异具有统计学意义' : '差异未达统计学显著，不能据此认为两组相同') + '。';
        }
      } else if (cmp.test === '配对样本 t 检验') {
        const a = rows.find((r) => r.group === cmp.groups[0]);
        const b = rows.find((r) => r.group === cmp.groups[1]);
        if (a && b) {
          text +=
            cmp.groups[1] + '组' + vc.base + '为 ' + groupValueText(b, prec, vc.unit) + '，' + cmp.groups[0] + '组为 ' + groupValueText(a, prec, vc.unit) + '；' +
            cmp.nPairs + ' 对有效配对的配对差值均值为 ' + withUnit(fmtNum(cmp.meanDifference, prec), vc.unit) + '，' +
            '配对样本 t 检验结果为 ' + statSummary(cmp) + '，' +
            (cmp.significant ? '差异具有统计学意义' : '差异未达统计学显著，不能据此认为两组相同') + '。';
        }
      } else if (cmp.test === '单因素方差分析') {
        text +=
          rows.map((r) => r.group + '组 ' + groupValueText(r, prec, vc.unit)).join('，') + '；' +
          '单因素方差分析结果为 ' + statSummary(cmp) + '，' +
          (cmp.significant ? '组别主效应具有统计学意义，未执行事后比较' : '未观察到组别主效应的统计学显著差异，未执行事后比较') + '。';
      }
    });
    text += '上述结果仅适用于本实验条件与样本范围，组间差异不能单独支持因果结论。';
    return text;
  }

  function buildKeywords(analysis) {
    const words = [];
    analysis.valueCols.forEach((v) => words.push(v.base));
    if (analysis.groupCol) words.push(analysis.groupCol);
    const tests = new Set(analysis.comparisons.filter((c) => c.test).map((c) => testShortName(c)));
    tests.forEach((t) => words.push(t));
    words.push('描述统计');
    return Array.from(new Set(words)).filter(Boolean).join('；');
  }

  /* ---------------- 数据处理 ---------------- */

  function buildDataProcessing(dataset, analysis) {
    const lines = [];
    lines.push('本报告对数据文件「' + dataset.name + '」共 ' + dataset.rowCount + ' 行 × ' + dataset.columns.length + ' 列进行了只读审计与整理，未改动原始数据。');
    const parts = [];
    parts.push('缺失单元格 ' + analysis.combinedMissingCells + ' 个');
    parts.push('完全重复行 ' + analysis.duplicateRows + ' 行');
    lines.push(parts.join('，') + '。');

    const invalidCols = analysis.audit.filter((c) => c.type === 'numeric' && c.invalidNumeric > 0);
    if (invalidCols.length) {
      lines.push('无法解析为数值的记录：' + invalidCols.map((c) => '「' + c.column + '」' + c.invalidNumeric + ' 个').join('，') + '，均未纳入统计计算。');
    } else {
      lines.push('未发现无法解析为数值的记录。');
    }

    const outlierCols = analysis.audit.filter((c) => c.outlierRows.length > 0);
    if (outlierCols.length) {
      lines.push(
        '按 IQR 规则（低于 Q1 − 1.5×IQR 或高于 Q3 + 1.5×IQR）标记离群值 ' + analysis.audit.reduce((a, c) => a + c.outlierRows.length, 0) + ' 个：' +
          outlierCols.map((c) => '「' + c.base + '」第 ' + c.outlierRows.join('、') + ' 行（' + c.outlierValues.map((v) => fmtNum(v, 2)).join('、') + '）').join('；') +
          '。离群值未被自动剔除，需对照原始记录确认后再决定保留、重测或排除。'
      );
    } else {
      lines.push('按 IQR 规则未标记离群值。');
    }

    if (analysis.groupCol) {
      let s = '分组变量为「' + analysis.groupCol + '」，共 ' + analysis.groups.length + ' 个水平（' + analysis.groups.join('、') + '）。';
      if (analysis.paired) {
        s += '采用配对设计，配对键为「' + analysis.pairCol + '」，同一配对键在不同组别下取首个有效观测建立配对，仅纳入两侧均有效的配对。';
      } else {
        s += '观测按独立样本处理。';
      }
      lines.push(s);
    } else {
      lines.push('未指定分组变量，仅进行总体描述统计。');
    }

    const scheme = [];
    analysis.comparisons.forEach((cmp) => {
      if (!cmp.test) return;
      const label = (analysis.valueCols.find((v) => v.name === cmp.variable) || {}).base || cmp.variable;
      scheme.push(label + '采用' + cmp.test + (cmp.test === '单因素方差分析' ? '（未执行事后比较）' : ''));
    });
    if (scheme.length) {
      lines.push('统计方案：' + scheme.join('；') + '；显著性水平取 α = ' + analysis.alpha + '，所有统计量、p 值与效应量均来自同一份数据。统计计算由「实验报告助手」网页端在浏览器本地完成，检验口径与 experiment-report-writer 分析脚本一致。');
    } else {
      lines.push('统计方案：不执行显著性检验，显著性水平设定 α = ' + analysis.alpha + '（未使用）。统计计算由「实验报告助手」网页端在浏览器本地完成。');
    }
    return lines.join('\n');
  }

  /* ---------------- 讨论草稿 ---------------- */

  function buildDiscussion(analysis, dataset) {
    const lines = [];
    lines.push('（以下为讨论草稿：先给解释框架，请结合实验指导书、课程理论与文献补充具体机制，不要把结果段复制进讨论。）');
    lines.push('');
    lines.push('1. 结果与假设');
    analysis.valueCols.forEach((vc) => {
      const cmp = analysis.comparisons.find((c) => c.variable === vc.name);
      if (!analysis.groupCol || !cmp || !cmp.test) {
        lines.push('· 「' + vc.base + '」仅作描述统计' + (cmp && cmp.note ? '（' + cmp.note + '）' : '') + '，不据此作显著性判断。');
      } else if (cmp.significant) {
        lines.push('· 「' + vc.base + '」的组间差异具有统计学意义（' + statSummary(cmp) + '），其方向是否与实验预期一致，需对照实验目的判断。');
      } else {
        lines.push('· 「' + vc.base + '」未观察到统计学显著差异（' + statSummary(cmp) + '）；这并不表示各组效果相同，可能与样本量、个体差异或测量误差有关，需结合设计判断。');
      }
    });
    lines.push('');
    lines.push('2. 机制解释');
    lines.push('· 结合实验原理说明为什么会出现上述结果（例如处理因素如何影响指标），并区分观察到的差异与推测的机制；相关或组间差异不能自动改写为因果关系。');
    lines.push('');
    lines.push('3. 与理论或文献比较');
    lines.push('· 与前人结果或理论预期是否一致？若不一致，说明可能来自实验条件、测量方法或样本的哪些差异，并引用参考文献。');
    lines.push('');
    lines.push('4. 偏差来源与局限');
    const outN = analysis.audit.reduce((a, c) => a + c.outlierRows.length, 0);
    const limits = [];
    limits.push('数据共 ' + dataset.rowCount + ' 条记录、' + analysis.combinedMissingCells + ' 个缺失单元格');
    if (outN > 0) limits.push('存在 ' + outN + ' 个 IQR 离群标记（未剔除，需确认来源）');
    limits.push('未自动检验测量独立性、正态性与方差齐性');
    if (analysis.comparisons.some((c) => c.test === '单因素方差分析')) limits.push('未执行事后比较');
    lines.push('· ' + limits.join('；') + '。结论仅适用于本实验条件与样本范围，外推需谨慎。');
    return lines.join('\n');
  }

  /* ---------------- 结论 ---------------- */

  function buildConclusion(analysis, dataset) {
    const lines = [];
    const nList = analysis.valueCols.map((vc) => totalN(descRows(analysis, vc.name)));
    const nMin = Math.min.apply(null, nList);
    const nMax = Math.max.apply(null, nList);
    const nPhrase = nMin === nMax ? '有效观测 ' + nMax + ' 个' : '各指标有效观测 ' + nMin + '–' + nMax + ' 个';
    lines.push('在本实验条件下（数据文件「' + dataset.name + '」，' + dataset.rowCount + ' 条记录，' + nPhrase + '），得到以下结论：');
    analysis.valueCols.forEach((vc, i) => {
      const rows = descRows(analysis, vc.name).filter((r) => r.n > 0);
      const cmp = analysis.comparisons.find((c) => c.variable === vc.name);
      const prec = precisionFor(analysis, vc.name);
      let line = i + 1 + '. ' + vc.base + '：';
      if (!analysis.groupCol || !cmp || !cmp.test) {
        if (rows.length) {
          const r = analysis.groupCol && rows.length > 1
            ? rows.map((x) => x.group + '组 ' + withUnit(fmtNum(x.mean, prec) + ' ± ' + fmtNum(x.sd, prec), vc.unit)).join('，')
            : withUnit(fmtNum(rows[0].mean, prec) + ' ± ' + fmtNum(rows[0].sd, prec), vc.unit);
          line += '有效观测 ' + totalN(rows) + ' 个，' + r + '；未执行显著性检验，不作出差异推断。';
        } else {
          line += '没有可解析为数值的有效观测。';
        }
        lines.push(line);
        return;
      }
      if (cmp.test === '独立样本 Welch t 检验') {
        const a = rows.find((r) => r.group === cmp.groups[0]);
        const b = rows.find((r) => r.group === cmp.groups[1]);
        if (a && b) {
          const dir = (b.mean - a.mean) > 0 ? '高于' : (b.mean - a.mean) < 0 ? '低于' : '接近';
          line += cmp.groups[1] + '组均值（' + withUnit(fmtNum(b.mean, prec) + ' ± ' + fmtNum(b.sd, prec), vc.unit) + '）' + dir + cmp.groups[0] + '组（' + withUnit(fmtNum(a.mean, prec) + ' ± ' + fmtNum(a.sd, prec), vc.unit) + '），' + statSummary(cmp) + '；按 α = ' + analysis.alpha + '，差异' + (cmp.significant ? '具有统计学意义' : '未达统计学显著，不能认为两组相同') + '。';
        }
      } else if (cmp.test === '配对样本 t 检验') {
        line += cmp.nPairs + ' 对有效配对的差值均值（' + cmp.groups[1] + ' − ' + cmp.groups[0] + '）为 ' + withUnit(fmtNum(cmp.meanDifference, prec), vc.unit) + '，' + statSummary(cmp) + '；按 α = ' + analysis.alpha + '，差异' + (cmp.significant ? '具有统计学意义' : '未达统计学显著，不能认为两组相同') + '。';
      } else if (cmp.test === '单因素方差分析') {
        line += rows.length + ' 组均值分别为 ' + rows.map((r) => r.group + ' ' + withUnit(fmtNum(r.mean, prec), vc.unit)).join('、') + '，' + statSummary(cmp) + '；按 α = ' + analysis.alpha + '，组别主效应' + (cmp.significant ? '具有统计学意义' : '未观察到统计学显著差异') + '；未执行事后比较，不能据此判断具体哪些组之间存在差异。';
      }
      lines.push(line);
    });
    lines.push('以上结论仅适用于本实验设置的条件与样本范围，不外推到未测量的条件；组间差异与相关关系不能单独支持因果结论。');
    return lines.join('\n');
  }

  /* ---------------- 第 9 节：数据质量检查 ---------------- */

  function buildQualityCheck(analysis, dataset) {
    const lines = [];
    lines.push('数据质量检查结果：');
    lines.push('1. 数据规模：' + dataset.rowCount + ' 行 × ' + dataset.columns.length + ' 列；缺失单元格 ' + analysis.combinedMissingCells + ' 个，完全重复行 ' + analysis.duplicateRows + ' 行。');
    const colTexts = analysis.audit.map((c) => {
      const bits = [];
      bits.push('缺失 ' + c.missing + ' 个');
      if (c.type === 'numeric') bits.push('无法解析为数值 ' + c.invalidNumeric + ' 个');
      bits.push('唯一值 ' + c.unique + ' 个');
      if (c.type === 'numeric') {
        bits.push(c.outlierRows.length ? 'IQR 离群标记 ' + c.outlierRows.length + ' 个（第 ' + c.outlierRows.join('、') + ' 行 = ' + c.outlierValues.map((v) => String(Number(Number(v).toPrecision(6)))).join('、') + '，未剔除，待确认）' : 'IQR 离群标记 0 个');
      }
      return '「' + c.column + '」（' + c.role + '）' + bits.join('、');
    });
    lines.push('2. 列级审计：' + colTexts.join('；') + '。');
    lines.push('3. 统计口径：显著性水平 α = ' + analysis.alpha + '；正文、表格与图中的 n 均来自同一份分析结果；均值与标准差使用相同小数位。');
    lines.push('必须人工确认：');
    lines.push('- 核对每个变量的单位、仪器量程和有效数字。');
    lines.push('- 核对缺失值和离群值是否来自原始记录错误、重测或真实极端值；本工具没有删除任何观测。');
    lines.push('- 核对组别含义、样本独立性、配对关系和重复测量次数。');
    lines.push('- 在报告统计显著性前，确认检验与设计匹配并检查必要前提（独立性、正态性、方差齐性等）。');
    return lines.join('\n');
  }

  /* ---------------- 草稿自动内容 ---------------- */

  function generateAuto(dataset, analysis) {
    const resultItems = analysis.valueCols.map((vc) => ({
      variable: vc.name,
      base: vc.base,
      title: vc.base + (analysis.groupCol ? '的描述统计与组间比较' : '的描述统计'),
      descText: buildDescText(analysis, vc.name),
      cmpText: buildCompareText(analysis, vc.name),
    }));
    return {
      abstract: buildAbstract(dataset, analysis),
      keywords: buildKeywords(analysis),
      dataProcessing: buildDataProcessing(dataset, analysis),
      resultItems,
      discussion: buildDiscussion(analysis, dataset),
      conclusion: buildConclusion(analysis, dataset),
      qualityCheck: buildQualityCheck(analysis, dataset),
    };
  }

  function manualDefaults() {
    return {
      objective: PLACEHOLDER + '请依据实验指导书写明可观察、可检验的实验目的（例如：比较……；测定……），不要在目的中提前给出结论。',
      theory: PLACEHOLDER + '请依据实验指导书补充本实验所依据的原理、公式或反应关系。',
      materials: PLACEHOLDER + '请补充实验对象、试剂与仪器（含型号、精度或量程）。',
      methods: PLACEHOLDER + '请补充实验对象、仪器、操作条件、重复次数与数据采集方式；只写实际执行的方法。',
      references: PLACEHOLDER + '请按课程要求的格式补充参考文献。',
      appendixB: PLACEHOLDER + '可在此附上原始记录、原始数据表与补充材料说明。',
    };
  }

  /** 生成一版完整草稿（元信息 + 自动内容 + 手动区默认占位） */
  function createDraft(dataset, analysis, metaOverrides) {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const defTitle = dataset.name.replace(/\.[^.]+$/, '') || '实验报告';
    const meta = Object.assign(
      {
        title: defTitle,
        studentName: '',
        studentId: '',
        course: '',
        group: analysis.groupCol && analysis.groups.length ? analysis.groups.join(' / ') : '',
        date: today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate()),
        instructor: '',
      },
      metaOverrides || {}
    );
    return Object.assign({ meta }, generateAuto(dataset, analysis), manualDefaults());
  }

  /* ---------------- 报告文档块（预览 / Markdown / Word 共用） ---------------- */

  function typeLabel(t) {
    return t === 'numeric' ? '数值' : t === 'category' ? '分类' : '文本';
  }

  function buildTableRowsDescriptive(analysis, variable) {
    const rows = descRows(analysis, variable);
    const prec = precisionFor(analysis, variable);
    const headers = ['组别', 'n', '均值', '标准差', '标准误', '中位数', '最小值', '最大值'];
    const body = rows.map((r) => [
      r.group,
      String(r.n),
      fmtNum(r.mean, prec),
      fmtNum(r.sd, prec),
      fmtNum(r.se, prec),
      fmtNum(r.median, prec),
      fmtNum(r.min, prec),
      fmtNum(r.max, prec),
    ]);
    return { headers, rows: body };
  }

  function buildTableRowsComparisons(analysis) {
    const headers = ['指标', '检验方法', '统计量', '自由度', 'p 值', '效应量'];
    const rows = [];
    analysis.comparisons.forEach((cmp) => {
      if (!cmp.test) return;
      const vc = analysis.valueCols.find((v) => v.name === cmp.variable) || { base: cmp.variable, unit: '' };
      const ind = vc.base + (vc.unit ? '（' + vc.unit + '）' : '');
      let statLabel = '';
      if (cmp.test === '单因素方差分析') statLabel = 'F = ' + Number(cmp.statistic).toFixed(2);
      else statLabel = 't = ' + Number(cmp.statistic).toFixed(2);
      let esLabel = '—';
      if (cmp.effectSize !== null && cmp.effectSize !== undefined) {
        const sym = cmp.effectSizeName === "Cohen's d" ? 'd' : cmp.effectSizeName === "Cohen's d_z" ? 'd_z' : 'η²';
        esLabel = sym + ' = ' + Number(cmp.effectSize).toFixed(cmp.effectSizeName === 'η²' ? 3 : 2);
      }
      rows.push([ind, cmp.test, statLabel, fmtDf(cmp.df), fmtPShort(cmp.p), esLabel]);
    });
    return { headers, rows };
  }

  function buildDataDictionary(analysis) {
    const headers = ['列名', '类型', '角色', '单位', '缺失', '无法解析为数值', '唯一值', 'IQR 离群标记'];
    const rows = analysis.audit.map((c) => [
      c.column,
      typeLabel(c.type),
      c.role,
      c.unit || '—',
      String(c.missing),
      c.type === 'numeric' ? String(c.invalidNumeric) : '—',
      String(c.unique),
      c.type === 'numeric' ? String(c.outlierRows.length) : '—',
    ]);
    return { headers, rows };
  }

  /**
   * 生成完整报告文档块。
   * @param {object} draft 当前草稿（含用户编辑）
   * @param {object} ctx {dataset, analysis, figures, checklistPending?: string[]}
   */
  function buildReportDocument(draft, ctx) {
    const { analysis, figures, dataset } = ctx;
    const blocks = [];
    const meta = draft.meta || {};
    const metaRows = [
      ['姓名', meta.studentName],
      ['学号', meta.studentId],
      ['课程', meta.course],
      ['组别', meta.group],
      ['日期', meta.date],
      ['指导教师', meta.instructor],
    ];
    blocks.push({ type: 'cover', title: meta.title || '实验报告', meta: metaRows });

    blocks.push({ type: 'heading', level: 1, text: '摘要', id: 'abstract' });
    blocks.push({ type: 'paragraph', text: draft.abstract || '', id: 'abstract' });
    blocks.push({ type: 'keywords', text: draft.keywords || '', id: 'keywords' });

    blocks.push({ type: 'heading', level: 1, text: '1 实验目的', id: 'objective' });
    blocks.push({ type: 'paragraph', text: draft.objective || '', id: 'objective' });
    blocks.push({ type: 'heading', level: 1, text: '2 实验原理', id: 'theory' });
    blocks.push({ type: 'paragraph', text: draft.theory || '', id: 'theory' });
    blocks.push({ type: 'heading', level: 1, text: '3 材料与仪器', id: 'materials' });
    blocks.push({ type: 'paragraph', text: draft.materials || '', id: 'materials' });
    blocks.push({ type: 'heading', level: 1, text: '4 实验方法', id: 'methods' });
    blocks.push({ type: 'paragraph', text: draft.methods || '', id: 'methods' });
    blocks.push({ type: 'heading', level: 1, text: '5 数据处理', id: 'dataProcessing' });
    blocks.push({ type: 'paragraph', text: draft.dataProcessing || '', id: 'dataProcessing' });

    // 6 结果
    let tableNo = 0;
    blocks.push({ type: 'heading', level: 1, text: '6 结果', id: 'results' });
    const items = draft.resultItems || [];
    const figByVariable = new Map();
    (figures || []).forEach((f) => {
      if (!figByVariable.has(f.variable)) figByVariable.set(f.variable, []);
      figByVariable.get(f.variable).push(f);
    });
    items.forEach((item, i) => {
      const vc = analysis.valueCols.find((v) => v.name === item.variable) || { base: item.base, unit: '' };
      blocks.push({ type: 'heading', level: 2, text: '6.' + (i + 1) + ' ' + (item.title || item.base), id: 'result-' + i });
      blocks.push({ type: 'paragraph', text: item.descText || '', id: 'result-' + i + '-desc', editable: 'result-desc', itemIndex: i });
      if (analysis.groupCol) {
        blocks.push({ type: 'paragraph', text: item.cmpText || '', id: 'result-' + i + '-cmp', editable: 'result-cmp', itemIndex: i });
      }
      const tbl = buildTableRowsDescriptive(analysis, item.variable);
      tableNo += 1;
      blocks.push({
        type: 'table',
        caption: '表 ' + tableNo + ' ' + (analysis.groupCol ? '各组' : '') + vc.base + '的描述统计结果（均值 ± 标准差，' + unitNote(vc.unit) + '）',
        headers: tbl.headers,
        rows: tbl.rows,
        align: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right'],
        id: 'table-' + tableNo,
      });
      const figs = figByVariable.get(item.variable) || [];
      figs.forEach((f) => {
        blocks.push({ type: 'figure', figure: f, caption: f.caption, id: f.id });
      });
    });

    const cmpTbl = buildTableRowsComparisons(analysis);
    if (cmpTbl.rows.length) {
      tableNo += 1;
      const subNo = items.length + 1;
      blocks.push({ type: 'heading', level: 2, text: '6.' + subNo + ' 统计检验汇总', id: 'result-summary' });
      blocks.push({
        type: 'table',
        caption: '表 ' + tableNo + ' 各指标统计检验结果（α = ' + analysis.alpha + '）',
        headers: cmpTbl.headers,
        rows: cmpTbl.rows,
        align: ['left', 'left', 'left', 'right', 'right', 'left'],
        id: 'table-' + tableNo,
      });
      blocks.push({
        type: 'paragraph',
        text: '注：统计量、自由度、p 值与效应量均来自同一份分析结果；p < 0.001 以不等式表示。未执行的事后比较与未检验的前提假设未写入结论。',
        id: 'table-note',
        small: true,
      });
    }

    blocks.push({ type: 'heading', level: 1, text: '7 讨论', id: 'discussion' });
    blocks.push({ type: 'paragraph', text: draft.discussion || '', id: 'discussion' });
    blocks.push({ type: 'heading', level: 1, text: '8 结论', id: 'conclusion' });
    blocks.push({ type: 'paragraph', text: draft.conclusion || '', id: 'conclusion' });
    blocks.push({ type: 'heading', level: 1, text: '9 常见错误与数据质量检查', id: 'qualityCheck' });
    blocks.push({ type: 'paragraph', text: draft.qualityCheck || '', id: 'qualityCheck' });
    if (ctx.checklistPending && ctx.checklistPending.length) {
      blocks.push({
        type: 'paragraph',
        text: '质量检查清单中仍有 ' + ctx.checklistPending.length + ' 项“材料不足，待确认”：' + ctx.checklistPending.join('；') + '。',
        id: 'quality-pending',
        small: true,
      });
    }
    blocks.push({ type: 'heading', level: 1, text: '10 参考文献', id: 'references' });
    blocks.push({ type: 'paragraph', text: draft.references || '', id: 'references' });
    blocks.push({ type: 'heading', level: 1, text: '附录', id: 'appendix' });
    blocks.push({ type: 'heading', level: 2, text: 'A. 数据字典', id: 'appendixA' });
    const dict = buildDataDictionary(analysis);
    blocks.push({
      type: 'table',
      caption: '表 A1 数据字典与列级审计结果（缺失值、离群值均未删除）',
      headers: dict.headers,
      rows: dict.rows,
      align: ['left', 'left', 'left', 'left', 'right', 'right', 'right', 'right'],
      id: 'table-dict',
    });
    blocks.push({ type: 'heading', level: 2, text: 'B. 原始记录与补充材料', id: 'appendixB' });
    blocks.push({ type: 'paragraph', text: draft.appendixB || '', id: 'appendixB' });

    return {
      blocks,
      meta,
      summary: {
        valueCount: items.length,
        tableCount: tableNo,
        figureCount: (figures || []).length,
      },
    };
  }

  function getBlockText(blocks, id) {
    const b = blocks.find((x) => x.id === id && x.type === 'paragraph');
    return b ? b.text : '';
  }

  ERW.report = {
    PLACEHOLDER,
    precisionFor,
    fmtNum,
    fmtP,
    fmtPShort,
    fmtDf,
    testShortName,
    statSummary,
    generateAuto,
    manualDefaults,
    createDraft,
    buildReportDocument,
    getBlockText,
  };
})(typeof window !== 'undefined' ? window : globalThis);
