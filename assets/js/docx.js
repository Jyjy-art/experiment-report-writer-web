/*!
 * 实验报告助手 · docx.js
 * 零依赖导出：ZIP（存储式）、Word 文档（.docx，含标题样式、表格、PNG 图片、页脚页码）、Markdown。
 */
(function (root) {
  'use strict';
  const ERW = (root.ERW = root.ERW || {});
  const encoder = new TextEncoder();

  /* ---------------- CRC32 与 ZIP ---------------- */

  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(u8) {
    let c = 0xffffffff;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(date) {
    const d = date || new Date();
    const year = Math.max(1980, d.getFullYear());
    const time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | (Math.floor(d.getSeconds() / 2) & 31);
    const dateBits = (((year - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    return { time, date: dateBits };
  }

  function toU8(data) {
    if (typeof data === 'string') return encoder.encode(data);
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    return new Uint8Array(data);
  }

  /**
   * 用“存储”方式（不压缩）打包 ZIP，兼容 Windows 资源管理器、macOS 归档工具与 Office。
   * @param {Array<{name:string, data:Uint8Array|string}>} files
   * @returns {Uint8Array}
   */
  function zipStore(files, when) {
    const dt = dosDateTime(when || new Date());
    const chunks = [];
    const central = [];
    let offset = 0;
    for (const f of files) {
      const nameBytes = encoder.encode(f.name);
      const data = toU8(f.data);
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 文件名
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dt.time, true);
      lv.setUint16(12, dt.date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, data);

      const cen = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cen.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dt.time, true);
      cv.setUint16(14, dt.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cen.set(nameBytes, 46);
      central.push(cen);
      offset += local.length + data.length;
    }
    const centralSize = central.reduce((acc, c) => acc + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    chunks.push(...central, eocd);
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }

  /* ---------------- DOCX 构建 ---------------- */

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  const W_NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

  function textRuns(text, rPr) {
    const lines = String(text === null || text === undefined ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    let out = '';
    lines.forEach((line, i) => {
      const props = rPr ? '<w:rPr>' + rPr + '</w:rPr>' : '';
      if (i > 0) out += '<w:r>' + props + '<w:br/></w:r>';
      if (line !== '') out += '<w:r>' + props + '<w:t xml:space="preserve">' + esc(line) + '</w:t></w:r>';
    });
    return out || '<w:r><w:t xml:space="preserve"></w:t></w:r>';
  }

  function para(text, opts) {
    const o = opts || {};
    let pPr = '';
    if (o.style) pPr += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.keepNext) pPr += '<w:keepNext/>';
    if (o.rawPPr) pPr += o.rawPPr;
    if (o.spacing !== undefined) pPr += o.spacing;
    if (o.align) pPr += '<w:jc w:val="' + o.align + '"/>';
    return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + textRuns(text, o.rPr || '') + '</w:p>';
  }

  function coverXml(block) {
    let xml = '';
    xml += para(block.title || '实验报告', { style: 'Title' });
    const pairs = block.meta || [];
    const spacing = '<w:spacing w:before="40" w:after="40" w:line="300" w:lineRule="auto"/>';
    for (let i = 0; i < pairs.length; i += 2) {
      const chunk = pairs
        .slice(i, i + 2)
        .map((pair) => pair[0] + '：' + (pair[1] ? String(pair[1]) : '＿＿＿＿＿＿'))
        .join('　　');
      xml += para(chunk, { align: 'center', spacing, rPr: '<w:sz w:val="22"/><w:szCs w:val="22"/>' });
    }
    xml += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="2F6BFF"/></w:pBdr><w:spacing w:before="200" w:after="0"/></w:pPr></w:p>';
    xml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    return xml;
  }

  function keywordXml(text) {
    return (
      '<w:p><w:pPr><w:spacing w:after="160"/></w:pPr>' +
      '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="黑体"/><w:b/></w:rPr><w:t xml:space="preserve">关键词：</w:t></w:r>' +
      textRuns(text || '') +
      '</w:p>'
    );
  }

  function cellXml(text, width, align, bold, fill) {
    let tcPr = '<w:tcW w:w="' + width + '" w:type="dxa"/>';
    if (fill) tcPr += '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>';
    tcPr += '<w:vAlign w:val="center"/>';
    const jc = align === 'right' ? 'right' : align === 'center' ? 'center' : 'left';
    const rPr =
      '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="' + (bold ? '黑体' : '宋体') + '"/>' +
      (bold ? '<w:b/>' : '') +
      '<w:sz w:val="19"/><w:szCs w:val="19"/>';
    return (
      '<w:tc><w:tcPr>' + tcPr + '</w:tcPr>' +
      '<w:p><w:pPr><w:spacing w:before="30" w:after="30" w:line="280" w:lineRule="auto"/><w:jc w:val="' + jc + '"/></w:pPr>' +
      '<w:r><w:rPr>' + rPr + '</w:rPr><w:t xml:space="preserve">' + esc(text) + '</w:t></w:r></w:p></w:tc>'
    );
  }

  function tableXml(block) {
    const headers = (block.headers || []).map((h) => String(h));
    const rows = block.rows || [];
    const cols = headers.length || (rows[0] ? rows[0].length : 0);
    if (!cols) return '';
    const totalTw = 9060;
    const weights = [];
    for (let c = 0; c < cols; c++) {
      let w = String(headers[c] || '').length * 1.7 + 2;
      for (const r of rows) w = Math.max(w, String(r[c] === undefined ? '' : r[c]).length * 1.7 + 2);
      weights.push(Math.min(30, Math.max(6.5, w)));
    }
    const sum = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => Math.max(560, Math.round((totalTw * w) / sum)));
    const used = widths.reduce((a, b) => a + b, 0);
    widths[0] = Math.max(560, widths[0] + (totalTw - used));
    const border = (side, sz, color) => '<w:' + side + ' w:val="single" w:sz="' + sz + '" w:space="0" w:color="' + color + '"/>';
    let xml =
      '<w:tbl><w:tblPr><w:tblW w:w="' + totalTw + '" w:type="dxa"/><w:jc w:val="center"/>' +
      '<w:tblBorders>' +
      border('top', 8, '2F6BFF') + border('left', 4, 'C9D2E3') + border('bottom', 8, '2F6BFF') + border('right', 4, 'C9D2E3') +
      '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="D5DCE8"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D5DCE8"/>' +
      '</w:tblBorders>' +
      '<w:tblLayout w:type="fixed"/>' +
      '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="85" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar>' +
      '</w:tblPr><w:tblGrid>' +
      widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') +
      '</w:tblGrid>';
    xml += '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + headers.map((h, c) => cellXml(h, widths[c], 'center', true, 'EDF2FF')).join('') + '</w:tr>';
    rows.forEach((r) => {
      xml +=
        '<w:tr>' +
        Array.from({ length: cols }, (_, c) => {
          const align = block.align && block.align[c] ? block.align[c] : 'center';
          return cellXml(r[c] === undefined ? '' : r[c], widths[c], align, false, null);
        }).join('') +
        '</w:tr>';
    });
    xml += '</w:tbl>';
    return xml;
  }

  function figureXml(block, image, rId, docPrId) {
    const caption = block.caption || '';
    const capXml = '<w:p><w:pPr><w:pStyle w:val="Caption"/></w:pPr>' + textRuns(caption) + '</w:p>';
    if (!image || !image.png) return capXml;
    const cx = 5486400; // 15.24 cm
    const ratio = image.width && image.height ? image.height / image.width : 420 / 720;
    const cy = Math.round(cx * ratio);
    const drawing =
      '<w:p><w:pPr><w:keepNext/><w:spacing w:before="140" w:after="20" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>' +
      '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="' + docPrId + '" name="图片 ' + docPrId + '" descr="' + esc(caption) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic><pic:nvPicPr><pic:cNvPr id="' + docPrId + '" name="image' + docPrId + '.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
    return drawing + capXml;
  }

  function footerXml() {
    const rPr = '<w:rPr><w:color w:val="6B7486"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr>';
    const field = (instr, placeholder) =>
      '<w:r>' + rPr + '<w:fldChar w:fldCharType="begin"/></w:r>' +
      '<w:r>' + rPr + '<w:instrText xml:space="preserve"> ' + instr + ' </w:instrText></w:r>' +
      '<w:r>' + rPr + '<w:fldChar w:fldCharType="separate"/></w:r>' +
      '<w:r>' + rPr + '<w:t>' + placeholder + '</w:t></w:r>' +
      '<w:r>' + rPr + '<w:fldChar w:fldCharType="end"/></w:r>';
    return (
      XML_HEADER +
      '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
      '<w:r>' + rPr + '<w:t xml:space="preserve">第 </w:t></w:r>' + field('PAGE', '1') +
      '<w:r>' + rPr + '<w:t xml:space="preserve"> 页 / 共 </w:t></w:r>' + field('NUMPAGES', '1') +
      '<w:r>' + rPr + '<w:t xml:space="preserve"> 页</w:t></w:r>' +
      '</w:p></w:ftr>'
    );
  }

  function stylesXml() {
    return (
      XML_HEADER +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/>' +
      '<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/>' +
      '</w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:spacing w:before="360" w:after="240" w:line="320" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>' +
      '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="黑体"/><w:b/><w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="320" w:after="140" w:line="320" w:lineRule="auto"/><w:outlineLvl w:val="0"/></w:pPr>' +
      '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="黑体"/><w:b/><w:color w:val="16233A"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100" w:line="320" w:lineRule="auto"/><w:outlineLvl w:val="1"/></w:pPr>' +
      '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="黑体"/><w:b/><w:color w:val="1E2B45"/><w:sz w:val="27"/><w:szCs w:val="27"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
      '<w:pPr><w:spacing w:before="60" w:after="160" w:line="280" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>' +
      '<w:rPr><w:color w:val="3D4656"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr></w:style>' +
      '</w:styles>'
    );
  }

  function contentTypesXml(hasImages) {
    return (
      XML_HEADER +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '</Types>'
    );
  }

  /**
   * 生成 .docx 字节流。
   * @param {Array} blocks buildReportDocument 产出的块
   * @param {object} options { images: { [figureId]: {png: Uint8Array, width, height} }, title, createdAt }
   * @returns {Uint8Array}
   */
  function buildDocx(blocks, options) {
    const opts = options || {};
    const images = opts.images || {};
    const mediaFiles = [];
    const rels = [];
    let imageIndex = 0;
    let docPrId = 1;
    let body = '';

    blocks.forEach((b) => {
      if (b.type === 'cover') {
        body += coverXml(b);
      } else if (b.type === 'heading') {
        body += para(b.text, { style: b.level === 2 ? 'Heading2' : 'Heading1' });
      } else if (b.type === 'paragraph') {
        const rPr = b.small ? '<w:color w:val="525D70"/><w:sz w:val="19"/><w:szCs w:val="19"/>' : '';
        body += para(b.text, { rPr });
      } else if (b.type === 'keywords') {
        body += keywordXml(b.text);
      } else if (b.type === 'table') {
        body += para(b.caption || '', { style: 'Caption', keepNext: true });
        body += tableXml(b);
        body += '<w:p><w:pPr><w:spacing w:before="0" w:after="60" w:line="240" w:lineRule="auto"/></w:pPr></w:p>';
      } else if (b.type === 'figure') {
        const fig = b.figure || {};
        const img = images[fig.id || b.id];
        let rId = null;
        if (img && img.png) {
          imageIndex += 1;
          rId = 'rId' + (100 + imageIndex);
          const fileName = 'image' + imageIndex + '.png';
          mediaFiles.push({ name: 'word/media/' + fileName, data: img.png });
          rels.push(
            '<Relationship Id="' + rId + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + fileName + '"/>'
          );
        }
        body += figureXml(b, img, rId, docPrId++);
      }
    });

    body +=
      '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1247" w:right="1361" w:bottom="1247" w:left="1361" w:header="851" w:footer="737" w:gutter="0"/>' +
      '<w:cols w:space="425"/></w:sectPr>';

    const documentXml =
      XML_HEADER + '<w:document ' + W_NS + '><w:body>' + body + '</w:body></w:document>';

    const documentRels =
      XML_HEADER +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      rels.join('') +
      '</Relationships>';

    const rootRels =
      XML_HEADER +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '</Relationships>';

    const nowIso = (opts.createdAt || new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const coreXml =
      XML_HEADER +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc(opts.title || '实验报告') + '</dc:title>' +
      '<dc:creator>实验报告助手</dc:creator>' +
      '<cp:lastModifiedBy>实验报告助手</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:modified>' +
      '</cp:coreProperties>';

    const files = [
      { name: '[Content_Types].xml', data: contentTypesXml(mediaFiles.length > 0) },
      { name: '_rels/.rels', data: rootRels },
      { name: 'docProps/core.xml', data: coreXml },
      { name: 'word/document.xml', data: documentXml },
      { name: 'word/styles.xml', data: stylesXml() },
      { name: 'word/footer1.xml', data: footerXml() },
      { name: 'word/_rels/document.xml.rels', data: documentRels },
    ].concat(mediaFiles);

    return zipStore(files, opts.createdAt || new Date());
  }

  /* ---------------- Markdown ---------------- */

  function mdCell(s) {
    return String(s === null || s === undefined ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  }

  function buildMarkdown(blocks) {
    const out = [];
    const push = (line) => out.push(line);
    blocks.forEach((b) => {
      if (b.type === 'cover') {
        push('# ' + (b.title || '实验报告'));
        push('');
        (b.meta || []).forEach((pair) => {
          push('**' + pair[0] + '：** ' + (pair[1] ? pair[1] : '＿＿＿＿＿＿') + '  ');
        });
        push('');
      } else if (b.type === 'heading') {
        push((b.level === 2 ? '### ' : '## ') + b.text);
        push('');
      } else if (b.type === 'paragraph') {
        push(b.text || '');
        push('');
      } else if (b.type === 'keywords') {
        push('**关键词：** ' + (b.text || ''));
        push('');
      } else if (b.type === 'table') {
        push('**' + (b.caption || '') + '**');
        push('');
        const headers = b.headers || [];
        const rows = b.rows || [];
        const cols = headers.length;
        push('| ' + headers.map(mdCell).join(' | ') + ' |');
        push(
          '| ' +
            Array.from({ length: cols }, (_, i) => {
              const a = b.align && b.align[i] === 'right' ? 'right' : 'left';
              return a === 'right' ? '---:' : ':---';
            }).join(' | ') +
            ' |'
        );
        rows.forEach((r) => push('| ' + Array.from({ length: cols }, (_, i) => mdCell(r[i] === undefined ? '' : r[i])).join(' | ') + ' |'));
        push('');
      } else if (b.type === 'figure') {
        const fig = b.figure || {};
        push('![' + (fig.kind === 'histogram' ? fig.base + ' 分布直方图' : fig.base + ' 分布箱线图') + '](' + (fig.fileName || 'figures/figure.png') + ')');
        push('');
        push('*' + (b.caption || '') + '*');
        push('');
      }
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  ERW.docx = {
    crc32,
    zipStore,
    buildDocx,
    buildMarkdown,
  };
})(typeof window !== 'undefined' ? window : globalThis);
