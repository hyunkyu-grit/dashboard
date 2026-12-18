---
paths:
  - apps/web-astryx/src/**/*.ts
  - apps/web-astryx/src/**/*.tsx
  - apps/web-astryx/app/**/*.ts
  - apps/web-astryx/app/**/*.tsx
---

# 화면 글 규칙

정본은 `docs/STYLE.md`다. 그 파일의 용어집 표를 `tools/ko_check.py`가 읽어서
실행되고, `.claude/settings.json`의 PostToolUse 훅이 파일을 쓴 직후에 그 파일만
본다. 지어낸 말 금지는 README와 화면 둘 다에 걸린다. 전에는 화면에만 걸렸다.

이 자리에 적는 것은 검사기가 못 잡는 것 셋뿐이다.

- 라벨은 데스크에서 쓰는 명사다. 캐리, 롤다운, DV01, bp, 듀레이션, 스프레드,
  테너는 그대로 쓴다.
- 어미는 한다체 하나다(오늘 82퍼센트). `frontend.md`의 건조하게 규칙이 그
  바탕이고, 오너 결정 2026-11-03. 그 규칙의 이름으로 끝낸다는 조항은
  칸 값과 빈 상태와 배지에 걸린다. 도움말과 오류 문장은 한다체 완전문이다.
- `세운`, `세울`, `세워요`와 `칸`은 바른 쓰임과 글자가 같아서 검사기가 가르지
  못한다. 눈으로 본다.

오너가 용어를 고쳐 주면 같은 턴에 `docs/STYLE.md` 용어집의 금지 열에 적는다.
