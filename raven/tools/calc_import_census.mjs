/*  셈 import 를 **가드와 똑같은 자로** 세어 찍는다 — 원장을 손으로 고치지 않기 위해.
 *
 *  ★★★ 왜 따로 짓나. 원장(`guards/calc-import-allowance.json`)을 손으로 고치면 **가드가
 *    세는 수와 내가 적는 수가 갈린다.** 2026-11-11 에 가드의 정규식이 틀려 「없는 빚」을
 *    일곱 적고 있었던 것이 그 모양이다 — 세는 자와 적는 자가 달라서 아무도 못 봤다.
 *  ⇒ 정규식은 **`guards/calc-import.test.ts` 의 그것을 글자 그대로** 둔다. 둘이 갈리면
 *    `tools/gate.py` 의 `check_calc_census.py` 가 아니라 **이 파일을 고친 사람이 틀린 것**
 *    이다 — 가드가 정본이고 이것은 그 자의 사본이다.
 *  ⚠ 사본이라는 사실이 이 도구의 약점이다. 그래서 쓰는 법은 하나뿐이다: 이걸로 원장을
 *    다시 쓰고 **반드시 가드를 돌려** 초록을 확인한다. 초록이 둘의 일치 증명이다.
 *
 *  쓰기: node tools/calc_import_census.mjs [--json]
 */
import fs from 'node:fs'
import path from 'node:path'

const WEB = path.join(import.meta.dirname, '..', 'apps', 'web')
const ALLOWANCE = path.join(WEB, 'guards', 'calc-import-allowance.json')

//  ★ `guards/calc-import.test.ts` 의 `IMPORT` 와 **같은 글자**여야 한다.
const IMPORT =
  /^import\s+(type\s+)?(?:[\w*\s,]*)?(?:\{[^}]*\})?\s*from\s+['"]@\/lib\/([A-Za-z0-9_.\-/]+)['"]/gm

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === '.next') continue
      walk(p, out)
    } else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
      out.push(p)
    }
  }
  return out
}

const allowed = new Set(JSON.parse(fs.readFileSync(ALLOWANCE, 'utf8')).allowedImports)
const counts = new Map()
for (const root of ['app', 'components']) {
  for (const f of walk(path.join(WEB, root))) {
    const rel = path.relative(WEB, f).replace(/\\/g, '/')
    const code = fs.readFileSync(f, 'utf8')
    const bad = []
    for (const m of code.matchAll(IMPORT)) {
      if (m[1]) continue // `import type` — 셈이 아니다
      const mod = m[2].split('/')[0]
      if (!allowed.has(mod)) bad.push(mod)
    }
    if (bad.length) counts.set(rel, bad)
  }
}

const rows = [...counts].sort(([a], [b]) => (a < b ? -1 : 1))
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(Object.fromEntries(rows.map(([k, v]) => [k, v.length])), null, 2))
} else {
  let total = 0
  for (const [rel, mods] of rows) {
    total += mods.length
    console.log(`${String(mods.length).padStart(2)}  ${rel}  (${[...new Set(mods)].join(',')})`)
  }
  console.log(`\n파일 ${rows.length} · 합 ${total}`)
}
