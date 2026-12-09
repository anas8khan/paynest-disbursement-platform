import { zipSync, strToU8 } from "fflate";
import { fmtDate, fmtDateTime, num } from "./format";

// Columns: { label, get(row) -> raw value, format?: "inr" | "num" | "date" | "datetime" }
const raw = (col, row) => {
  const v = col.get(row);
  return v === undefined || v === null ? "" : v;
};

const text = (col, row, currency = "₹") => {
  const v = raw(col, row);
  if (v === "") return "";
  if (col.format === "inr") return `${currency}${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (col.format === "num") return num(v);
  if (col.format === "date") return fmtDate(v);
  if (col.format === "datetime") return fmtDateTime(v);
  return String(v);
};

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCSV(columns, rows, filename) {
  const esc = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const value = (c, r) => {
    const v = raw(c, r);
    if (v === "") return "";
    if (c.format === "date" || c.format === "datetime") return text(c, r);
    return String(v);
  };
  const lines = [columns.map((c) => esc(c.label)).join(","), ...rows.map((r) => columns.map((c) => esc(value(c, r))).join(","))];
  download(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
}

// Minimal, dependency-light .xlsx writer (Office Open XML zipped with fflate).
export function exportExcel(columns, rows, filename, sheetName = "Report") {
  const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const colRef = (i) => {
    let s = "";
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  };
  const cell = (ref, c, r, header) => {
    if (header) return `<c r="${ref}" t="inlineStr" s="1"><is><t>${xml(c.label)}</t></is></c>`;
    const v = raw(c, r);
    if (v === "") return `<c r="${ref}"/>`;
    if ((c.format === "inr" || c.format === "num") && !Number.isNaN(Number(v))) return `<c r="${ref}" s="${c.format === "inr" ? 2 : 0}"><v>${Number(v)}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(text(c, r))}</t></is></c>`;
  };
  const rowsXml = [
    `<row r="1">${columns.map((c, i) => cell(`${colRef(i)}1`, c, null, true)).join("")}</row>`,
    ...rows.map((r, ri) => `<row r="${ri + 2}">${columns.map((c, i) => cell(`${colRef(i)}${ri + 2}`, c, r)).join("")}</row>`),
  ].join("");
  const widths = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(45, Math.max(12, c.label.length + 4))}" customWidth="1"/>`).join("");
  const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${rowsXml}</sheetData></worksheet>`,
  };
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
  download(new Blob([zipped], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${filename}.xlsx`);
}

// PDF via jsPDF (loaded on demand to keep the initial bundle small). The built-in PDF fonts have no ₹ glyph, so "Rs." is used.
export async function exportPDF(columns, rows, filename, title, subtitle = "") {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: columns.length > 6 ? "landscape" : "portrait", unit: "pt", format: "a4" });
  doc.setFontSize(15);
  doc.setTextColor(14, 22, 48);
  doc.text(`PayNest – ${title}`, 40, 44);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text([subtitle, `Generated ${fmtDateTime(new Date())} · Prototype with demo data`].filter(Boolean), 40, 62);
  autoTable(doc, {
    startY: subtitle ? 84 : 74,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => text(c, r, "Rs. "))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [67, 56, 202] },
    alternateRowStyles: { fillColor: [245, 246, 252] },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, c.format === "inr" || c.format === "num" ? { halign: "right" } : {}])),
  });
  doc.save(`${filename}.pdf`);
}
