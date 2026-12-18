# TODAY 템플릿 재건 — 적어 둘 것 (2026-11-20)

이 글은 **지금 고칠 것이 아니라** TODAY(`today/home` · `today/archive`)를 템플릿으로 다시 지을 때
**그 커밋에서** 반영할 결정을 적어 둔 자리다. [OWNER 2026-11-20] 「Apply this in the TODAY
template rebuild, not now; record it there.」

## 오른쪽 레일 — Rates View 하나만

> [OWNER 2026-11-20] 「the right rail holds **only the Rates View** with its Rationale I-III
> (and Invalidation). Remove 「장 시작 전 알아야 할 네 가지」 (it duplicates Summary).」

- 레일에 서는 것: **Rates View** 본문 + **Rationale I · II · III** + **Invalidation**. 끝.
- 빼는 것: **「장 시작 전에 알아야 할 네 가지」** 카드 — 네 줄이 Summary 첫 문단과 **같은 사실**을
  두 번 적는다(미 2년 −4.2bp / 다우·나스닥 / 앤트로픽 IPO / 주택 매매계약). 삭제 제안서 3-8.
- 그 카드의 글은 **브리프 파이프라인(`imx-brief`)이 짓는다** — 화면에서 빼는 것이지 브리프에서
  빼는 것이 아니다. 파이프라인은 그대로 두고 **화면이 안 그린다**.

## 같이 볼 것

- 틀: `course-detail`(긴 본문 + 붙박이 레일). [OWNER 2026-11-18] 「바닥 맞추기는 접었다 —
  재는 것은 **레일이 창에 들어가나**」(558/618px ↔ 947/767px).
- `Panel` 은 **대시보드 경로 전용**이다(`.claude/CLAUDE.md`). TODAY 는 템플릿의 제 구조를 쓰고
  여기서 `Panel` 은 덤프가 없을 때의 **빈 상태 한 장**에만 선다.
- 값 관문: 글자가 빠지면 「없어진 잎」으로 찍힌다 ⇒ 그 커밋에서 `docs/RULE_CHANGES.md` 에 등재.
