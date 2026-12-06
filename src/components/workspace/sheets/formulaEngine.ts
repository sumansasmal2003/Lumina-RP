import { CellStyle, NumberFormat } from "@/types/workspace";

export function colIndexToLetter(index: number): string {
  let n = index;
  let result = "";
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  let result = 0;
  for (let i = 0; i < letters.length; i++) {
    result = result * 26 + (letters.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function parseCellId(cellId: string): { col: number; row: number } | null {
  const m = cellId.replace(/\$/g, "").toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!m) return null;
  return { col: letterToColIndex(m[1]), row: parseInt(m[2], 10) };
}

export function makeCellId(col: number, row: number): string {
  return `${colIndexToLetter(col)}${row}`;
}

export function expandRange(startId: string, endId: string): string[] {
  const s = parseCellId(startId);
  const e = parseCellId(endId);
  if (!s || !e) return [];

  const minC = Math.min(s.col, e.col);
  const maxC = Math.max(s.col, e.col);
  const minR = Math.min(s.row, e.row);
  const maxR = Math.max(s.row, e.row);

  const ids: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      ids.push(makeCellId(c, r));
    }
  }
  return ids;
}

/** Shifts relative cell references in a formula while preserving $ absolute locks and quoted text. */
export function shiftFormula(
  formula: string,
  colDelta: number,
  rowDelta: number
): string {
  if (!formula.startsWith("=")) return formula;

  // Tokenize by quoted string literals so text inside "..." is never modified
  const parts = formula.split(/("(?:[^"\\]|\\.)*")/g);

  return parts
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment; // Inside quotes
      return segment.replace(
        /(?<![A-Za-z0-9_])(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?!\s*\()/g,
        (_match, colAbs: string, colLetters: string, rowAbs: string, rowNumStr: string) => {
          const origCol = letterToColIndex(colLetters.toUpperCase());
          const origRow = parseInt(rowNumStr, 10);
          const nextCol = colAbs ? origCol : Math.max(0, origCol + colDelta);
          const nextRow = rowAbs ? origRow : Math.max(1, origRow + rowDelta);
          return `${colAbs}${colIndexToLetter(nextCol)}${rowAbs}${nextRow}`;
        }
      );
    })
    .join("");
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function incrementSingleValue(raw: string, stepOffset: number): string {
  const lists = [SHORT_MONTHS, FULL_MONTHS, SHORT_DAYS, FULL_DAYS];
  for (const list of lists) {
    const idx = list.findIndex((item) => item.toLowerCase() === raw.trim().toLowerCase());
    if (idx !== -1) {
      const nextIdx = ((idx + stepOffset) % list.length + list.length) % list.length;
      return list[nextIdx];
    }
  }

  // Pattern with trailing number, e.g. "Q1", "Month 1", "Item-01"
  const suffixNum = raw.match(/^(.*?)(\d+)$/);
  if (suffixNum && suffixNum[1].trim() !== "") {
    const prefix = suffixNum[1];
    const numStr = suffixNum[2];
    const nextNum = parseInt(numStr, 10) + stepOffset;
    const padded =
      numStr.length > 1 && numStr.startsWith("0")
        ? String(Math.max(0, nextNum)).padStart(numStr.length, "0")
        : String(nextNum);
    return `${prefix}${padded}`;
  }

  return raw;
}

export interface AutofillBounds {
  minC: number;
  maxC: number;
  minR: number;
  maxR: number;
}

/** Computes the target cells, styles, and expanded selection bounds for a Fill Handle drag. */
export function computeAutofillPatch(
  source: AutofillBounds,
  target: { col: number; row: number },
  cells: Record<string, string>,
  styles: Record<string, CellStyle>
): {
  nextCells: Record<string, string>;
  nextStyles: Record<string, CellStyle>;
  expandedBounds: AutofillBounds;
} | null {
  const { minC, maxC, minR, maxR } = source;
  const distY = target.row > maxR ? target.row - maxR : target.row < minR ? minR - target.row : 0;
  const distX = target.col > maxC ? target.col - maxC : target.col < minC ? minC - target.col : 0;

  if (distX === 0 && distY === 0) return null;

  const isVertical = distY >= distX;
  const nextCells = { ...cells };
  const nextStyles = { ...styles };

  if (isVertical) {
    const srcLen = maxR - minR + 1;
    const goingDown = target.row > maxR;
    const startR = goingDown ? maxR + 1 : target.row;
    const endR = goingDown ? target.row : minR - 1;

    for (let c = minC; c <= maxC; c++) {
      const laneVals = Array.from({ length: srcLen }, (_, i) => cells[makeCellId(c, minR + i)] ?? "");
      const allNumbers =
        srcLen >= 2 && laneVals.every((v) => v.trim() !== "" && !Number.isNaN(Number(v)));
      const linearStep = allNumbers ? Number(laneVals[1]) - Number(laneVals[0]) : 0;
      const isLinear =
        allNumbers &&
        laneVals.every((v, i) => i === 0 || Math.abs(Number(v) - Number(laneVals[i - 1]) - linearStep) < 1e-9);

      for (let r = startR; r <= endR; r++) {
        const offsetFromBase = r - minR;
        const srcIdx = ((offsetFromBase % srcLen) + srcLen) % srcLen;
        const srcRow = minR + srcIdx;
        const srcId = makeCellId(c, srcRow);
        const destId = makeCellId(c, r);
        const raw = cells[srcId] ?? "";

        if (raw.startsWith("=")) {
          nextCells[destId] = shiftFormula(raw, 0, r - srcRow);
        } else if (isLinear) {
          const val = Number(laneVals[0]) + linearStep * offsetFromBase;
          nextCells[destId] = String(parseFloat(val.toFixed(6)));
        } else if (srcLen === 1 && raw !== "") {
          nextCells[destId] = incrementSingleValue(raw, r - srcRow);
        } else if (raw === "") {
          delete nextCells[destId];
        } else {
          nextCells[destId] = raw;
        }

        if (styles[srcId]) {
          nextStyles[destId] = { ...styles[srcId] };
        }
      }
    }

    return {
      nextCells,
      nextStyles,
      expandedBounds: {
        minC,
        maxC,
        minR: Math.min(minR, startR),
        maxR: Math.max(maxR, endR),
      },
    };
  } else {
    const srcLen = maxC - minC + 1;
    const goingRight = target.col > maxC;
    const startC = goingRight ? maxC + 1 : target.col;
    const endC = goingRight ? target.col : minC - 1;

    for (let r = minR; r <= maxR; r++) {
      const laneVals = Array.from({ length: srcLen }, (_, i) => cells[makeCellId(minC + i, r)] ?? "");
      const allNumbers =
        srcLen >= 2 && laneVals.every((v) => v.trim() !== "" && !Number.isNaN(Number(v)));
      const linearStep = allNumbers ? Number(laneVals[1]) - Number(laneVals[0]) : 0;
      const isLinear =
        allNumbers &&
        laneVals.every((v, i) => i === 0 || Math.abs(Number(v) - Number(laneVals[i - 1]) - linearStep) < 1e-9);

      for (let c = startC; c <= endC; c++) {
        const offsetFromBase = c - minC;
        const srcIdx = ((offsetFromBase % srcLen) + srcLen) % srcLen;
        const srcCol = minC + srcIdx;
        const srcId = makeCellId(srcCol, r);
        const destId = makeCellId(c, r);
        const raw = cells[srcId] ?? "";

        if (raw.startsWith("=")) {
          nextCells[destId] = shiftFormula(raw, c - srcCol, 0);
        } else if (isLinear) {
          const val = Number(laneVals[0]) + linearStep * offsetFromBase;
          nextCells[destId] = String(parseFloat(val.toFixed(6)));
        } else if (srcLen === 1 && raw !== "") {
          nextCells[destId] = incrementSingleValue(raw, c - srcCol);
        } else if (raw === "") {
          delete nextCells[destId];
        } else {
          nextCells[destId] = raw;
        }

        if (styles[srcId]) {
          nextStyles[destId] = { ...styles[srcId] };
        }
      }
    }

    return {
      nextCells,
      nextStyles,
      expandedBounds: {
        minC: Math.min(minC, startC),
        maxC: Math.max(maxC, endC),
        minR,
        maxR,
      },
    };
  }
}

function splitTopLevelArgs(argStr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let current = "";

  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if (!inQuotes && ch === "(") {
      depth++;
      current += ch;
    } else if (!inQuotes && ch === ")") {
      depth--;
      current += ch;
    } else if (!inQuotes && ch === "," && depth === 0) {
      args.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim() !== "") args.push(current.trim());
  return args;
}

function evaluateCondition(
  cond: string,
  cells: Record<string, string>,
  visited: Set<string>
): boolean {
  const opMatch = cond.match(/(>=|<=|<>|!=|=|>|<)/);
  if (!opMatch) {
    const val = evaluateExpr(cond, cells, visited);
    return val !== "" && val !== "0" && val.toUpperCase() !== "FALSE";
  }

  const op = opMatch[1];
  const idx = cond.indexOf(op);
  const leftRaw = evaluateExpr(cond.slice(0, idx).trim(), cells, visited);
  const rightRaw = evaluateExpr(cond.slice(idx + op.length).trim(), cells, visited);

  const leftNum = Number(leftRaw);
  const rightNum = Number(rightRaw);
  const bothNum =
    leftRaw !== "" && rightRaw !== "" && !Number.isNaN(leftNum) && !Number.isNaN(rightNum);

  const l = bothNum ? leftNum : leftRaw.toLowerCase();
  const r = bothNum ? rightNum : rightRaw.toLowerCase();

  switch (op) {
    case "=":
      return l === r;
    case "!=":
    case "<>":
      return l !== r;
    case ">":
      return l > r;
    case "<":
      return l < r;
    case ">=":
      return l >= r;
    case "<=":
      return l <= r;
    default:
      return false;
  }
}

function collectArgValues(
  args: string[],
  cells: Record<string, string>,
  visited: Set<string>
): string[] {
  const values: string[] = [];
  for (const arg of args) {
    const rangeMatch = arg.toUpperCase().match(/^(\$?[A-Z]+\$?\d+):(\$?[A-Z]+\$?\d+)$/);
    if (rangeMatch) {
      for (const id of expandRange(rangeMatch[1], rangeMatch[2])) {
        values.push(evaluateCellById(id, cells, visited));
      }
    } else {
      values.push(evaluateExpr(arg, cells, visited));
    }
  }
  return values;
}

function evaluateExpr(
  expr: string,
  cells: Record<string, string>,
  visited: Set<string>
): string {
  const trimmed = expr.trim();
  if (!trimmed) return "";

  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1);
  }

  const fnMatch = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    const fnName = fnMatch[1].toUpperCase();
    const args = splitTopLevelArgs(fnMatch[2]);

    if (fnName === "IF") {
      if (args.length < 2) return "#VALUE!";
      const ok = evaluateCondition(args[0], cells, visited);
      return ok
        ? evaluateExpr(args[1], cells, visited)
        : args[2] !== undefined
        ? evaluateExpr(args[2], cells, visited)
        : "FALSE";
    }

    if (fnName === "CONCAT") return collectArgValues(args, cells, visited).join("");
    if (fnName === "UPPER") return (args[0] ? evaluateExpr(args[0], cells, visited) : "").toUpperCase();
    if (fnName === "LOWER") return (args[0] ? evaluateExpr(args[0], cells, visited) : "").toLowerCase();
    if (fnName === "LEN") return String((args[0] ? evaluateExpr(args[0], cells, visited) : "").length);
    if (fnName === "TRIM") return (args[0] ? evaluateExpr(args[0], cells, visited) : "").trim();
    if (fnName === "TODAY") return new Date().toISOString().slice(0, 10);

    const rawVals = collectArgValues(args, cells, visited);
    if (rawVals.some((v) => v.startsWith("#"))) {
      return rawVals.find((v) => v.startsWith("#")) ?? "#ERR";
    }

    if (fnName === "COUNTA") {
      return String(rawVals.filter((v) => v.trim() !== "").length);
    }

    const nums = rawVals
      .filter((v) => v.trim() !== "" && !Number.isNaN(Number(v)))
      .map(Number);

    switch (fnName) {
      case "SUM":
        return String(nums.reduce((a, b) => a + b, 0));
      case "AVG":
      case "AVERAGE":
        return nums.length ? String(nums.reduce((a, b) => a + b, 0) / nums.length) : "0";
      case "MIN":
        return nums.length ? String(Math.min(...nums)) : "0";
      case "MAX":
        return nums.length ? String(Math.max(...nums)) : "0";
      case "COUNT":
        return String(nums.length);
      case "ABS":
        return nums[0] !== undefined ? String(Math.abs(nums[0])) : "#VALUE!";
      case "SQRT":
        return nums[0] !== undefined && nums[0] >= 0 ? String(Math.sqrt(nums[0])) : "#NUM!";
      case "POWER":
        return nums.length >= 2 ? String(Math.pow(nums[0], nums[1])) : "#VALUE!";
      case "ROUND": {
        if (nums[0] === undefined) return "#VALUE!";
        const digits = nums[1] ?? 0;
        const factor = Math.pow(10, digits);
        return String(Math.round(nums[0] * factor) / factor);
      }
      case "MEDIAN": {
        if (!nums.length) return "0";
        const sorted = [...nums].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return String(
          sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
        );
      }
      case "PRODUCT":
        return nums.length ? String(nums.reduce((a, b) => a * b, 1)) : "0";
      default:
        return "#NAME?";
    }
  }

  if (/^\$?[A-Za-z]+\$?\d+$/.test(trimmed)) {
    return evaluateCellById(trimmed, cells, visited);
  }

  let hadError = "";
  const substituted = trimmed.replace(
    /(?<![A-Za-z0-9_])(\$?[A-Za-z]{1,3}\$?\d+)\b/g,
    (_, ref: string) => {
      const val = evaluateCellById(ref, cells, visited);
      if (val.startsWith("#")) {
        hadError = val;
        return "0";
      }
      const n = Number(val);
      return val === "" || Number.isNaN(n) ? "0" : String(n);
    }
  );

  if (hadError) return hadError;
  if (!/^[0-9+\-*/().\s]+$/.test(substituted)) return trimmed;

  try {
    const result = Function(`"use strict"; return (${substituted})`)();
    if (result === Infinity || result === -Infinity) return "#DIV/0!";
    return Number.isFinite(result) ? String(result) : "#ERR";
  } catch {
    return "#ERR";
  }
}

export function evaluateCellById(
  cellId: string,
  cells: Record<string, string>,
  visited: Set<string> = new Set()
): string {
  const id = cellId.replace(/\$/g, "").toUpperCase();
  const raw = cells[id];
  if (raw === undefined || raw === "") return "";
  if (!raw.startsWith("=")) return raw;

  if (visited.has(id)) return "#CYCLE!";
  const nextVisited = new Set(visited);
  nextVisited.add(id);

  return evaluateExpr(raw.slice(1), cells, nextVisited);
}

export function formatCellValue(
  value: string,
  format: NumberFormat = "auto",
  decimals?: number
): string {
  if (!value || value.startsWith("#")) return value;
  if (format === "plain") return value;

  if (format === "date") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
    return value;
  }

  const num = Number(value);
  if (Number.isNaN(num)) return value;

  const minFrac = decimals !== undefined ? decimals : format === "number" ? 2 : 0;
  const maxFrac = decimals !== undefined ? decimals : 2;

  switch (format) {
    case "currency_inr":
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: decimals ?? 2,
        maximumFractionDigits: decimals ?? 2,
      }).format(num);
    case "currency_usd":
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: decimals ?? 2,
        maximumFractionDigits: decimals ?? 2,
      }).format(num);
    case "accounting": {
      const formatted = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: decimals ?? 2,
        maximumFractionDigits: decimals ?? 2,
      }).format(Math.abs(num));
      return num < 0 ? `(${formatted})` : formatted;
    }
    case "percent":
      return `${(num * 100).toFixed(decimals ?? 1)}%`;
    case "scientific":
      return num.toExponential(decimals ?? 2).toUpperCase();
    case "number":
      return new Intl.NumberFormat("en-IN", {
        minimumFractionDigits: minFrac,
        maximumFractionDigits: maxFrac,
      }).format(num);
    default:
      if (decimals !== undefined) {
        return num.toFixed(decimals);
      }
      return Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(4)));
  }
}
