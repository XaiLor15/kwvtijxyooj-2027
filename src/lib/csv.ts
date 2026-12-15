// CSV export shared by every page. Adds a UTF-8 BOM so Excel shows Lao text
// correctly, quotes every cell, and neutralises spreadsheet formulas
// (a cell starting with = + - @ is prefixed with ') so an exported name such
// as "=HYPERLINK(...)" cannot run when the file is opened.

export type CsvRow = Record<string, string | number | boolean | null | undefined>;

function cell(value: CsvRow[string]): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(rows: CsvRow[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.map(cell).join(","),
    ...rows.map((r) => headers.map((h) => cell(r[h])).join(",")),
  ].join("\r\n");
}

/** Builds the CSV and makes the browser download it. Returns false when there is nothing to export. */
export function downloadCsv(filename: string, rows: CsvRow[]): boolean {
  if (!rows.length) return false;
  const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
