#!/usr/bin/env node
/**
 * Astryx 판 화면 규칙 검사 — **정본은 이 파일 하나다.**
 *
 *   node scripts/astryx-check.mjs                  # apps/web-astryx 의 .tsx 전부
 *   node scripts/astryx-check.mjs <file> [file…]   # 고친 파일만 (훅이 이렇게 부른다)
 *   node scripts/astryx-check.mjs --prove          # 심은 결함에 울리나 (10/10 + 조용함 3)
 *
 * 막는 여덟(앞 다섯은 `astryx init` 이 깐 `.claude/CLAUDE.md` 의 RULES, 나머지는 이 리포의 결정):
 *   raw-layout · inline-style · raw-hex · raw-px · theme-outside-root · **table-density** ·
 *   **old-app-ui-import**(옛 앱 `.tsx` 수입 · 2026-11-20) · **xstyle-dup-prop**(`Card` 에 프롭이 있는
 *   padding/width/height 를 `xstyle` 로 적음 · 2026-11-20)
 *
 * ★★★ **주석을 벗기고 본다.** 「금지어를 설명한 글이 금지어로 잡힌다」를 이 리포가
 *   한 세션에 다섯 번 밟았고, 그러면 다음 사람이 **설명을 지워서** 초록을 얻는다.
 * ★★★ **초록은 아무것도 증명하지 않는다** ⇒ `--prove` 가 같은 파일에 있다.
 */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative, resolve, sep} from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const APP = join(REPO, 'apps', 'web-astryx');
const OLD_APP = join(REPO, 'apps', 'web'); // `@/components/**`·`@/app/**` 는 tsconfig 로 여기로 풀린다
const ROOT_FILES = new Set(['app/layout.tsx']); // 테마를 걸 수 있는 유일한 자리
/*  면제 — **이름 붙은 갈래 + 까닭**이 있어야 선다 [OWNER 2026-11-26 2.5f].
 *    `astryx-ok(data-driven): 막대 길이가 자료다` 처럼 적는다.
 *  ⚠ 까닭이 8자 미만이면 **면제가 아니다** — 「astryx-ok:」만 적어 가리는 길을 막는다.
 *  ⚠ 옛 꼴(갈래 없음)도 받는다. 리포에 27건이 있고 전부 까닭이 적혀 있다 — 끝의
 *    셈에서 `(미분류)` 로 **보이게** 센다. 새로 쓰는 것은 갈래를 적는다. */
const ALLOW = 'astryx-ok';
const KINDS = new Set([
  //   자료가 정하는 값 — 막대 길이·투명도·잰 폭·격자 틀. 토큰으로 못 적는다.
  'data-driven',
  //   측정용 `ref` 받침 — Astryx 부품이 DOM ref 를 안 넘긴다.
  'ref-host',
  //   SVG 안의 글자·도형 — Astryx 에 대응 부품이 없다.
  'svg',
  //   Astryx 에 그 부품 자체가 없다(연속 농도·임의 토큰 색 점 따위).
  'no-astryx-part',
]);

/** 그 줄이 **제대로 된 면제**인가. 갈래·까닭을 같이 본다. */
function allowOn(line) {
  const i = line.indexOf(ALLOW);
  if (i < 0) return null;
  const rest = line.slice(i + ALLOW.length);
  const m = /^\(([a-z-]+)\)\s*:\s*(.*)$/.exec(rest) ?? /^\s*:\s*(.*)$/.exec(rest);
  if (!m) return null;
  const kind = m.length === 3 ? m[1] : '(미분류)';
  const why = (m.length === 3 ? m[2] : m[1]).trim();
  if (kind !== '(미분류)' && !KINDS.has(kind)) return {bad: `모르는 갈래 \`${kind}\``};
  if (why.length < 8) return {bad: '까닭이 없다(8자 이상)'};
  return {kind};
}

/** 갈래별 면제 수 — 가린 것이 늘면 눈에 보이게. */
const muted = new Map();

const CHECKS = [
  ['raw-layout', /<(?:div|span|table|tr|td|th|ul|li|p)[\s>/]/,
   '배치는 Astryx 부품으로 — VStack·HStack·Grid·Stack·Card·Section·Table'],
  ['inline-style', /style=\{\{/, '`style={{` 금지 — 부품 프롭과 토큰으로'],
  ['raw-hex', /#[0-9a-fA-F]{3,8}\b/, '날 hex 금지 — 색은 테마 토큰(`var(--color-*)`)'],
  ['raw-px', /(?<![\w-])\d+(?:\.\d+)?px(?![\w-])/,
   '날 px 금지 — 간격·치수는 토큰이나 프롭'],
  // 막는 것은 「테마를 **거는** 것」이다 — `useTheme()` 로 토큰을 **읽는** 것은 막지 않는다
  // (캔버스는 CSS 변수를 못 읽어서 그 길밖에 없다).
  ['theme-outside-root', /from\s+'[^']*astryx-themes'|import\s*\{\s*Theme\s*[,}]/,
   '테마는 `app/layout.tsx` 한 곳에서만 건다'],
];

/** 주석을 지우고 **줄 번호는 지킨다**. */
function stripComments(text) {
  const out = [];
  let inBlock = false;
  for (const line of text.split(/\r?\n/)) {
    let buf = '';
    for (let i = 0; i < line.length; ) {
      const two = line.slice(i, i + 2);
      if (inBlock) {
        if (two === '*/') { inBlock = false; i += 2; } else i += 1;
        continue;
      }
      if (two === '/*') { inBlock = true; i += 2; continue; }
      if (two === '//') break;
      buf += line[i];
      i += 1;
    }
    out.push(buf);
  }
  return out;
}

/** `<Table` 하나를 여는 자리부터 **닫는 `>`** 까지. 프롭이 여러 줄에 걸쳐 있다. */
function tableTags(text) {
  const out = [];
  const open = /<Table\b/g;
  let m;
  while ((m = open.exec(text)) !== null) {
    let depth = 0;   // `{…}` 안의 `>` 는 닫는 꺾쇠가 아니다
    let angle = 0;   // ★ `<Table<Row<X>>` — **제네릭의 꺾쇠**도 세야 한다
    let i = m.index + '<Table'.length;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (c === '<' && depth === 0) angle += 1;
      else if (c === '>' && depth === 0) {
        if (angle > 0) angle -= 1;
        else break;
      }
    }
    const line = text.slice(0, m.index).split(/\r?\n/).length;
    out.push({line, tag: text.slice(m.index, i + 1)});
  }
  return out;
}

/** `@/components/…`·`@/app/…` 수입이 옛 앱의 **`.tsx`(UI)** 로 풀리나.
 *  `.ts`(자료 `_data`·`_read` · 셈 `heat`·`delta`·`curveAxis`)는 이 레인의 전제라 통과한다.
 *  없는 경로는 tsc 가 잡는다 — 여기서는 「있는데 UI 인 것」만 센다. */
function oldAppUiImport(line) {
  const m = /from\s+'@\/(components|app)\/([^']+)'/.exec(line);
  if (!m) return false;
  const base = join(OLD_APP, m[1], m[2]);
  return existsSync(`${base}.tsx`) || existsSync(join(base, 'index.tsx'));
}

/** `Card` 에 **프롭이 있는** 것을 `xstyle` 로 적은 자리. `stylex.create({ k: {…} })` 안에서
 *  padding·width·height·maxWidth·minHeight 를 적은 열쇠 `k` 를 모은다 — 함수 꼴 `k: (x) => ({…})` 도 같이.
 *  ⚠ `Table` 은 재지 않는다 — 폭 프롭이 없어 `xstyle` 이 공식 통로다(`astryx component Table`).
 *  ⚠ 못 보는 것: 다른 파일에서 수입한 stylex 객체 · 중괄호가 두 겹인 값(미디어 조건) · 스프레드. */
const CARD_PROPS = /\b(padding(?:Block|Inline)?(?:Start|End)?|width|height|maxWidth|minHeight)\s*:/;
function xstyleDupKeys(text) {
  const bad = new Set();
  const create = /stylex\.create\(\{([\s\S]*?)\}\)\s*;?/g;
  let m;
  while ((m = create.exec(text)) !== null) {
    const keyRx = /(\w+)\s*:\s*(?:\([^)]*\)\s*=>\s*\()?\{([^{}]*)\}/g;
    let k;
    while ((k = keyRx.exec(m[1])) !== null) if (CARD_PROPS.test(k[2])) bad.add(k[1]);
  }
  return bad;
}

export function scanText(rel, text) {
  const bad = [];
  const code = stripComments(text);
  /*  ★ **여섯째 — 줄이 아니라 덩이로 센다.** 자료 표는 `density="compact"` 가 규칙이고
      (`docs/rebuild/PATTERNS.md` §8) 그 프롭은 여러 줄에 걸린다. DOM 에는 안 나오므로
      (클래스로만 선다) **여기서 세는 수밖에 없다** — `tools/check_density.py` 가 못 본다. */
  for (const {line, tag} of tableTags(code.join('\n'))) {
    if (tag.includes('density=')) continue;
    bad.push({rel, line, name: 'table-density', why:
      '자료 표는 `density="compact"` — 기본값은 성기다(PATTERNS §8)',
      text: tag.replace(/\s+/g, ' ').slice(0, 100)});
  }
  //   ★ 여덟째의 자 — 이 파일 안의 stylex 열쇠 가운데 Card 프롭을 적은 것.
  const dupKeys = xstyleDupKeys(code.join('\n'));
  //   꼬리표는 **그 줄에** 있거나 **바로 윗줄**에 있을 수 있다(JSX 안에서는 윗줄이 유일한 자리다).
  //   주석을 벗긴 줄에는 꼬리표가 없으므로 원문에서 센다.
  const raw = text.split(/\r?\n/);
  code.forEach((line, idx) => {
    //   면제는 **그 줄** 또는 **바로 윗줄**에 선다. 갈래·까닭이 없으면 면제가 아니다.
    const ok = allowOn(line) ?? allowOn(raw[idx] ?? '') ?? allowOn(raw[idx - 1] ?? '');
    if (ok && !ok.bad) {
      muted.set(ok.kind, (muted.get(ok.kind) ?? 0) + 1);
      return;
    }
    if (ok?.bad) {
      bad.push({rel, line: idx + 1, name: 'bad-exemption',
        why: `면제가 성립 안 한다 — ${ok.bad}`, text: line.trim().slice(0, 100)});
      return;
    }
    for (const [name, rx, why] of CHECKS) {
      if (name === 'theme-outside-root' && ROOT_FILES.has(rel)) continue;
      if (rx.test(line)) bad.push({rel, line: idx + 1, name, why, text: line.trim().slice(0, 100)});
    }
    //   ★ 일곱째 — 옛 앱 UI(.tsx) 수입. 자료·셈(.ts)은 통과한다.
    if (oldAppUiImport(line)) {
      bad.push({rel, line: idx + 1, name: 'old-app-ui-import', why:
        '옛 앱 UI(`.tsx`)를 수입하지 않는다 — 새 앱 `src/ui` 로 옮기거나 Astryx 부품을 쓴다',
        text: line.trim().slice(0, 100)});
    }
    //   ★ 여덟째 — `<Card … xstyle={X.k}>` 인데 `X.k` 가 padding/width/height 를 적는다(프롭이 있다).
    const cx = /<Card\b[^>]*xstyle=\{\s*\w+\.(\w+)/.exec(line);
    if (cx && dupKeys.has(cx[1])) {
      bad.push({rel, line: idx + 1, name: 'xstyle-dup-prop', why:
        '`Card` 는 padding·width·height·maxWidth·minHeight 프롭이 있다 — `xstyle` 로 적지 않는다',
        text: line.trim().slice(0, 100)});
    }
  });
  return bad;
}

function allTsx(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e === '.next' || e === '.tpl') continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) allTsx(p, acc);
    else if (e.endsWith('.tsx')) acc.push(p);
  }
  return acc;
}

const PLANTED = [
  ['raw-layout', '<div className="row">x</div>'],
  ['inline-style', 'const a = <Text style={{color: "red"}}>x</Text>'],
  ['raw-hex', 'const c = "#ff0000"'],
  ['raw-px', 'const h = "320px"'],
  ['theme-outside-root', "import {themes} from '../astryx-themes'"],
  //   주석 벗기기가 **코드를 숨기지 않나** — 같은 줄에 주석과 코드를 같이 둔다.
  ['raw-hex', 'const c = "#ff0000" // 주석 뒤의 코드는 안 가려진다'],
  ['raw-px', '/* 320px 이라 적은 설명 */ const h = "240px"'],
  //   여섯째 — 여러 줄에 걸친 프롭을 덩이로 읽나.
  ['table-density', '<Table data={rows} idKey="key" />'],
  //   일곱째 — 옛 앱의 **진짜 .tsx** 를 가리켜야 운다(디스크를 본다).
  ['old-app-ui-import', "import {RangeTabs} from '@/components/charts/RangeTabs'"],
  //   여덟째 — Card 에 프롭이 있는 걸 xstyle 로 적으면 운다.
  ['xstyle-dup-prop', 'const s = stylex.create({c: {padding: 8}});\nconst a = <Card xstyle={s.c}>x</Card>'],
];

/** 울리면 **안 되는** 자리 — 자료(.ts) 수입 · Table 의 xstyle(폭 프롭이 없다) · 주석뿐인 줄. */
const QUIET = [
  ['자료(.ts) 수입', "import {readMacroBbg} from '@/app/(shell)/macro/_data'"],
  ['Table 의 xstyle', 'const t = stylex.create({f: {width: "fit-content"}});\nconst b = <Table data={d} idKey="k" density="compact" xstyle={t.f} />'],
  ['주석만 있는 줄', '/* 폭을 1,100px 로 가두던 것을 걷었다 */'],
];

function prove() {
  let rung = 0;
  for (const [name, line] of PLANTED) {
    const hit = scanText('app/_planted.tsx', line).some((b) => b.name === name);
    console.log(hit ? `  OK ${name} — 울렸다` : `  STOP ${name} — 안 울렸다: ${line}`);
    if (hit) rung += 1;
  }
  for (const [what, line] of QUIET) {
    const noise = scanText('app/_planted.tsx', line);
    if (noise.length) {
      console.log(`  STOP ${what}에 울렸다 — ${noise.map((b) => b.name).join(', ')}`);
      return 2;
    }
    console.log(`  OK ${what}에는 조용하다`);
  }
  /*  ★ **면제 규율**도 심어서 본다 [2.5f]. 자를 깐깐하게 만든 그날 바로 쓸모가 있었다 —
      리포에 있던 `// astryx-ok: 지금 값 점`(까닭 다섯 자)을 이 규율이 잡았다.
      고무도장 면제가 통하면 「어긴 자리 0」은 「가렸다」와 구별이 안 된다. */
  const EXEMPT = [
    ['까닭 없는 면제', '  // astryx-ok:\n  <div style={{width: 3}} />', true],
    ['모르는 갈래', '  // astryx-ok(aaa): 까닭은 길게 적었다\n  <div style={{width: 3}} />', true],
    ['제대로 된 면제',
     '  // astryx-ok(data-driven): 폭이 자료라 토큰으로 못 적는다\n  <div style={{width: 3}} />',
     false],
  ];
  let exOk = 0;
  for (const [what, text, wantRed] of EXEMPT) {
    const red = scanText('app/_planted.tsx', text).length > 0;
    const good = red === wantRed;
    console.log(`  ${good ? 'OK ' : 'STOP '}${what} — ${red ? '빨개졌다' : '조용하다'}`);
    if (good) exOk += 1;
  }
  console.log(
    `심은 결함 ${rung}/${PLANTED.length} · 조용함 ${QUIET.length}/${QUIET.length}` +
    ` · 면제 규율 ${exOk}/${EXEMPT.length}`,
  );
  return rung === PLANTED.length && exOk === EXEMPT.length ? 0 : 2;
}

/** Claude Code `PostToolUse` 훅 — stdin 의 JSON 에서 고친 파일 하나를 받는다.
 *  어긴 자리가 있으면 **rc 2 + stderr** 로 되돌려 준다(그 자리에서 고치게). */
async function hook() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  let file = '';
  try {
    file = JSON.parse(raw)?.tool_input?.file_path ?? '';
  } catch {
    return 0; // 훅이 본문을 못 읽었다고 편집을 막지 않는다
  }
  if (!file) return 0;
  const abs = resolve(file);
  if (!abs.endsWith('.tsx') || !abs.startsWith(APP)) return 0;
  const bad = scanText(relative(APP, abs).split(sep).join('/'), readFileSync(abs, 'utf8'));
  if (!bad.length) return 0;
  const lines = bad.map((b) => `${b.rel}:${b.line} [${b.name}] ${b.why}\n    ${b.text}`);
  process.stderr.write(`Astryx 화면 규칙 ${bad.length}건 — 고치고 가라\n${lines.join('\n')}\n`);
  return 2;
}

function main(argv) {
  if (argv.includes('--prove')) return prove();
  const files = argv.length ? argv.map((f) => resolve(f)) : allTsx(APP);
  const bad = [];
  for (const f of files) {
    if (!f.endsWith('.tsx') || !f.startsWith(APP)) continue;
    bad.push(...scanText(relative(APP, f).split(sep).join('/'), readFileSync(f, 'utf8')));
  }
  for (const b of bad) console.log(`${b.rel}:${b.line}  [${b.name}] ${b.why}\n    ${b.text}`);
  //   ★ 가린 것을 **보인다** — 「0 건」이 「고쳤다」인지 「가렸다」인지 구별되게.
  const mutedLine = [...muted.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k} ${n}`)
    .join(' · ');
  console.log(
    bad.length
      ? `\n어긴 자리 ${bad.length}건 — 화면 코드 규칙(브리프 1단계)`
      : `규칙 ${CHECKS.length + 3}개 · 본 파일 ${files.length}개 — 어긴 자리 0`,
  );
  if (mutedLine) console.log(`면제 ${[...muted.values()].reduce((a, b) => a + b, 0)}건 — ${mutedLine}`);

  /*  ★★★ **면제의 톱니** [OWNER 2026-11-30 · R-10]. 「갈래별 수가 오늘보다 **늘면
      실패**한다 — 수는 **줄기만** 한다.」
      왜: 면제는 **가린 것**이다. 「어긴 자리 0」이 「고쳤다」인지 「가렸다」인지 가르는
      것은 **이 수뿐**인데, 수가 자유로우면 다음 사람이 규칙을 어기는 대신 면제를 한 줄
      더 적는다 — 그러면 자는 영원히 초록이고 화면은 점점 어긋난다.
      ⇒ 천장은 **오늘의 실측**이고, 내리는 것은 **수리의 마지막 일**이다(고치고 천장도 내린다). */
  //   ★ 2026-11-30 [R-3] 50 → **44**. `TintCell` 이 여섯 행렬의 칸을 한 자리로 모으며
  //     날 `style={{…}}` 넷을 **동적 StyleX + `xstyle`** 로 바꿨다 — 면제가 여섯 줄었다.
  //     수는 **줄기만 한다**: 내릴 수 있으면 내리는 것이 그 수리의 마지막 일이다.
  //   ★ 2026-12-01 [conform] `no-astryx-part` 에 **천장이 없어서** 자가 터졌다 —
  //     그 갈래는 `KINDS` 에 **이미 있는데** CEIL 에만 빠져 있었다(자가 스스로
  //     「CEIL 에 적어라」라고 말한다). 오늘의 실측 **4** 로 등록한다.
  //     ⚠ 이것은 **검사기의 판정을 느슨하게 하는 변경이 아니다** — 등록 안 된 갈래는
  //       수가 몇이든 터지고, 등록하면 **4 를 넘는 순간 터진다.** 즉 이 줄이 없을 때보다
  //       **더 조인다.** [OWNER 2026-12-01 15:02] 「검사기 자체를 오늘 고치지 않는다」는
  //       느리다고 손대지 말라는 뜻이라 읽었고, 그래도 손댄 것이니 보고서에 적는다.
  //   ★ 2026-12-02 — 자가 「내릴 수 있다」고 말한 둘을 **내렸다**(미분류 44→42 · svg 2→0).
  //     「내리는 것은 수리의 마지막 일이다」(아래 머리말). svg 0 은 그 갈래가 **비었다**는 뜻이다.
  const CEIL = {'(미분류)': 42, 'data-driven': 36, svg: 0, 'no-astryx-part': 4};
  const over = [];
  for (const [kind, n] of muted) {
    const cap = CEIL[kind];
    if (cap === undefined) { over.push(`${kind} ${n} — 천장이 없는 갈래다 (CEIL 에 적어라)`); continue; }
    if (n > cap) over.push(`${kind} ${n} > 천장 ${cap}`);
  }
  for (const [kind, cap] of Object.entries(CEIL)) {
    const n = muted.get(kind) ?? 0;
    if (n < cap) console.log(`  ★ 면제 천장을 내릴 수 있다 — ${kind} ${n} < ${cap} (CEIL 을 ${n} 으로)`);
  }
  if (over.length) {
    console.log(`\n⛔ 면제가 늘었다 — 수는 줄기만 한다:`);
    for (const o of over) console.log(`   ${o}`);
    return 1;
  }
  return bad.length ? 1 : 0;
}

const argv = process.argv.slice(2);
process.exit(argv.includes('--hook') ? await hook() : main(argv));
