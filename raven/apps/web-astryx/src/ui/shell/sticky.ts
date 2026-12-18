'use client'

import {useCallback, useEffect, useState} from 'react'

/* 고른 것을 **그 사람 브라우저에** 남긴다 — 「Selections persist per viewer」.
 *
 * ★★★ **읽기는 `useEffect` 뒤다.** 두 화면이 `dynamic = 'force-dynamic'` 서버 페이지라
 *   서버가 먼저 기본값으로 그리고 브라우저가 그 위에 붙는다 — 렌더 중에 `localStorage` 를
 *   읽으면 서버가 그린 것과 글자가 달라 **hydration 이 깨진다**(React 가 트리를 버린다).
 *   그래서 첫 그림은 **늘 기본값**이고, 붙은 뒤 한 번 바뀐다.
 * ★★★ `localStorage` 는 **사람이 고칠 수 있는 자리다** ⇒ 읽은 것을 그대로 믿지 않는다.
 *   아는 값만 받고(`allowed`) 모르면 기본값으로 떨어진다. 안 하면 손으로 고친 한 글자가
 *   `chg[win]` 을 `undefined` 로 만들어 표가 통째로 `-` 가 된다.
 * ⚠ `try/catch` 가 **읽기와 쓰기 둘 다**에 있다 — 사생활 창·사이트 자료 차단에서는
 *   접근 자체가 던진다(읽기만 감싸면 쓰기에서 화면이 죽는다).
 */

const NS = 'argus:'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(NS + key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(NS + key, value)
  } catch {
    /* 못 적어도 화면은 돈다 — 남기는 것은 편의이고 자료가 아니다. */
  }
}

/** 하나 고르기(창·섹터·주체) — **아는 낱말만** 받는다. */
export function useStickyOne<T extends string>(
  key: string,
  initial: T,
  allowed: readonly T[],
): [T, (v: T) => void] {
  const [v, setV] = useState<T>(initial)
  useEffect(() => {
    const raw = read(key)
    if (raw != null && (allowed as readonly string[]).includes(raw)) setV(raw as T)
    //   `allowed` 는 매 렌더 새 배열일 수 있다 — 열쇠만 본다(목록은 화면의 상수다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const set = useCallback(
    (next: T) => {
      setV(next)
      write(key, next)
    },
    [key],
  )
  return [v, set]
}

/** 여럿 고르기(체크한 줄들) — 글자 배열만 받는다. 모르는 자(id)는 **부르는 쪽이** 버린다
 *  (줄 목록은 테너 칩·덤프에 따라 바뀌므로 여기서 판정할 수 없다). */
export function useStickyList(
  key: string,
  initial: readonly string[],
): [readonly string[], (v: readonly string[]) => void] {
  const [v, setV] = useState<readonly string[]>(initial)
  useEffect(() => {
    const raw = read(key)
    if (raw == null) return
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
        setV(parsed as string[])
      }
    } catch {
      /* 깨진 글자는 없던 것으로 — 기본값이 선다. */
    }
  }, [key])
  const set = useCallback(
    (next: readonly string[]) => {
      setV(next)
      write(key, JSON.stringify(next))
    },
    [key],
  )
  return [v, set]
}
