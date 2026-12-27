import { MODULES, type Module, type OrgSettings, type OrgType, type Terms } from "./types";

interface Preset { label: string; hint: string; terms: Terms; units: string[]; modules: Module[] }

const all = [...MODULES];

export const PRESETS: Record<OrgType, Preset> = {
  college: {
    label: "College or university",
    hint: "Batches, departments, registration numbers",
    terms: { member: "alum", members: "alumni", cohort: "Batch", unit: "Department", memberId: "Registration number" },
    units: ["Computer Science", "Commerce", "Mechanical Engineering", "Management", "Arts & Humanities"],
    modules: all,
  },
  department: {
    label: "Single department",
    hint: "One department, split by programme",
    terms: { member: "alum", members: "alumni", cohort: "Batch", unit: "Programme", memberId: "Registration number" },
    units: ["Undergraduate", "Postgraduate", "Doctoral"],
    modules: all.filter((m) => m !== "giving" && m !== "businesses"),
  },
  school: {
    label: "School",
    hint: "Leaving years and houses",
    terms: { member: "alum", members: "alumni", cohort: "Class of", unit: "House", memberId: "Admission number" },
    units: ["Red", "Blue", "Green", "Yellow"],
    modules: all.filter((m) => m !== "jobs"),
  },
  company: {
    label: "Company",
    hint: "Former employees, teams, rehires",
    terms: { member: "alum", members: "alumni", cohort: "Left in", unit: "Team", memberId: "Employee ID" },
    units: ["Engineering", "Sales", "Operations", "Finance", "People"],
    modules: all.filter((m) => m !== "giving"),
  },
  association: {
    label: "Association or non-profit",
    hint: "Members, chapters, contributions",
    terms: { member: "member", members: "members", cohort: "Joined in", unit: "Chapter", memberId: "Membership number" },
    units: ["North", "South", "East", "West"],
    modules: all,
  },
};

export function defaultSettings(type: OrgType, name: string): OrgSettings {
  const p = PRESETS[type];
  return {
    name,
    type,
    tagline: "Stay close to the people you started with.",
    about: "",
    logo: null,
    accent: "#0f6b54",
    website: "",
    contactEmail: "",
    terms: p.terms,
    units: p.units,
    modules: p.modules,
    registration: "approval",
    currency: "INR",
  };
}
