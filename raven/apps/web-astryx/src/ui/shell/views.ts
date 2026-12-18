/* 안쪽 보기 — **서버가 쓰는 쪽**(순수 함수)과 **클라이언트가 쓰는 쪽**(`InnerTabs.tsx`)을
 * 가른다. 한 파일에 두면 `'use client'` 가 파일 전체에 걸려 서버가 `pickView` 를 못 부른다
 * (실측: `Attempted to call pickView() from the server but pickView is on the client`).
 */
export type InnerView = {id: string; label: string}

export function pickView(views: readonly InnerView[], v: string | string[] | undefined): string {
  const want = Array.isArray(v) ? v[0] : v
  return views.some((x) => x.id === want) ? (want as string) : (views[0]?.id ?? '')
}
