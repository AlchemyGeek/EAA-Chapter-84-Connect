import { describe, expect, it } from "vitest";
import { isStudentEligible, renewalFeeKind, resolveRenewalFee } from "./studentMembership";

const on = new Date(2026, 10, 23);

describe("student age rule", () => {
  it("allows an 18-year-old", () => expect(isStudentEligible("2008-01-01", on)).toBe(true));
  it("allows the day before the 19th birthday", () => expect(isStudentEligible("2007-11-24", on)).toBe(true));
  it("blocks on the 19th birthday", () => expect(isStudentEligible("2007-11-23", on)).toBe(false));
  it("blocks without a date of birth", () => expect(isStudentEligible("", on)).toBe(false));
});

describe("renewal fee by membership type", () => {
  it("students under 19 renew at the student fee", () =>
    expect(renewalFeeKind({ member_type: "Student", birth_date: "2010-05-01" }, on)).toBe("student"));
  it("students who turned 19 renew as regular", () =>
    expect(renewalFeeKind({ member_type: "Student", birth_date: "2005-05-01" }, on)).toBe("aged-out"));
  it("regular members keep the regular fee", () =>
    expect(renewalFeeKind({ member_type: "Regular", birth_date: "2010-05-01" }, on)).toBe("regular"));
});

describe("renewal price shared by member and officer screens", () => {
  const fees = [
    { name: "student-renewal", amount: 5 },
    { name: "Annual Membership Fee", amount: 20 },
    { name: "student-new-member", amount: 5 },
  ];
  const price = (m: { member_type: string | null; birth_date: string | null }) =>
    resolveRenewalFee(fees, m, on)?.amount;

  it("a student under 19 pays the student price", () =>
    expect(price({ member_type: "Student", birth_date: "2010-05-01" })).toBe(5));
  it("a student pays the regular price from the 19th birthday", () =>
    expect(price({ member_type: "Student", birth_date: "2007-11-23" })).toBe(20));
  it("a student with no birth date pays the regular price", () => {
    expect(renewalFeeKind({ member_type: "Student", birth_date: null }, on)).toBe("regular");
    expect(price({ member_type: "Student", birth_date: null })).toBe(20);
  });
  it("a regular member pays the regular price", () =>
    expect(price({ member_type: "Regular", birth_date: null })).toBe(20));
  it("never falls back to a student fee for a regular member", () =>
    expect(resolveRenewalFee([{ name: "student-renewal", amount: 5 }], { member_type: "Regular", birth_date: null }, on)).toBeUndefined());
});
