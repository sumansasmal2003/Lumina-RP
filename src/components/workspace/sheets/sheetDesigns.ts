import { CellStyle, SheetTab } from "@/types/workspace";

export interface SheetTheme {
  id: string;
  name: string;
  category: "Minimal" | "Corporate" | "Finance" | "Modern";
  headerBg: string;
  headerText: string;
  headerBorder: string;
  bandEvenBg: string;
  bandOddBg: string;
  totalBg: string;
  totalText: string;
  accent: string;
  gridColor: string;
}

export const SHEET_THEMES: SheetTheme[] = [
  {
    id: "classic",
    name: "Classic Clean",
    category: "Minimal",
    headerBg: "#F8FAFC",
    headerText: "#0F172A",
    headerBorder: "#CBD5E1",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#F8FAFC",
    totalBg: "#F1F5F9",
    totalText: "#0F172A",
    accent: "#2563EB",
    gridColor: "#E2E8F0",
  },
  {
    id: "ocean",
    name: "Ocean Blue",
    category: "Corporate",
    headerBg: "#1D4ED8",
    headerText: "#FFFFFF",
    headerBorder: "#1E40AF",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#EFF6FF",
    totalBg: "#DBEAFE",
    totalText: "#1E3A8A",
    accent: "#2563EB",
    gridColor: "#DBEAFE",
  },
  {
    id: "emerald",
    name: "Emerald Ledger",
    category: "Finance",
    headerBg: "#047857",
    headerText: "#FFFFFF",
    headerBorder: "#065F46",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#ECFDF5",
    totalBg: "#D1FAE5",
    totalText: "#064E3B",
    accent: "#059669",
    gridColor: "#D1FAE5",
  },
  {
    id: "executive",
    name: "Executive Slate",
    category: "Corporate",
    headerBg: "#0F172A",
    headerText: "#FFFFFF",
    headerBorder: "#020617",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#F8FAFC",
    totalBg: "#E2E8F0",
    totalText: "#0F172A",
    accent: "#334155",
    gridColor: "#E2E8F0",
  },
  {
    id: "indigo",
    name: "Royal Indigo",
    category: "Modern",
    headerBg: "#4338CA",
    headerText: "#FFFFFF",
    headerBorder: "#3730A3",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#EEF2FF",
    totalBg: "#E0E7FF",
    totalText: "#312E81",
    accent: "#4F46E5",
    gridColor: "#E0E7FF",
  },
  {
    id: "teal",
    name: "Nordic Teal",
    category: "Modern",
    headerBg: "#0F766E",
    headerText: "#FFFFFF",
    headerBorder: "#115E59",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#F0FDFA",
    totalBg: "#CCFBF1",
    totalText: "#134E4A",
    accent: "#0D9488",
    gridColor: "#CCFBF1",
  },
  {
    id: "amber",
    name: "Amber Accounting",
    category: "Finance",
    headerBg: "#B45309",
    headerText: "#FFFFFF",
    headerBorder: "#92400E",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#FFFBEB",
    totalBg: "#FEF3C7",
    totalText: "#78350F",
    accent: "#D97706",
    gridColor: "#FDE68A",
  },
  {
    id: "rose",
    name: "Rose Editorial",
    category: "Modern",
    headerBg: "#BE123C",
    headerText: "#FFFFFF",
    headerBorder: "#9F1239",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#FFF1F2",
    totalBg: "#FFE4E6",
    totalText: "#881337",
    accent: "#E11D48",
    gridColor: "#FECDD3",
  },
  {
    id: "violet",
    name: "Soft Violet",
    category: "Modern",
    headerBg: "#6D28D9",
    headerText: "#FFFFFF",
    headerBorder: "#5B21B6",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#F5F3FF",
    totalBg: "#EDE9FE",
    totalText: "#4C1D95",
    accent: "#7C3AED",
    gridColor: "#DDD6FE",
  },
  {
    id: "swiss",
    name: "Swiss Minimal",
    category: "Minimal",
    headerBg: "#FFFFFF",
    headerText: "#0F172A",
    headerBorder: "#0F172A",
    bandEvenBg: "#FFFFFF",
    bandOddBg: "#FAFAFA",
    totalBg: "#F4F4F5",
    totalText: "#09090B",
    accent: "#18181B",
    gridColor: "#E4E4E7",
  },
];

export function getSheetTheme(themeId?: string): SheetTheme {
  return SHEET_THEMES.find((t) => t.id === themeId) ?? SHEET_THEMES[0];
}

export interface SheetTemplate {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  themeId: string;
  buildTab: () => Omit<SheetTab, "id">;
}

export const SHEET_TEMPLATES: SheetTemplate[] = [
  {
    id: "monthly-budget",
    name: "Monthly Finance Budget",
    tagline: "Planned vs Actual spending with variance & status formulas",
    badge: "Finance",
    themeId: "emerald",
    buildTab: () => ({
      name: "Budget",
      themeId: "emerald",
      bandedRows: true,
      showGridlines: true,
      highlightTotalRow: true,
      freezeHeader: true,
      rowCount: 35,
      colCount: 12,
      colWidths: { A: 200, B: 130, C: 130, D: 130, E: 130, F: 140 },
      cells: {
        A1: "Expense Category",
        B1: "Department",
        C1: "Planned",
        D1: "Actual",
        E1: "Variance",
        F1: "Status",
        A2: "Cloud & Servers",
        B2: "Engineering",
        C2: "25000",
        D2: "22400",
        E2: "=C2-D2",
        F2: '=IF(E2>=0,"Under Budget","Over Budget")',
        A3: "SaaS & Licenses",
        B3: "Operations",
        C3: "12000",
        D3: "13500",
        E3: "=C3-D3",
        F3: '=IF(E3>=0,"Under Budget","Over Budget")',
        A4: "Digital Marketing",
        B4: "Growth",
        C4: "30000",
        D4: "27800",
        E4: "=C4-D4",
        F4: '=IF(E4>=0,"Under Budget","Over Budget")',
        A5: "Team Events",
        B5: "HR",
        C5: "8000",
        D5: "7500",
        E5: "=C5-D5",
        F5: '=IF(E5>=0,"Under Budget","Over Budget")',
        A6: "Office Utilities",
        B6: "Admin",
        C6: "9500",
        D6: "9200",
        E6: "=C6-D6",
        F6: '=IF(E6>=0,"Under Budget","Over Budget")',
        A7: "Total",
        C7: "=SUM(C2:C6)",
        D7: "=SUM(D2:D6)",
        E7: "=SUM(E2:E6)",
        F7: '=IF(E7>=0,"On Track","Review")',
      },
      styles: {
        C2: { format: "currency_inr" }, D2: { format: "currency_inr" }, E2: { format: "currency_inr" },
        C3: { format: "currency_inr" }, D3: { format: "currency_inr" }, E3: { format: "currency_inr" },
        C4: { format: "currency_inr" }, D4: { format: "currency_inr" }, E4: { format: "currency_inr" },
        C5: { format: "currency_inr" }, D5: { format: "currency_inr" }, E5: { format: "currency_inr" },
        C6: { format: "currency_inr" }, D6: { format: "currency_inr" }, E6: { format: "currency_inr" },
        A7: { bold: true, borderTop: "2px solid #047857" },
        B7: { borderTop: "2px solid #047857" },
        C7: { bold: true, format: "currency_inr", borderTop: "2px solid #047857" },
        D7: { bold: true, format: "currency_inr", borderTop: "2px solid #047857" },
        E7: { bold: true, format: "currency_inr", borderTop: "2px solid #047857" },
        F7: { bold: true, borderTop: "2px solid #047857", align: "center" },
        F2: { align: "center", color: "#047857", bold: true },
        F3: { align: "center", color: "#DC2626", bold: true },
        F4: { align: "center", color: "#047857", bold: true },
        F5: { align: "center", color: "#047857", bold: true },
        F6: { align: "center", color: "#047857", bold: true },
      },
    }),
  },
  {
    id: "client-invoice",
    name: "Executive Client Invoice",
    tagline: "Itemized billing table with automatic GST (18%) & grand total",
    badge: "Billing",
    themeId: "executive",
    buildTab: () => ({
      name: "Invoice",
      themeId: "executive",
      bandedRows: true,
      showGridlines: false,
      highlightTotalRow: true,
      freezeHeader: true,
      rowCount: 30,
      colCount: 10,
      colWidths: { A: 260, B: 110, C: 130, D: 140, E: 140 },
      cells: {
        A1: "Deliverable / Service",
        B1: "Qty",
        C1: "Unit Rate",
        D1: "GST (18%)",
        E1: "Line Total",
        A2: "UI/UX Design System",
        B2: "1",
        C2: "35000",
        D2: "=B2*C2*0.18",
        E2: "=B2*C2+D2",
        A3: "Full-Stack Web Development",
        B3: "1",
        C3: "65000",
        D3: "=B3*C3*0.18",
        E3: "=B3*C3+D3",
        A4: "Cloud Deployment & CI/CD",
        B4: "2",
        C4: "8500",
        D4: "=B4*C4*0.18",
        E4: "=B4*C4+D4",
        A5: "Subtotal",
        C5: "=SUM(C2:C4)",
        D5: "=SUM(D2:D4)",
        E5: "=SUM(E2:E4)",
        A6: "Grand Total Payable",
        E6: "=E5",
      },
      styles: {
        B2: { align: "center" }, B3: { align: "center" }, B4: { align: "center" },
        C2: { format: "currency_inr" }, D2: { format: "currency_inr" }, E2: { format: "currency_inr", bold: true },
        C3: { format: "currency_inr" }, D3: { format: "currency_inr" }, E3: { format: "currency_inr", bold: true },
        C4: { format: "currency_inr" }, D4: { format: "currency_inr" }, E4: { format: "currency_inr", bold: true },
        A5: { bold: true, borderTop: "1px solid #94A3B8" },
        B5: { borderTop: "1px solid #94A3B8" },
        C5: { bold: true, format: "currency_inr", borderTop: "1px solid #94A3B8" },
        D5: { bold: true, format: "currency_inr", borderTop: "1px solid #94A3B8" },
        E5: { bold: true, format: "currency_inr", borderTop: "1px solid #94A3B8" },
        A6: { bold: true, fontSize: 14, borderTop: "2px solid #0F172A", borderBottom: "3px double #0F172A" },
        B6: { borderTop: "2px solid #0F172A", borderBottom: "3px double #0F172A" },
        C6: { borderTop: "2px solid #0F172A", borderBottom: "3px double #0F172A" },
        D6: { borderTop: "2px solid #0F172A", borderBottom: "3px double #0F172A" },
        E6: { bold: true, fontSize: 14, format: "currency_inr", borderTop: "2px solid #0F172A", borderBottom: "3px double #0F172A" },
      },
    }),
  },
  {
    id: "sales-kpi",
    name: "Quarterly Sales Dashboard",
    tagline: "Q1–Q4 performance tracker with Totals, Averages & Goal flags",
    badge: "Analytics",
    themeId: "ocean",
    buildTab: () => ({
      name: "Sales KPI",
      themeId: "ocean",
      bandedRows: true,
      showGridlines: true,
      highlightTotalRow: true,
      freezeHeader: true,
      rowCount: 35,
      colCount: 12,
      colWidths: { A: 180, B: 110, C: 110, D: 110, E: 110, F: 125, G: 120, H: 120 },
      cells: {
        A1: "Region / Channel",
        B1: "Q1",
        C1: "Q2",
        D1: "Q3",
        E1: "Q4",
        F1: "Annual Total",
        G1: "Quarterly Avg",
        H1: "Target (4L)",
        A2: "Enterprise Web",
        B2: "95000", C2: "112000", D2: "128000", E2: "145000",
        F2: "=SUM(B2:E2)", G2: "=AVERAGE(B2:E2)", H2: '=IF(F2>=400000,"Achieved","Below")',
        A3: "Direct Inbound",
        B3: "74000", C3: "88000", D3: "92000", E3: "105000",
        F3: "=SUM(B3:E3)", G3: "=AVERAGE(B3:E3)", H3: '=IF(F3>=400000,"Achieved","Below")',
        A4: "Partner Network",
        B4: "110000", C4: "104000", D4: "121000", E4: "139000",
        F4: "=SUM(B4:E4)", G4: "=AVERAGE(B4:E4)", H4: '=IF(F4>=400000,"Achieved","Below")',
        A5: "Total Revenue",
        B5: "=SUM(B2:B4)", C5: "=SUM(C2:C4)", D5: "=SUM(D2:D4)", E5: "=SUM(E2:E4)",
        F5: "=SUM(F2:F4)", G5: "=AVERAGE(G2:G4)", H5: "Summary",
      },
      styles: {
        B2: { format: "currency_inr" }, C2: { format: "currency_inr" }, D2: { format: "currency_inr" }, E2: { format: "currency_inr" }, F2: { format: "currency_inr", bold: true }, G2: { format: "currency_inr" }, H2: { align: "center", bold: true, color: "#059669" },
        B3: { format: "currency_inr" }, C3: { format: "currency_inr" }, D3: { format: "currency_inr" }, E3: { format: "currency_inr" }, F3: { format: "currency_inr", bold: true }, G3: { format: "currency_inr" }, H3: { align: "center", bold: true, color: "#D97706" },
        B4: { format: "currency_inr" }, C4: { format: "currency_inr" }, D4: { format: "currency_inr" }, E4: { format: "currency_inr" }, F4: { format: "currency_inr", bold: true }, G4: { format: "currency_inr" }, H4: { align: "center", bold: true, color: "#059669" },
        A5: { bold: true }, B5: { bold: true, format: "currency_inr" }, C5: { bold: true, format: "currency_inr" }, D5: { bold: true, format: "currency_inr" }, E5: { bold: true, format: "currency_inr" }, F5: { bold: true, format: "currency_inr" }, G5: { bold: true, format: "currency_inr" }, H5: { align: "center", bold: true },
      },
    }),
  },
  {
    id: "project-tracker",
    name: "Sprint & Project Roadmap",
    tagline: "Deliverables, owners, priority tags & completion tracking",
    badge: "Operations",
    themeId: "indigo",
    buildTab: () => ({
      name: "Roadmap",
      themeId: "indigo",
      bandedRows: true,
      showGridlines: true,
      highlightTotalRow: true,
      freezeHeader: true,
      rowCount: 35,
      colCount: 12,
      colWidths: { A: 230, B: 130, C: 110, D: 120, E: 115, F: 130 },
      cells: {
        A1: "Milestone / Task",
        B1: "Owner",
        C1: "Priority",
        D1: "Status",
        E1: "Progress",
        F1: "Est. Hours",
        A2: "Workspace Auth & Roles",
        B2: "Lead Dev", C2: "High", D2: "Done", E2: "1", F2: "14",
        A3: "Rich-Text Docs Engine",
        B3: "Frontend", C3: "High", D3: "Done", E3: "1", F3: "22",
        A4: "Sheets Formula & Designs",
        B4: "Frontend", C4: "High", D4: "In Progress", E4: "0.8", F4: "18",
        A5: "Calendar & Email Reminders",
        B5: "Backend", C5: "Medium", D5: "Queued", E5: "0.25", F5: "12",
        A6: "Production QA & Deploy",
        B6: "DevOps", C6: "Medium", D6: "Queued", E6: "0", F6: "8",
        A7: "Overall Completion",
        E7: "=AVERAGE(E2:E6)",
        F7: "=SUM(F2:F6)",
      },
      styles: {
        C2: { align: "center", color: "#DC2626", bold: true },
        C3: { align: "center", color: "#DC2626", bold: true },
        C4: { align: "center", color: "#DC2626", bold: true },
        C5: { align: "center", color: "#D97706", bold: true },
        C6: { align: "center", color: "#D97706", bold: true },
        D2: { align: "center", bgColor: "#DCFCE7", color: "#166534", bold: true },
        D3: { align: "center", bgColor: "#DCFCE7", color: "#166534", bold: true },
        D4: { align: "center", bgColor: "#DBEAFE", color: "#1E40AF", bold: true },
        D5: { align: "center", bgColor: "#F1F5F9", color: "#475569" },
        D6: { align: "center", bgColor: "#F1F5F9", color: "#475569" },
        E2: { format: "percent" }, E3: { format: "percent" }, E4: { format: "percent" },
        E5: { format: "percent" }, E6: { format: "percent" },
        A7: { bold: true }, E7: { bold: true, format: "percent" }, F7: { bold: true },
      },
    }),
  },
  {
    id: "expense-ledger",
    name: "Minimal Swiss Ledger",
    tagline: "Crisp monochrome typography with clean accounting borders",
    badge: "Minimal",
    themeId: "swiss",
    buildTab: () => ({
      name: "Ledger",
      themeId: "swiss",
      bandedRows: true,
      showGridlines: false,
      highlightTotalRow: true,
      freezeHeader: true,
      rowCount: 35,
      colCount: 10,
      colWidths: { A: 120, B: 220, C: 130, D: 130, E: 130 },
      cells: {
        A1: "Date",
        B1: "Description",
        C1: "Credit",
        D1: "Debit",
        E1: "Net Flow",
        A2: "2026-11-01", B2: "Opening Balance", C2: "150000", D2: "0", E2: "=C2-D2",
        A3: "2026-11-05", B3: "Client Retainer — Nov", C3: "85000", D3: "0", E3: "=C3-D3",
        A4: "2026-11-12", B4: "AWS & MongoDB Atlas", C4: "0", D4: "14200", E4: "=C4-D4",
        A5: "2026-11-20", B5: "Contractor Payout", C5: "0", D5: "42000", E5: "=C5-D5",
        A6: "Closing Total",
        C6: "=SUM(C2:C5)",
        D6: "=SUM(D2:D5)",
        E6: "=SUM(E2:E5)",
      },
      styles: {
        C2: { format: "currency_inr" }, D2: { format: "currency_inr" }, E2: { format: "currency_inr" },
        C3: { format: "currency_inr" }, D3: { format: "currency_inr" }, E3: { format: "currency_inr" },
        C4: { format: "currency_inr" }, D4: { format: "currency_inr" }, E4: { format: "currency_inr" },
        C5: { format: "currency_inr" }, D5: { format: "currency_inr" }, E5: { format: "currency_inr" },
        A6: { bold: true, borderTop: "2px solid #0F172A" },
        B6: { borderTop: "2px solid #0F172A" },
        C6: { bold: true, format: "currency_inr", borderTop: "2px solid #0F172A" },
        D6: { bold: true, format: "currency_inr", borderTop: "2px solid #0F172A" },
        E6: { bold: true, format: "currency_inr", borderTop: "2px solid #0F172A" },
      },
    }),
  },
];

export type BorderPreset =
  | "all"
  | "outer"
  | "bottom"
  | "thick-bottom"
  | "top-bottom"
  | "none";

/** Helper to apply an Excel "Format as Table" design strictly to a selected rectangular range. */
export function buildRangeTableStyles(
  minC: number,
  maxC: number,
  minR: number,
  maxR: number,
  theme: SheetTheme,
  makeId: (c: number, r: number) => string,
  existing: Record<string, CellStyle>
): Record<string, CellStyle> {
  const next = { ...existing };
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const id = makeId(c, r);
      const isHeader = r === minR;
      const isLast = r === maxR && maxR - minR >= 2;
      const isOddBody = (r - minR) % 2 === 1;

      const patch: CellStyle = {
        bgColor: isHeader
          ? theme.headerBg
          : isLast
          ? theme.totalBg
          : isOddBody
          ? theme.bandOddBg
          : theme.bandEvenBg,
        color: isHeader ? theme.headerText : isLast ? theme.totalText : "#1E293B",
        bold: isHeader || isLast ? true : existing[id]?.bold,
        borderTop: isHeader
          ? `1px solid ${theme.headerBorder}`
          : isLast
          ? `2px solid ${theme.headerBorder}`
          : `1px solid ${theme.gridColor}`,
        borderBottom: isHeader
          ? `2px solid ${theme.headerBorder}`
          : isLast
          ? `2px solid ${theme.headerBorder}`
          : `1px solid ${theme.gridColor}`,
        borderLeft: c === minC ? `1px solid ${theme.gridColor}` : undefined,
        borderRight: c === maxC ? `1px solid ${theme.gridColor}` : undefined,
      };
      next[id] = { ...(next[id] || {}), ...patch };
    }
  }
  return next;
}
