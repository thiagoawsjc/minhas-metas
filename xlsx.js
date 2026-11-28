// Leitura e escrita mínima de .xlsx (sem bibliotecas). Mesmo formato do app Android.
'use strict';
const XLSX = (() => {
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ZIP sem compressão (STORE)
  function zip(files) {
    const parts = []; const central = []; let offset = 0;
    for (const [name, data] of files) {
      const nb = enc.encode(name); const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nb, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nb);
      offset += 30 + nb.length + data.length;
    }
    const csize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  async function inflateRaw(data) {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Blob([data]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }

  async function unzip(buf) {
    const b = new Uint8Array(buf); const dv = new DataView(buf);
    let e = b.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Arquivo não é uma planilha .xlsx');
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const files = {};
    for (let i = 0; i < count; i++) {
      const method = dv.getUint16(p + 10, true); const csz = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      const lo = dv.getUint32(p + 42, true); const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/\.(xml|rels)$/.test(name)) continue;
      const lnl = dv.getUint16(lo + 26, true), lxl = dv.getUint16(lo + 28, true);
      const raw = b.subarray(lo + 30 + lnl + lxl, lo + 30 + lnl + lxl + csz);
      files[name.replace(/^\//, '')] = dec.decode(method === 0 ? raw : await inflateRaw(raw));
    }
    return files;
  }

  const colName = (i) => { let n = i + 1, s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  const colIndex = (ref) => { let n = 0; for (const ch of ref) { if (/[A-Za-z]/.test(ch)) n = n * 26 + (ch.toUpperCase().charCodeAt(0) - 64); else break; } return n - 1; };

  function write(sheets, widths = []) {
    const files = [];
    const put = (n, s) => files.push([n, enc.encode(s)]);
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    put('[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>');
    put('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    put('xl/workbook.xml', H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map(([n], i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>');
    put('xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    put('xl/styles.xml', H + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    sheets.forEach(([, rows], si) => {
      let x = H + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
      if (widths.length) x += '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';
      x += '<sheetData>';
      rows.forEach((row, ri) => {
        x += `<row r="${ri + 1}">`;
        row.forEach((v, ci) => {
          const ref = colName(ci) + (ri + 1);
          if (v == null) return;
          if (typeof v === 'number') x += `<c r="${ref}" s="2"><v>${v}</v></c>`;
          else x += `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        });
        x += '</row>';
      });
      put(`xl/worksheets/sheet${si + 1}.xml`, x + '</sheetData></worksheet>');
    });
    return zip(files);
  }

  const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const byLocal = (doc, name) => Array.from(doc.getElementsByTagName('*')).filter((e) => e.localName === name);

  async function sheetNames(buf) {
    const files = await unzip(buf);
    if (!files['xl/workbook.xml']) return [];
    return byLocal(parseXml(files['xl/workbook.xml']), 'sheet').map((s) => s.getAttribute('name') || '');
  }
  async function read(buf, preferSheet) {
    const files = await unzip(buf);
    if (!files['xl/workbook.xml']) throw new Error('Arquivo não é uma planilha .xlsx');
    const shared = files['xl/sharedStrings.xml'] ? byLocal(parseXml(files['xl/sharedStrings.xml']), 'si').map((si) => byLocal(si, 't').map((t) => t.textContent).join('')) : [];
    const sheets = byLocal(parseXml(files['xl/workbook.xml']), 'sheet').map((s) => ({ name: s.getAttribute('name') || '', rid: Array.from(s.attributes).find((a) => a.name.endsWith(':id'))?.value }));
    const targets = {};
    if (files['xl/_rels/workbook.xml.rels']) byLocal(parseXml(files['xl/_rels/workbook.xml.rels']), 'Relationship').forEach((r) => { const t = r.getAttribute('Target'); targets[r.getAttribute('Id')] = t.startsWith('/') ? t.slice(1) : 'xl/' + t; });
    const chosen = sheets.find((s) => preferSheet && s.name.toLowerCase() === preferSheet.toLowerCase()) || sheets[0];
    const path = (chosen && targets[chosen.rid]) || Object.keys(files).filter((k) => k.startsWith('xl/worksheets/')).sort()[0];
    if (!path || !files[path]) throw new Error('Aba não encontrada');
    const rows = [];
    byLocal(parseXml(files[path]), 'row').forEach((r, idx) => {
      const ri = (parseInt(r.getAttribute('r')) || idx + 1) - 1; const row = [];
      let next = 0;
      byLocal(r, 'c').forEach((c) => {
        const ref = c.getAttribute('r'); const ci = ref ? colIndex(ref) : next; next = ci + 1;
        const t = c.getAttribute('t');
        const v = byLocal(c, 'v')[0]?.textContent; const is = byLocal(c, 't').map((x) => x.textContent).join('');
        let val = null;
        if (t === 's') val = shared[parseInt(v)] ?? null;
        else if (t === 'inlineStr') val = is;
        else if (t === 'str' || t === 'b') val = v ?? null;
        else if (v != null && v !== '') val = isNaN(Number(v)) ? v : Number(v);
        row[ci] = val;
      });
      rows[ri] = row;
    });
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    return rows;
  }

  return { write, read, sheetNames };
})();
