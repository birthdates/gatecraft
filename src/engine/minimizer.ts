import { evaluateBoolean, extractVariables, parseBooleanExpression } from './booleanParser.js';
import type { MinimizationResult, PrimeImplicant, ReductionRound } from './types.js';

function toBinary(value: number, width: number): string {
  return value.toString(2).padStart(width, '0');
}

function countOnes(pattern: string): number {
  let c = 0;
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === '1') c++;
  }
  return c;
}

function countLiterals(pattern: string): number {
  let c = 0;
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] !== '-') c++;
  }
  return c;
}

function patternToExpression(pattern: string, variables: string[]): string {
  const literals: string[] = [];
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === '1') literals.push(variables[i]);
    else if (pattern[i] === '0') literals.push(`!${variables[i]}`);
  }
  return literals.length === 0 ? '1' : literals.join(' & ');
}

function combinePatterns(a: string, b: string): string | null {
  let diffs = 0;
  let result = '';
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) {
      result += a[i];
    } else if (a[i] !== '-' && b[i] !== '-') {
      diffs++;
      result += '-';
      if (diffs > 1) return null;
    } else {
      return null;
    }
  }
  return diffs === 1 ? result : null;
}

function covers(pattern: string, minterm: number, width: number): boolean {
  const bin = toBinary(minterm, width);
  for (let i = 0; i < width; i++) {
    if (pattern[i] !== '-' && pattern[i] !== bin[i]) return false;
  }
  return true;
}

/**
 * Minimize a Boolean function given variable names, minterms, and optional don't-cares
 * using the Quine–McCluskey algorithm followed by exact Petrick's Method cover selection
 * (with a greedy minimum-literal tie-break fallback for large cyclic charts).
 */
export function minimizeMinterms(
  variables: string[],
  rawMinterms: number[],
  rawDontCares: number[] = [],
): MinimizationResult {
  const width = variables.length;
  const maxVal = (1 << width) - 1;
  const minterms = Array.from(new Set(rawMinterms.filter((m) => m >= 0 && m <= maxVal))).sort(
    (a, b) => a - b,
  );
  const mintermSet = new Set(minterms);
  const dontCares = Array.from(
    new Set(rawDontCares.filter((d) => d >= 0 && d <= maxVal && !mintermSet.has(d))),
  ).sort((a, b) => a - b);

  if (minterms.length === 0) {
    return {
      variables,
      minterms: [],
      dontCares,
      isConstantZero: true,
      isConstantOne: false,
      rounds: [],
      primeImplicants: [],
      selectedImplicants: [],
      canonicalSop: '0',
      minimalSop: '0',
      originalLiteralCount: 0,
      minimalLiteralCount: 0,
      reductionPercent: 0,
    };
  }

  const allOnOrDc = Array.from(new Set([...minterms, ...dontCares])).sort((a, b) => a - b);
  const canonicalSop = minterms
    .map((m) => patternToExpression(toBinary(m, width), variables))
    .join(' | ');
  const originalLiteralCount = minterms.length * width;

  if (allOnOrDc.length === 1 << width) {
    const universal: PrimeImplicant = {
      pattern: '-'.repeat(width),
      minterms,
      isEssential: true,
      expression: '1',
    };
    return {
      variables,
      minterms,
      dontCares,
      isConstantZero: false,
      isConstantOne: true,
      rounds: [],
      primeImplicants: [universal],
      selectedImplicants: [universal],
      canonicalSop,
      minimalSop: '1',
      originalLiteralCount,
      minimalLiteralCount: 0,
      reductionPercent: 100,
    };
  }

  // Stage 1: Iterative Quine-McCluskey reduction
  interface WorkingTerm {
    pattern: string;
    minterms: number[];
    combined: boolean;
  }

  let currentTerms = new Map<string, WorkingTerm>();
  for (const m of allOnOrDc) {
    const pat = toBinary(m, width);
    currentTerms.set(pat, { pattern: pat, minterms: [m], combined: false });
  }

  const rounds: ReductionRound[] = [];
  const primeMap = new Map<string, number[]>();
  let roundNum = 1;

  while (currentTerms.size > 0) {
    const groupsMap = new Map<number, WorkingTerm[]>();
    for (const term of currentTerms.values()) {
      const ones = countOnes(term.pattern);
      const list = groupsMap.get(ones) ?? [];
      list.push(term);
      groupsMap.set(ones, list);
    }

    const sortedKeys = Array.from(groupsMap.keys()).sort((a, b) => a - b);
    const nextTerms = new Map<string, WorkingTerm>();

    for (let gi = 0; gi < sortedKeys.length - 1; gi++) {
      const k1 = sortedKeys[gi];
      const k2 = sortedKeys[gi + 1];
      if (k2 !== k1 + 1) continue;

      const g1 = groupsMap.get(k1)!;
      const g2 = groupsMap.get(k2)!;
      for (const t1 of g1) {
        for (const t2 of g2) {
          const merged = combinePatterns(t1.pattern, t2.pattern);
          if (merged !== null) {
            t1.combined = true;
            t2.combined = true;
            if (!nextTerms.has(merged)) {
              const combinedMinterms = Array.from(new Set([...t1.minterms, ...t2.minterms])).sort(
                (a, b) => a - b,
              );
              nextTerms.set(merged, {
                pattern: merged,
                minterms: combinedMinterms,
                combined: false,
              });
            }
          }
        }
      }
    }

    rounds.push({
      round: roundNum++,
      groups: sortedKeys.map((onesCount) => ({
        onesCount,
        terms: groupsMap.get(onesCount)!.map((t) => ({
          pattern: t.pattern,
          minterms: [...t.minterms],
          combined: t.combined,
        })),
      })),
    });

    for (const term of currentTerms.values()) {
      if (!term.combined) {
        primeMap.set(term.pattern, term.minterms);
      }
    }

    currentTerms = nextTerms;
  }

  // Filter prime implicants to those covering at least one required minterm (not solely don't-cares)
  const primeImplicants: PrimeImplicant[] = Array.from(primeMap.entries())
    .map(([pattern]) => ({
      pattern,
      minterms: minterms.filter((m) => covers(pattern, m, width)),
      isEssential: false,
      expression: patternToExpression(pattern, variables),
    }))
    .filter((pi) => pi.minterms.length > 0)
    .sort((a, b) => {
      const litDiff = countLiterals(a.pattern) - countLiterals(b.pattern);
      return litDiff !== 0 ? litDiff : a.pattern.localeCompare(b.pattern);
    });

  // Stage 2: Extract essential prime implicants
  const essentialIndices = new Set<number>();
  const coveredMinterms = new Set<number>();

  for (const m of minterms) {
    const coveringIndices: number[] = [];
    for (let i = 0; i < primeImplicants.length; i++) {
      if (primeImplicants[i].minterms.includes(m)) coveringIndices.push(i);
    }
    if (coveringIndices.length === 1) {
      const idx = coveringIndices[0];
      primeImplicants[idx].isEssential = true;
      essentialIndices.add(idx);
    }
  }

  for (const idx of essentialIndices) {
    for (const m of primeImplicants[idx].minterms) coveredMinterms.add(m);
  }

  // Stage 3: Cover remaining minterms with Petrick's Method (or greedy fallback if huge)
  const remaining = minterms.filter((m) => !coveredMinterms.has(m));
  const extraIndices =
    remaining.length > 0
      ? solveCoverWithPetrick(primeImplicants, remaining, essentialIndices)
      : [];

  const selectedIndices = Array.from(new Set([...essentialIndices, ...extraIndices])).sort(
    (a, b) => a - b,
  );
  const selectedImplicants = selectedIndices.map((i) => primeImplicants[i]);

  const minimalSop = selectedImplicants.map((pi) => pi.expression).join(' | ');
  const minimalLiteralCount = selectedImplicants.reduce(
    (sum, pi) => sum + countLiterals(pi.pattern),
    0,
  );
  const reductionPercent =
    originalLiteralCount > 0
      ? Math.max(0, Math.round(((originalLiteralCount - minimalLiteralCount) / originalLiteralCount) * 100))
      : 0;

  return {
    variables,
    minterms,
    dontCares,
    isConstantZero: false,
    isConstantOne: false,
    rounds,
    primeImplicants,
    selectedImplicants,
    canonicalSop,
    minimalSop,
    originalLiteralCount,
    minimalLiteralCount,
    reductionPercent,
  };
}

function solveCoverWithPetrick(
  primeImplicants: PrimeImplicant[],
  remaining: number[],
  alreadySelected: Set<number>,
): number[] {
  const MAX_PRODUCT_TERMS = 512;

  let products: number[][] = [[]];
  for (const m of remaining) {
    const choices = primeImplicants
      .map((pi, idx) => (!alreadySelected.has(idx) && pi.minterms.includes(m) ? idx : -1))
      .filter((idx) => idx >= 0);

    const nextProducts: number[][] = [];
    for (const prod of products) {
      for (const c of choices) {
        const merged = prod.includes(c) ? prod : [...prod, c].sort((a, b) => a - b);
        nextProducts.push(merged);
      }
    }

    // Deduplicate and prune dominated supersets
    const seen = new Set<string>();
    products = [];
    for (const p of nextProducts.sort((a, b) => a.length - b.length)) {
      const key = p.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      if (products.some((existing) => existing.every((x) => p.includes(x)))) continue;
      products.push(p);
    }

    if (products.length > MAX_PRODUCT_TERMS) {
      return greedySetCover(primeImplicants, remaining, alreadySelected);
    }
  }

  // Pick minimum product term count, breaking ties by minimum total literals
  products.sort((a, b) => {
    if (a.length !== b.length) return a.length - b.length;
    const litA = a.reduce((s, i) => s + countLiterals(primeImplicants[i].pattern), 0);
    const litB = b.reduce((s, i) => s + countLiterals(primeImplicants[i].pattern), 0);
    return litA - litB;
  });

  return products[0] ?? [];
}

function greedySetCover(
  primeImplicants: PrimeImplicant[],
  remaining: number[],
  alreadySelected: Set<number>,
): number[] {
  const uncovered = new Set(remaining);
  const picked: number[] = [];
  const used = new Set(alreadySelected);

  while (uncovered.size > 0) {
    let bestIdx = -1;
    let bestCoverCount = -1;
    let bestLiterals = Infinity;

    for (let i = 0; i < primeImplicants.length; i++) {
      if (used.has(i)) continue;
      const cov = primeImplicants[i].minterms.filter((m) => uncovered.has(m)).length;
      const lits = countLiterals(primeImplicants[i].pattern);
      if (cov > bestCoverCount || (cov === bestCoverCount && lits < bestLiterals)) {
        bestCoverCount = cov;
        bestLiterals = lits;
        bestIdx = i;
      }
    }

    if (bestIdx < 0) break;
    used.add(bestIdx);
    picked.push(bestIdx);
    for (const m of primeImplicants[bestIdx].minterms) uncovered.delete(m);
  }

  return picked;
}

/**
 * Parse and minimize an arbitrary Boolean expression string.
 * Supports up to 6 variables cleanly (interactive K-Map up to 4 variables).
 */
export function minimizeExpression(
  expression: string,
  explicitVariables?: string[],
): MinimizationResult {
  const ast = parseBooleanExpression(expression);
  const variables = explicitVariables ?? extractVariables(ast);
  if (variables.length === 0) {
    const val = evaluateBoolean(ast, {});
    return {
      variables: [],
      minterms: val === 1 ? [0] : [],
      dontCares: [],
      isConstantZero: val === 0,
      isConstantOne: val === 1,
      rounds: [],
      primeImplicants: [],
      selectedImplicants: [],
      canonicalSop: String(val),
      minimalSop: String(val),
      originalLiteralCount: 0,
      minimalLiteralCount: 0,
      reductionPercent: 0,
    };
  }
  if (variables.length > 6) {
    throw new Error(`Boolean minimization supports up to 6 variables (got ${variables.length}).`);
  }

  const totalRows = 1 << variables.length;
  const minterms: number[] = [];

  for (let i = 0; i < totalRows; i++) {
    const env: Record<string, 0 | 1> = {};
    for (let b = 0; b < variables.length; b++) {
      env[variables[b]] = ((i >> (variables.length - 1 - b)) & 1) === 1 ? 1 : 0;
    }
    if (evaluateBoolean(ast, env) === 1) {
      minterms.push(i);
    }
  }

  return minimizeMinterms(variables, minterms);
}

/**
 * Gray code order helpers for Karnaugh Map rendering (2, 3, or 4 variables).
 */
export interface KMapCell {
  row: number;
  col: number;
  minterm: number;
  value: 0 | 1 | 'X';
  bits: string;
}

export interface KMapData {
  variables: string[];
  rowVars: string[];
  colVars: string[];
  rowLabels: string[];
  colLabels: string[];
  cells: KMapCell[][];
}

const GRAY_1 = ['0', '1'];
const GRAY_2 = ['00', '01', '11', '10'];

export function buildKarnaughMap(
  variables: string[],
  minterms: number[],
  dontCares: number[] = [],
): KMapData | null {
  if (variables.length < 2 || variables.length > 4) return null;

  const mintermSet = new Set(minterms);
  const dcSet = new Set(dontCares);

  const rowVarCount = variables.length === 4 ? 2 : 1;
  const colVarCount = variables.length - rowVarCount;

  const rowVars = variables.slice(0, rowVarCount);
  const colVars = variables.slice(rowVarCount);
  const rowLabels = rowVarCount === 2 ? GRAY_2 : GRAY_1;
  const colLabels = colVarCount === 2 ? GRAY_2 : GRAY_1;

  const cells: KMapCell[][] = [];
  for (let r = 0; r < rowLabels.length; r++) {
    const row: KMapCell[] = [];
    for (let c = 0; c < colLabels.length; c++) {
      const bits = rowLabels[r] + colLabels[c];
      const minterm = parseInt(bits, 2);
      const value: 0 | 1 | 'X' = mintermSet.has(minterm)
        ? 1
        : dcSet.has(minterm)
          ? 'X'
          : 0;
      row.push({ row: r, col: c, minterm, value, bits });
    }
    cells.push(row);
  }

  return { variables, rowVars, colVars, rowLabels, colLabels, cells };
}
