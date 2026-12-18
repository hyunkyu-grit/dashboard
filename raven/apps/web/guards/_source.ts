/* 가드들이 소스를 훑을 때 쓰는 도구 — **한 벌**로.
 *
 * desk `guards/_source.ts` 에서 옮겨 적었다. 거기 적힌 경고가 이식에도 그대로 산다:
 * v2 에서는 `stripComments` 가 여섯 가드에 복사돼 있었고 **이미 갈려 있었다**. 갈린 것보다
 * 나쁜 것은 그 차이를 아무도 모른 채 가드마다 다른 텍스트를 보고 있었다는 사실이다.
 *
 * 주석을 걷는 이유는 하나다: 가드는 **동작하는 코드**를 검사해야 하고 설명은 동작이 아니다.
 * 설명에 적힌 예시 색이나 옛 코드 조각 때문에 가드가 터지면 다음 사람은 가드를 고치는 대신
 * 설명을 지운다. (desk 첫 검증기가 바로 그랬다 — 「ellipsis 를 쓰지 않는다」는 **주석**을
 * 위반으로 셌다.)
 *
 * 함정 셋:
 *   1. **URL 은 주석이 아니다.** `https://x` 의 `//` 앞 글자가 `:` 이면 둔다.
 *   2. 문자열 파서를 쓰지 않는다 — 짝 안 맞는 따옴표 하나에 파일 전체가 주석이 된다.
 *   3. **줄 번호가 살아남아야 한다.** 줄을 지우지 않고 «비운다».
 *
 * 이식하며 바꾼 것은 **어디를 훑나** 하나다. desk 는 `src/` 한 디렉터리였고 Argus 는
 * Next App Router 라 `app/`·`theme/`·`components/`·`lib/` 로 흩어진다. 범위를 좁히지 않는
 * 것이 기본이므로 이 넷을 전부 훑는다 — 되풀이되는 결함 하나가 「가드가 고친 자리만 지킨다」였다.
 */
import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..')
/** 훑을 뿌리들. 새 디렉터리를 만들면 **여기 더한다** — 안 더하면 그 디렉터리는 규칙 밖이 된다. */
export const SRC_DIRS = ['app', 'theme', 'components', 'lib', 'hooks'] as const

export function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

export function walk(dir: string, exts: readonly string[], out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.next' || e.name === '.git') continue
    // 폰트·측정 산출물은 소스가 아니다
    if (e.name === 'fonts' || e.name === 'out') continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, exts, out)
    else if (exts.some((x) => full.endsWith(x))) out.push(full)
  }
  return out
}

export type Src = { file: string; rel: string; raw: string; code: string }

export function sources(exts: readonly string[] = ['.ts', '.tsx', '.css']): Src[] {
  const files = SRC_DIRS.flatMap((d) => walk(path.join(ROOT, d), exts))
  return files.map((file) => {
    const raw = fs.readFileSync(file, 'utf8')
    return {
      file,
      rel: path.relative(ROOT, file).split(path.sep).join('/'),
      raw,
      code: stripComments(raw),
    }
  })
}

/** 줄 번호를 붙여 훑는다 — 실패 문장이 자리를 말할 수 있어야 고친다. */
export function* lines(s: Src): Generator<{ n: number; text: string }> {
  const ls = s.code.split('\n')
  for (let i = 0; i < ls.length; i++) yield { n: i + 1, text: ls[i] as string }
}

/** 코퍼스가 비어 있지 않은지. **수로 세지 않는다** — 「20개 넘음」 같은 문턱은 파일이 줄면
 *  조용히 낡고, 늘면 아무것도 안 지킨다. 반드시 있어야 할 파일을 이름으로 집는다. */
export function assertCorpus(srcs: Src[]): string[] {
  const rels = srcs.map((s) => s.rel)
  const must = ['app/globals.css', 'theme/direction.css', 'app/layout.tsx']
  return must.filter((m) => !rels.includes(m))
}

export const globalsCss = (): string =>
  fs.readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8')

export const directionCss = (): string =>
  fs.readFileSync(path.join(ROOT, 'theme/direction.css'), 'utf8')
