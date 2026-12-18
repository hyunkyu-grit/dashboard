# -*- coding: utf-8 -*-
"""V/2c — 원장을 **호출별로 펴서** 프롬프트 길이와 과금 구간을 센다.

[D2] Haiku 5.5 는 **프롬프트 길이**로 단가가 갈리고, 그 길이는 「캐시 읽기와 쓰기를
**포함한** 모든 입력 토큰」이다(공식 Long context pricing).
  · ≤100K: 입력 0.10 / 5m 쓰기 0.125 / 읽기 0.01 / 출력 0.50
  · >100K: 입력 0.50 / 5m 쓰기 0.625 / 읽기 0.05 / 출력 2.50  (요청 **전체**가 이 단가로)

★★★ 그래서 「캐시 읽기 116,897 토큰」 같은 **합계**는 구간 판정에 아무 쓸모가 없다.
  구간은 **호출 하나하나**의 `input + cacheRead + cacheWrite` 로 갈린다. PASS 3 보고서의
  그 수는 **모든 호출을 더한 것**이고(이 자가 그것을 보인다), 한 번도 100K 를 넘은
  호출은 없었다 — 더한 수만 보면 「넘었나?」를 영영 알 수 없다.

돌리기:  .venv/Scripts/python.exe prove_tiers.py
"""
from __future__ import annotations

import json
import sys

from huginn.config import CFG


def rows() -> list[dict]:
    out = []
    #   ⚠ `*.jsonl` 로 훑으면 같은 폴더의 **질문 장부**(`questions-YYYY-MM.jsonl`)까지
    #     읽어 `KeyError: 'input'` 으로 터진다(실측 2026-11-24). 장부가 넷이 됐으면
    #     **읽는 자도 어느 장부인지 말해야** 한다.
    for p in sorted(CFG.path('ledger_dir').glob('[0-9][0-9][0-9][0-9]-[0-9][0-9].jsonl')):
        for line in p.read_text(encoding='utf-8').splitlines():
            if line.strip():
                out.append(json.loads(line))
    return out


def main() -> int:
    data = rows()
    if not data:
        print('원장이 비었다 — 질문을 한 번 해 본 뒤 다시 돌려라')
        return 2

    print('2a — 호출별 프롬프트 길이와 과금 구간')
    print()
    print('  #   노드        모델          input  cacheW  cacheR   =길이   out  구간    '
          '  $')
    print('  ' + '-' * 86)

    over = 0
    tot = 0.0
    recomputed = 0.0
    for i, r in enumerate(data, 1):
        inp, cw, cr = r['input'], r['cacheWrite'], r['cacheRead']
        plen = inp + cw + cr
        pr = CFG.prices(r['model'])
        thr = pr.long_threshold_tokens
        long = bool(thr) and plen > thr
        if long:
            over += 1
        tot += r['usd']
        #   원장이 적은 금액을 **다시 셈해서** 댄다 — 적힌 수를 그냥 믿지 않는다.
        recomputed += pr.usd(input_tokens=inp, cache_read=cr, cache_write=cw,
                             output_tokens=r['output'])
        tier = '>100K' if long else ('≤100K' if thr else '단일')
        print(f'  {i:<3} {r["node"]:<11} {r["model"][7:]:<12} {inp:>6} {cw:>7} {cr:>7} '
              f'{plen:>7} {r["output"]:>5}  {tier:<6} {r["usd"]:>8.6f}')

    print()
    print(f'  호출 {len(data)}개 · 100K 를 넘은 호출 **{over}개**')
    print(f'  가장 긴 프롬프트: {max(r["input"] + r["cacheWrite"] + r["cacheRead"] for r in data):,} 토큰'
          f'  (천장 {CFG.limits["input_token_ceiling"]:,})')
    print(f'  캐시 읽기 **합계** {sum(r["cacheRead"] for r in data):,} 토큰'
          f' — ⚠ 이 수는 구간 판정과 무관하다(호출별로 갈린다)')
    print(f'  원장 합계 ${tot:.4f} · 다시 셈한 합계 ${recomputed:.4f}'
          f'  {"(같다)" if abs(tot - recomputed) < 1e-6 else "⛔ 어긋난다"}')

    #   「Haiku 만이면 질문당 $0.0030」이 아직 참인가
    q = [r for r in data if r['node'] in ('router', 'direct')]
    hk = sum(r['usd'] for r in data if 'haiku' in r['model'])
    print()
    print(f'  질문 {len(q)}개 · Haiku 만 ${hk:.4f} ⇒ 질문당 **${hk / max(1, len(q)):.4f}**')
    esc = [r for r in data if r.get('escalated')]
    print(f'  올려 탄 호출 {len(esc)}개 · ${sum(r["usd"] for r in esc):.4f}'
          f' ({100 * sum(r["usd"] for r in esc) / max(1e-9, tot):.0f}%)')
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
