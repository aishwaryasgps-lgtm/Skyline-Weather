import PDFDocument from 'pdfkit';

const csvCell = (v) => {
  let s = v == null ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const xmlEsc = (v) => String(v ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const latin = (s) => String(s ?? '').replace(/[^\x20-\xFF]/g, '?');

export function toJSON(records) {
  return JSON.stringify({ generatedAt: new Date().toISOString(), count: records.length, records }, null, 2);
}

export function toCSV(records) {
  const head = ['record_id', 'location', 'country', 'latitude', 'longitude', 'range_start', 'range_end', 'notes', 'date', 'temp_max_c', 'temp_min_c', 'temp_mean_c', 'precipitation_mm', 'condition', 'data_kind'];
  const lines = [head.join(',')];
  for (const r of records) {
    for (const d of r.days) {
      lines.push([r.id, r.locationName, r.country, r.latitude, r.longitude, r.startDate, r.endDate, r.notes, d.date, d.tempMax, d.tempMin, d.tempMean, d.precipitation, d.condition, d.kind].map(csvCell).join(','));
    }
  }
  return lines.join('\r\n');
}

export function toXML(records) {
  const body = records.map((r) => `  <record id="${r.id}">
    <location>${xmlEsc(r.locationName)}</location>
    <country>${xmlEsc(r.country)}</country>
    <coordinates latitude="${r.latitude}" longitude="${r.longitude}"/>
    <range start="${r.startDate}" end="${r.endDate}"/>
    <notes>${xmlEsc(r.notes)}</notes>
    <days>
${r.days.map((d) => `      <day date="${d.date}" max="${d.tempMax ?? ''}" min="${d.tempMin ?? ''}" mean="${d.tempMean ?? ''}" precipitationMm="${d.precipitation ?? ''}" condition="${xmlEsc(d.condition)}" kind="${d.kind}"/>`).join('\n')}
    </days>
  </record>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<weatherRecords generatedAt="${new Date().toISOString()}" count="${records.length}">\n${body}\n</weatherRecords>\n`;
}

export function toMarkdown(records) {
  const out = [`# Skyline weather export\n`, `_Generated ${new Date().toISOString()} · ${records.length} record(s) · temperatures in °C_\n`];
  for (const r of records) {
    out.push(`## ${r.locationName}${r.country ? `, ${r.country}` : ''}`, `${r.startDate} → ${r.endDate} · (${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)})`);
    if (r.notes) out.push(`\n> ${r.notes.replace(/\n/g, ' ')}`);
    out.push('', '| Date | Max | Min | Mean | Precip (mm) | Condition |', '|---|---:|---:|---:|---:|---|');
    for (const d of r.days) out.push(`| ${d.date} | ${d.tempMax ?? '–'} | ${d.tempMin ?? '–'} | ${d.tempMean ?? '–'} | ${d.precipitation ?? '–'} | ${d.condition} |`);
    out.push('');
  }
  return out.join('\n');
}

export function toPDF(records, stream) {
  const doc = new PDFDocument({ margin: 48, size: 'A4', info: { Title: 'Skyline weather export' } });
  doc.pipe(stream);
  doc.fontSize(20).text('Skyline weather export');
  doc.fontSize(9).fillColor('#666').text(`Generated ${new Date().toISOString()} · ${records.length} record(s) · temperatures in °C`).moveDown();
  const cols = [48, 130, 190, 250, 320, 400];
  for (const r of records) {
    if (doc.y > 680) doc.addPage();
    doc.fillColor('#000').fontSize(14).text(latin(`${r.locationName}${r.country ? `, ${r.country}` : ''}`));
    doc.fontSize(9).fillColor('#444').text(`${r.startDate} to ${r.endDate}   (${r.latitude.toFixed(3)}, ${r.longitude.toFixed(3)})`);
    if (r.notes) doc.text(latin(`Notes: ${r.notes}`));
    doc.moveDown(0.4);
    const row = (cells, bold) => {
      if (doc.y > 770) doc.addPage();
      const y = doc.y;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor('#000');
      cells.forEach((c, i) => doc.text(latin(c), cols[i], y, { width: i === 5 ? 140 : 56, lineBreak: false }));
      doc.y = y + 13; doc.x = 48;
    };
    row(['Date', 'Max', 'Min', 'Mean', 'Precip mm', 'Condition'], true);
    r.days.forEach((d) => row([d.date, d.tempMax ?? '-', d.tempMin ?? '-', d.tempMean ?? '-', d.precipitation ?? '-', d.condition]));
    doc.moveDown();
  }
  doc.end();
}

export const EXPORTERS = {
  json: { mime: 'application/json', ext: 'json', render: toJSON },
  csv: { mime: 'text/csv; charset=utf-8', ext: 'csv', render: toCSV },
  xml: { mime: 'application/xml', ext: 'xml', render: toXML },
  md: { mime: 'text/markdown; charset=utf-8', ext: 'md', render: toMarkdown },
  pdf: { mime: 'application/pdf', ext: 'pdf', stream: toPDF },
};
