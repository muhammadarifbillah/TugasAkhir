import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/admin-csv";

describe("admin csv", () => {
  it("quotes separators, quotes and newlines", () => {
    expect(toCsv([["a,b", 'say "hi"', "line\nbreak", 4, null]])).toBe(
      '"a,b","say ""hi""","line\nbreak",4,',
    );
  });

  it("defuses spreadsheet formulas in text cells", () => {
    expect(toCsv([["=1+1", "+cmd", "-2", "@x"]])).toBe("'=1+1,'+cmd,'-2,'@x");
  });
});
