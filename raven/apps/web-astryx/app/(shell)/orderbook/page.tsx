import fs from 'node:fs'
import path from 'node:path'
import {Board} from './_Board'
import type {Book} from './_types'

/* ORDERBOOK — 장외 메신저 호가(KTB·MSB). 서버는 **읽기만** 하고 판은 클라이언트가 든다
 * (60초마다 다시 받는다 · `_Board.tsx`).
 *
 * ★ 덤프가 없으면 **까닭을 지어내지 않는다** — `null` 을 넘기고 판이 「아직 책이 없다」를 적는다.
 */
export const dynamic = 'force-dynamic'

/*  ★★★ **묶는 열쇠가 동일성이 아니었다** [OWNER 2026-12-01 16:16 2].
 *  실측 2026-12-01: `issues` 95줄 가운데 한 채권이 **두 줄로** 서 있었다 —
 *  같은 `isin`(`KR103501GG62`)인데 `code` 가 **`26-5`** 와 **`26-05`** 로 갈렸고,
 *  `name` 도 `mp` 도 **똑같아서** 화면에는 **글자까지 같은 두 줄**이 떴다.
 *  `_Col1.tsx` 와 `_Col2.tsx` 가 `new Map(book.issues.map(r => [r.code, r]))` 로 묶으므로
 *  표기가 다른 둘은 **다른 열쇠**가 되어 **둘 다 살아남는다.** 그리고 `code` 는 95줄에서
 *  **겹침이 0** 이라, 화면이 쓰는 열쇠로는 이 중복이 **원리상 안 걸린다.**
 *  ⇒ 트레이더가 같은 물건을 둘로 보고, 합을 내는 자리가 있으면 **두 번 더해진다.**
 *
 *  고치는 자리가 **여기 하나**인 까닭: 이 화면의 입구가 `read()` 뿐이다. 네 소비자
 *  (`_Col1` 둘 · `_Col2` · `_Board`)에 같은 손질을 흩뿌리면 **한 자리는 반드시 낡는다.**
 *  ⚠ 표기 둘 중 하나를 「고르는」 것이 아니다 — **묶을 때 정규화**하고, 남길 줄은
 *    **정보가 더 많은 쪽**으로 고른다. 참된 동일성은 `isin` 이고 `code` 는 표기다
 *    ([OWNER 2026-11-04] 「join by code, not display name」의 한 단계 아래 —
 *     여기서는 그 `code` 자체가 두 표기로 갈려 있다).
 *  지키는 자: `apps/web/guards/orderbook.test.ts` ⑪(isin) + ⑪b(정규화 code). 둘 다
 *  **이 고침 전에 빨갰다** — 초록은 아무것도 증명하지 않으므로 울려 보고 넣었다. */
function normCode(c: string): string {
  return c
    .split('-')
    .map((p) => (/^[0-9]+$/.test(p) ? String(Number(p)) : p))
    .join('-')
}

/** 같은 줄로 보이는 둘 가운데 **채운 칸이 많은 쪽**을 남긴다 — 임의로 첫 줄을 고르지 않는다. */
function filled(r: Record<string, unknown>): number {
  return Object.values(r).filter((v) => v !== null && v !== undefined && v !== '').length
}

function read(): Book | null {
  try {
    const f = path.join(process.cwd(), 'public', 'data', 'orderbook.json')
    const book = JSON.parse(fs.readFileSync(f, 'utf8')) as Book
    const by = new Map<string, Book['issues'][number]>()
    for (const r of book.issues ?? []) {
      const key = r.isin ? String(r.isin) : normCode(String(r.code ?? ''))
      const prev = by.get(key)
      if (
        !prev ||
        filled(r as unknown as Record<string, unknown>) >
          filled(prev as unknown as Record<string, unknown>)
      ) {
        //   ★ 남길 줄의 `code` 도 **정규화해서** 담는다. 안 그러면 살아남은 줄이
        //     `26-05` 를 적고 제 `name` 은 `26-5` 라 **한 줄 안에서 표기가 어긋난다.**
        //     열쇠만 정규화하고 보이는 글자를 그대로 두면 중복은 사라지지만 **어긋남이**
        //     남는다 — 둘은 같은 뿌리의 문제다.
        by.set(key, {...r, code: normCode(String(r.code ?? ''))})
      }
    }
    return {...book, issues: [...by.values()]}
  } catch {
    return null
  }
}

export default function OrderbookPage() {
  return <Board initial={read()} />
}
