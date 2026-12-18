# 시험이 쓰는 기준선

## `golden_before_45.jsonl` — PASS 4.5 **직전**의 골든 54문항

`test_pass45.py::test_no_other_reference_moved` 가 「4.5 뒤로 **다른 참조는 안
움직였다**」를 세는 데 쓴다.

### 왜 여기 있나 (2026-12-02)

★★★ 이 기준선은 **다른 세션의 스크래치패드 절대경로**에 있었다:

    C:\Users\<user>\AppData\Local\Temp\claude\C--Users-<user>
      \633fc7ed-…\scratchpad\golden_before_45.jsonl

그 폴더는 임시 폴더다. **파일이 지워졌고** 그날부터 이 시험은 `FileNotFoundError`
로 죽었다 — 「참조가 움직였나」를 묻는 자가 「남의 임시 폴더가 아직 있나」를 묻고
있었다. 4.5 세션이 그 위험을 주석으로 적어 뒀는데(「그 폴더가 지워지면 …」) 고치는
것은 그 판의 결정 밖이라 손대지 않았다. [OWNER 2026-12-02] 로 옮겼다.

### 어디서 왔나 — **git 이 들고 있었다**

지워진 바이트를 되살린 것이 아니다. 같은 내용을 **리포 역사에서** 떠 왔다:

    git show e50ce5e3^:evals/golden/golden_v1.jsonl

`e50ce5e3` 가 PASS 4.5 커밋이므로 그 부모가 「4.5 직전」이다.

★★★ **맞는 기준선인지 재서 확인했다.** 이 파일로 비교하면 움직인 문항이

    ['lookup-flow-null', 'refuse-holiday']

정확히 둘 — 시험이 기대하는 바로 그 목록이다(`refuse-holiday` 는 4.5 가,
`lookup-flow-null` 은 5.5 가 일부러 옮겼다 · `evals/golden/CHANGELOG.md`).
우연히 맞을 수 있는 모양이 아니다: 교집합 52문항 가운데 둘이고 나머지 50이 **글자까지**
같다.

### 고칠 일이 생기면

이 파일을 **손으로 고치지 않는다.** 4.5 직전의 사실이고, 그 사실은 안 바뀐다.
다시 떠야 하면 위 `git show` 한 줄이다.
