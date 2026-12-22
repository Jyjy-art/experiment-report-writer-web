/*!
 * 实验报告助手 · charts.js
 * 纯 SVG 图表：箱线图 + 个体观测散点、直方图；自动图注；PNG 导出。
 * 颜色、线型、标记在灰度打印与色觉差异下仍可区分（颜色 + 散点 + 菱形离群标记）。
 */
(function (root) {
  'use strict';
  const ERW = (root.ERW = root.ERW || {});

  const PALETTE = ['#2F6BFF', '#E07B39', '#1B998B', '#7C5CFC', '#D6456B', '#3C8DAD'];
  const INK = '#1B2430';
  const INK_SOFT = '#5B6678';
  const GRID = '#E4E8F0';
  const AXIS = '#B6BFCE';
  const FONT = "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',sans-serif";
  const WIDTH = 720;
  const HEIGHT = 420;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function r6(v) {
    return Math.round(v * 1e6) / 1e6;
  }

  function truncate(str, max) {
    const s = String(str);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function fmtTick(v) {
    if (!Number.isFinite(v)) return '';
    if (v === 0) return '0';
    const abs = Math.abs(v);
    if (abs >= 1e5 || abs < 1e-4) return v.toExponential(1).replace('e+', 'e');
    const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
    return String(Number(v.toFixed(digits)));
  }

  function formatNumberForInput(v) {
    return String(Number(v.toPrecision(6)));
  }

  /* ---------------- 刻度 ---------------- */

  function niceTicks(min, max, target) {
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { lo: 0, hi: 1, step: 1, ticks: [0, 1] };
    if (min === max) {
      const pad = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 1;
      min -= pad;
      max += pad;
    }
    const span = max - min;
    const step0 = span / (target || 5);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    let step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5 && mag * 2.5 >= step0) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    step *= mag;
    const lo = Math.floor(min / step + 1e-9) * step;
    const hi = Math.ceil(max / step - 1e-9) * step;
    const ticks = [];
    const count = Math.round((hi - lo) / step);
    for (let i = 0; i <= count; i++) ticks.push(r6(lo + i * step));
    return { lo, hi, step, ticks };
  }

  /* ---------------- 统计小工具 ---------------- */

  function quantile(values, p) {
    const sorted = values.slice().sort((a, b) => a - b);
    const n = sorted.length;
    if (!n) return NaN;
    if (n === 1) return sorted[0];
    const pos = (n - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  function boxStats(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const med = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr;
    const hiFence = q3 + 1.5 * iqr;
    let whiskLo = sorted[0];
    let whiskHi = sorted[sorted.length - 1];
    const inliers = sorted.filter((v) => v >= loFence && v <= hiFence);
    if (inliers.length) {
      whiskLo = inliers[0];
      whiskHi = inliers[inliers.length - 1];
    }
    const fliers = sorted.filter((v) => v < loFence || v > hiFence);
    return { q1, med, q3, iqr, whiskLo, whiskHi, fliers, loFence, hiFence };
  }

  function hash01(str, i) {
    let h = 2166136261 ^ (i + 1);
    for (let j = 0; j < str.length; j++) h = Math.imul(h ^ str.charCodeAt(j), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  /* ---------------- 颜色工具 ---------------- */

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const num = parseInt(full, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function tint(hex, ratio) {
    const [r, g, b] = hexToRgb(hex);
    const mix = (c) => Math.round(c + (255 - c) * ratio);
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  function darken(hex, ratio) {
    const [r, g, b] = hexToRgb(hex);
    const mix = (c) => Math.round(c * (1 - ratio));
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  /* ---------------- SVG 基础 ---------------- */

  function svgOpen(width, height, label) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" role="img" aria-label="' + esc(label) + '" font-family="' + FONT + '">' +
      '<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="#FFFFFF"/>'
    );
  }

  function textEl(x, y, str, opts) {
    const o = opts || {};
    return (
      '<text x="' + r6(x) + '" y="' + r6(y) + '" fill="' + (o.fill || INK) + '" font-size="' + (o.size || 12) + '"' +
      (o.weight ? ' font-weight="' + o.weight + '"' : '') +
      (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') +
      (o.transform ? ' transform="' + o.transform + '"' : '') +
      (o.opacity ? ' opacity="' + o.opacity + '"' : '') +
      '>' + esc(str) + '</text>'
    );
  }

  function yAxisLabel(base, unit) {
    return unit ? base + '（' + unit + '）' : base + '（单位：材料未提供）';
  }

  /* ---------------- 箱线图 + 抖动散点 ---------------- */

  function boxChartSvg(spec) {
    const groups = spec.groups.filter((g) => g.values.length > 0);
    const width = spec.width || WIDTH;
    const height = spec.height || HEIGHT;
    const all = [];
    groups.forEach((g) => g.values.forEach((v) => all.push(v)));
    const rawMin = Math.min.apply(null, all);
    const rawMax = Math.max.apply(null, all);
    const pad = (rawMax - rawMin || Math.abs(rawMax) || 1) * 0.06;
    const scaleInfo = niceTicks(rawMin - pad, rawMax + pad, 5);
    const left = 70;
    const right = 26;
    const top = 22;
    const bottom = 64;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const yOf = (v) => top + plotH - ((v - scaleInfo.lo) / (scaleInfo.hi - scaleInfo.lo || 1)) * plotH;
    const k = Math.max(1, groups.length);
    const slot = plotW / k;
    const boxW = Math.min(72, slot * 0.44);
    const label = yAxisLabel(spec.base, spec.unit);

    let s = svgOpen(width, height, spec.base + ' 按 ' + spec.groupCol + ' 分组的分布图');
    // 网格与 y 轴刻度
    scaleInfo.ticks.forEach((t) => {
      const y = yOf(t);
      s += '<line x1="' + left + '" y1="' + r6(y) + '" x2="' + (width - right) + '" y2="' + r6(y) + '" stroke="' + (t === scaleInfo.lo ? AXIS : GRID) + '" stroke-width="1"' + (t === scaleInfo.lo ? '' : ' stroke-dasharray="3 4"') + '/>';
      s += textEl(left - 10, y + 4, fmtTick(t), { anchor: 'end', size: 12, fill: INK_SOFT });
    });
    // 轴
    s += '<line x1="' + left + '" y1="' + top + '" x2="' + left + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1"/>';
    s += '<line x1="' + left + '" y1="' + (top + plotH) + '" x2="' + (width - right) + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1"/>';
    // y 轴标题
    s += textEl(18, top + plotH / 2, truncate(label, 22), { anchor: 'middle', size: 12.5, fill: INK_SOFT, transform: 'rotate(-90 18 ' + r6(top + plotH / 2) + ')' });
    // x 轴标题
    s += textEl(left + plotW / 2, height - 12, spec.groupCol, { anchor: 'middle', size: 12.5, fill: INK_SOFT });

    groups.forEach((g, i) => {
      const cx = left + slot * (i + 0.5);
      const color = PALETTE[i % PALETTE.length];
      const b = boxStats(g.values);
      const yQ1 = yOf(b.q1);
      const yQ3 = yOf(b.q3);
      const yMed = yOf(b.med);
      const yLo = yOf(b.whiskLo);
      const yHi = yOf(b.whiskHi);

      // 须线
      s += '<line x1="' + r6(cx) + '" y1="' + r6(yQ3) + '" x2="' + r6(cx) + '" y2="' + r6(yHi) + '" stroke="' + darken(color, 0.18) + '" stroke-width="1.6"/>';
      s += '<line x1="' + r6(cx) + '" y1="' + r6(yQ1) + '" x2="' + r6(cx) + '" y2="' + r6(yLo) + '" stroke="' + darken(color, 0.18) + '" stroke-width="1.6"/>';
      s += '<line x1="' + r6(cx - boxW * 0.28) + '" y1="' + r6(yHi) + '" x2="' + r6(cx + boxW * 0.28) + '" y2="' + r6(yHi) + '" stroke="' + darken(color, 0.18) + '" stroke-width="1.6"/>';
      s += '<line x1="' + r6(cx - boxW * 0.28) + '" y1="' + r6(yLo) + '" x2="' + r6(cx + boxW * 0.28) + '" y2="' + r6(yLo) + '" stroke="' + darken(color, 0.18) + '" stroke-width="1.6"/>';
      // 箱体
      const boxTop = Math.min(yQ1, yQ3);
      const boxH = Math.max(1, Math.abs(yQ3 - yQ1));
      s += '<rect x="' + r6(cx - boxW / 2) + '" y="' + r6(boxTop) + '" width="' + r6(boxW) + '" height="' + r6(boxH) + '" rx="3" fill="' + tint(color, 0.86) + '" stroke="' + color + '" stroke-width="1.6"/>';
      // 中位数
      s += '<line x1="' + r6(cx - boxW / 2) + '" y1="' + r6(yMed) + '" x2="' + r6(cx + boxW / 2) + '" y2="' + r6(yMed) + '" stroke="' + darken(color, 0.28) + '" stroke-width="2.6" stroke-linecap="round"/>';
      // 离群标记（菱形）
      b.fliers.forEach((v) => {
        const y = yOf(v);
        const d = 4.6;
        s += '<path d="M ' + r6(cx) + ' ' + r6(y - d) + ' L ' + r6(cx + d) + ' ' + r6(y) + ' L ' + r6(cx) + ' ' + r6(y + d) + ' L ' + r6(cx - d) + ' ' + r6(y) + ' Z" fill="#FFFFFF" stroke="' + darken(color, 0.3) + '" stroke-width="1.4"/>';
      });
      // 个体观测散点（确定性抖动）
      const half = boxW * 0.46;
      g.values.forEach((v, idx) => {
        const jx = cx + (hash01(g.label + '|' + spec.variable, idx) * 2 - 1) * half;
        const jy = yOf(v);
        s += '<circle cx="' + r6(jx) + '" cy="' + r6(jy) + '" r="3.4" fill="' + darken(color, 0.12) + '" fill-opacity="0.78" stroke="#FFFFFF" stroke-width="0.9"/>';
      });
      // x 轴分组标签
      s += textEl(cx, top + plotH + 22, truncate(g.label, 8), { anchor: 'middle', size: 12.5, fill: INK });
    });

    s += '</svg>';
    return s;
  }

  /* ---------------- 直方图 ---------------- */

  function histogramSvg(spec) {
    const values = spec.values.slice().sort((a, b) => a - b);
    const width = spec.width || WIDTH;
    const height = spec.height || HEIGHT;
    const n = values.length;
    const min = values[0];
    const max = values[n - 1];
    const bins = Math.min(12, Math.max(5, Math.ceil(Math.log2(n || 1) + 1)));
    let lo = min;
    let hi = max;
    if (lo === hi) {
      const pad = Math.abs(lo) > 0 ? Math.abs(lo) * 0.1 : 1;
      lo -= pad;
      hi += pad;
    }
    const binW = (hi - lo) / bins;
    const counts = new Array(bins).fill(0);
    values.forEach((v) => {
      let idx = Math.floor((v - lo) / binW);
      if (idx >= bins) idx = bins - 1;
      if (idx < 0) idx = 0;
      counts[idx]++;
    });
    const maxCount = Math.max.apply(null, counts);
    const yInfo = niceTicks(0, maxCount, 5);
    const left = 64;
    const right = 26;
    const top = 22;
    const bottom = 64;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const yOf = (v) => top + plotH - ((v - yInfo.lo) / (yInfo.hi - yInfo.lo || 1)) * plotH;
    const color = PALETTE[0];
    const label = yAxisLabel(spec.base, spec.unit);

    let s = svgOpen(width, height, spec.base + ' 的观测分布直方图');
    yInfo.ticks.forEach((t) => {
      if (!Number.isInteger(t)) return;
      const y = yOf(t);
      s += '<line x1="' + left + '" y1="' + r6(y) + '" x2="' + (width - right) + '" y2="' + r6(y) + '" stroke="' + (t === yInfo.lo ? AXIS : GRID) + '" stroke-width="1"' + (t === yInfo.lo ? '' : ' stroke-dasharray="3 4"') + '/>';
      s += textEl(left - 10, y + 4, String(t), { anchor: 'end', size: 12, fill: INK_SOFT });
    });
    s += '<line x1="' + left + '" y1="' + top + '" x2="' + left + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1"/>';
    s += '<line x1="' + left + '" y1="' + (top + plotH) + '" x2="' + (width - right) + '" y2="' + (top + plotH) + '" stroke="' + AXIS + '" stroke-width="1"/>';
    s += textEl(18, top + plotH / 2, '频数', { anchor: 'middle', size: 12.5, fill: INK_SOFT, transform: 'rotate(-90 18 ' + r6(top + plotH / 2) + ')' });
    s += textEl(left + plotW / 2, height - 12, truncate(label, 40), { anchor: 'middle', size: 12.5, fill: INK_SOFT });

    const pxPerBin = plotW / bins;
    counts.forEach((c, i) => {
      const x0 = left + i * pxPerBin;
      const yTop = yOf(c);
      const h = Math.max(0, yOf(0) - yTop);
      s += '<rect x="' + r6(x0 + 1.2) + '" y="' + r6(yTop) + '" width="' + r6(Math.max(0, pxPerBin - 2.4)) + '" height="' + r6(Math.max(c > 0 ? 1 : 0, h)) + '" fill="' + color + '" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="1"/>';
      if (c > 0) s += textEl(x0 + pxPerBin / 2, yTop - 5, String(c), { anchor: 'middle', size: 11, fill: INK_SOFT });
    });
    // x 轴刻度：bin 边界
    const tickEvery = binW < 10 ? 1 : 1;
    for (let i = 0; i <= bins; i += tickEvery) {
      const v = lo + i * binW;
      const x = left + i * pxPerBin;
      s += '<line x1="' + r6(x) + '" y1="' + r6(top + plotH) + '" x2="' + r6(x) + '" y2="' + r6(top + plotH + 4) + '" stroke="' + AXIS + '" stroke-width="1"/>';
      s += textEl(x, top + plotH + 18, formatNumberForInput(v), { anchor: 'middle', size: 11.5, fill: INK_SOFT });
    }
    s += '</svg>';
    return { svg: s, bins, binWidth: binW, lo, hi, counts };
  }

  /* ---------------- 图注 ---------------- */

  function unitPhrase(unit) {
    return unit ? '（单位：' + unit + '）' : '（单位：材料未提供）';
  }

  function boxCaption(number, spec) {
    const groupsText = spec.groups.map((g) => g.label + ' n = ' + g.values.length).join('，');
    return (
      '图 ' + number + ' ' + spec.groupCol + '各组' + spec.base + '的分布。' +
      '箱体表示四分位距（Q1–Q3）与中位数，须线延伸至 1.5×IQR 内的最远观测，菱形为超出该范围的标记点；' +
      '散点为个体观测（' + groupsText + '）；纵轴为' + spec.base + unitPhrase(spec.unit) + '。'
    );
  }

  function histCaption(number, spec, meta) {
    const bw = formatNumberForInput(Number(meta.binWidth.toPrecision(3)));
    return (
      '图 ' + number + ' ' + spec.base + '的观测分布（直方图，n = ' + spec.values.length + '）。' +
      '柱高为频数，横轴为' + spec.base + unitPhrase(spec.unit) + '，组距 ' + bw + (spec.unit ? ' ' + spec.unit : '') + '。'
    );
  }

  /* ---------------- 从分析结果生成图表对象 ---------------- */

  function safeName(text) {
    return (String(text).replace(/[^\w\u4e00-\u9fff-]+/g, '_').replace(/^_+|_+$/g, '') || 'figure').slice(0, 80);
  }

  /**
   * 生成全部分析图表。
   * @param {object} dataset
   * @param {object} analysis ERW.stats.runAnalysis 的结果
   * @returns {Array} figures
   */
  function buildFigures(dataset, analysis) {
    const figures = [];
    const parse = ERW.data.parseNumber;
    analysis.valueCols.forEach((vc, vIndex) => {
      const col = dataset.columns.find((c) => c.name === vc.name);
      if (!col) return;
      if (analysis.groupCol) {
        const labels = analysis.groups.slice();
        const gcol = dataset.columns.find((c) => c.name === analysis.groupCol);
        const groups = labels.map((label) => {
          const values = [];
          if (gcol) {
            for (let i = 0; i < dataset.rowCount; i++) {
              const raw = gcol.values[i];
              const g = ERW.data.isBlank(raw) ? '（缺失）' : String(raw).trim();
              if (g !== label) continue;
              const v = parse(col.values[i]);
              if (!Number.isNaN(v)) values.push(v);
            }
          }
          return { label, values };
        });
        // 描述统计里存在的组才画（有有效观测）
        const visible = groups.filter((g) => g.values.length > 0);
        if (!visible.length) return;
        const spec = { variable: vc.name, base: vc.base, unit: vc.unit, groupCol: analysis.groupCol, groups: visible };
        figures.push({
          id: 'fig-' + (vIndex + 1) + '-' + safeName(vc.base),
          kind: 'box',
          number: figures.length + 1,
          variable: vc.name,
          base: vc.base,
          unit: vc.unit,
          groupCol: analysis.groupCol,
          groups: visible,
          width: WIDTH,
          height: HEIGHT,
          svg: boxChartSvg(spec),
          caption: boxCaption(figures.length + 1, spec),
          fileName: 'figures/' + safeName(vc.base) + '.png',
        });
      } else {
        const values = [];
        for (let i = 0; i < dataset.rowCount; i++) {
          const v = parse(col.values[i]);
          if (!Number.isNaN(v)) values.push(v);
        }
        if (!values.length) return;
        const spec = { variable: vc.name, base: vc.base, unit: vc.unit, values };
        const built = histogramSvg(spec);
        figures.push({
          id: 'fig-' + (vIndex + 1) + '-' + safeName(vc.base),
          kind: 'histogram',
          number: figures.length + 1,
          variable: vc.name,
          base: vc.base,
          unit: vc.unit,
          values,
          width: WIDTH,
          height: HEIGHT,
          svg: built.svg,
          caption: histCaption(figures.length + 1, spec, built),
          fileName: 'figures/' + safeName(vc.base) + '.png',
        });
      }
    });
    return figures;
  }

  /* ---------------- 导出 PNG ---------------- */

  function svgToPngBlob(svg, width, height, scale) {
    return new Promise((resolve, reject) => {
      const s = scale || 2;
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(width * s);
          canvas.height = Math.round(height * s);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('PNG 导出失败'));
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('图表渲染失败，无法导出 PNG'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  ERW.charts = {
    PALETTE,
    boxChartSvg,
    histogramSvg,
    buildFigures,
    boxCaption,
    histCaption,
    svgToPngBlob,
    niceTicks,
    safeName,
  };
})(typeof window !== 'undefined' ? window : globalThis);
