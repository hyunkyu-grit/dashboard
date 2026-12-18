import { describe, expect, it } from 'vitest'
import { toDir } from '@/lib/ficcArchive'

/* 브리프 폴더 이름은 **바깥 글자**에서 온다 — `today/home?d=…` 가 그대로 여기까지 온다.
 *
 * ★★★ 심은 결함: 자가 `iso.replace(/-/g, '')` 하나였을 때 `?d=../../..` 가 `path.join`
 *   에서 풀려 리포 밖의 `view.json` 을 읽었다(보안 검토 2026-11-18). 아래 둘째·셋째가
 *   그 자리에서 빨개진다.
 */
describe('toDir — 브리프 폴더 이름', () => {
  it('날짜는 폴더가 된다', () => {
    expect(toDir('2026-11-18')).toBe('20261118')
  })

  it('거슬러 올라가는 글자는 폴더가 아니다', () => {
    expect(toDir('../../etc')).toBeNull()
    expect(toDir('2026-11-18/../../..')).toBeNull()
    expect(toDir('..\\..\\windows')).toBeNull()
  })

  it('날짜 모양이 아니면 폴더가 아니다', () => {
    expect(toDir('')).toBeNull()
    expect(toDir('2026-11')).toBeNull()
    expect(toDir('20261118x')).toBeNull()
    expect(toDir('오늘')).toBeNull()
  })
})
