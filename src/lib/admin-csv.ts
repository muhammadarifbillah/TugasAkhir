export type CsvCell = string | number | null | undefined;

/**
 * Spreadsheet apps run cells that start with `=` `+` `-` `@` as formulas, so a
 * value coming from user input is prefixed with an apostrophe.
 */
function csvCell(value: CsvCell): string {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: CsvCell[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
