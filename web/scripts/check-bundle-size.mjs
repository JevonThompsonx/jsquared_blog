#!/usr/bin/env node
/**
 * Bundle size budget for the Next.js build output.
 *
 * Sums the raw bytes of every JS/CSS file under `.next/static` and fails when a
 * total exceeds its budget. Raw (uncompressed) totals are used on purpose: they
 * are deterministic regardless of the compression Vercel applies later.
 *
 * Run after `pnpm run build`. Override a budget for a dry run with
 * `BUNDLE_BUDGET_JS` / `BUNDLE_BUDGET_CSS`.
 */
import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const STATIC_DIR = path.join(process.cwd(), ".next", "static");

const DEFAULT_BUDGETS = {
  ".js": 4_500_000,
  ".css": 350_000,
};

function getBudgets() {
  return {
    ".js": Number(process.env.BUNDLE_BUDGET_JS ?? DEFAULT_BUDGETS[".js"]),
    ".css": Number(process.env.BUNDLE_BUDGET_CSS ?? DEFAULT_BUDGETS[".css"]),
  };
}

async function collectFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function formatKib(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

async function main() {
  let files;
  try {
    files = await collectFiles(STATIC_DIR);
  } catch {
    console.error(
      `Bundle check failed: ${STATIC_DIR} not found. Run "pnpm run build" first.`,
    );
    process.exit(1);
  }

  const budgets = getBudgets();
  const totals = { ".js": 0, ".css": 0 };

  for (const file of files) {
    const ext = path.extname(file);
    if (!(ext in totals)) {
      continue;
    }
    totals[ext] += (await stat(file)).size;
  }

  let failed = false;

  for (const ext of Object.keys(totals)) {
    const total = totals[ext];
    const budget = budgets[ext];
    const percent = budget > 0 ? ((total / budget) * 100).toFixed(1) : "n/a";
    const line = `${ext}: ${formatKib(total)} / ${formatKib(budget)} budget (${percent}%)`;

    if (total > budget) {
      console.error(`OVER BUDGET ${line}`);
      failed = true;
    } else {
      console.log(line);
    }
  }

  process.exit(failed ? 1 : 0);
}

await main();
