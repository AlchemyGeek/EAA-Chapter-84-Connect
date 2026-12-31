import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { exportChapterBackupToExcel } from "./export";

vi.mock("xlsx", async (original) => ({
  ...await original<typeof import("xlsx")>(),
  writeFile: vi.fn(),
}));

describe("chapter Renting export", () => {
  it("exports checked and unchecked Renting in ChapterData without adding an EAA field", () => {
    const members = [{ key_id: 1, aircraft_owned: null }, { key_id: 2, aircraft_owned: "Cessna" }];
    exportChapterBackupToExcel({ members, chapterData: [{ key_id: 1, renting: true }, { key_id: 2, renting: false }], hangarTalkSubscriptions: [], hangarTalkMemberTags: [] });
    const workbook = vi.mocked(XLSX.writeFile).mock.calls[0][0];
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.ChapterData)).toEqual([{ key_id: 1, renting: true }, { key_id: 2, renting: false }]);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.Members, { defval: null })).toEqual(members);
  });
});