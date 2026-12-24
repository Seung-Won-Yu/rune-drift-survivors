# 잿빛의 숲 · Ash & Amber

밤이 내린 숲에서 5분을 버티는 브라우저 서바이버 게임이에요. 공격은 저절로 나가고, 나는 움직이면서 언제 큰 기술을 쓸지 정해요. 4분에 재의 군주가 깨어나요.

**[바로 플레이하기](https://seung-won-yu.github.io/rune-drift-survivors/)** — 설치 없이 PC와 휴대폰 브라우저에서 열려요.

![밤의 전초 기지에서 동료를 고르는 로비](./docs/design/survivor-restart/images/night-lobby.webp)

![몰려드는 숲의 무리와 싸우는 전투 화면](./docs/design/survivor-restart/images/night-combat.webp)

## 한 판은 이렇게 흘러가요

1. 동료를 고르고 숲에 들어가요.
2. 적을 쓰러뜨리면 떨어지는 파란 조각을 모아요.
3. 레벨이 오르면 카드 세 장 중 하나를 골라요. 무기를 키우고 조건을 맞추면 진화해요.
4. 4분에 나타나는 재의 군주를 쓰러뜨리면 승리, 5분까지 버티면 생존이에요.
5. 져도 새로 찾은 전투법과 동료는 남아요. 다음 판에 다른 조합으로 다시 도전해요.

적의 돌진과 내려찍기에는 다른 적도 맞아요. 거인이 팔을 들면 무리 사이로 유인하고, 공격을 마친 적에게 금빛 고리가 보이면 파고드세요. 그때는 피해가 훨씬 커요.

![거인의 내려찍기에 다른 적들이 휩쓸린 장면](./docs/design/survivor-restart/images/lure-and-openings.webp)

두 번째 판부터는 밤마다 숲이 달라져요. 사냥개가 무리로 달려드는 밤, 포자가 땅에 오래 남는 밤, 거인이 줄지어 걷는 밤이 돌아가며 찾아와요. 재의 군주도 그 밤의 공격을 빌려 써요. 오늘 밤이 어떤 밤인지는 로비의 하늘에 적혀 있어요.

![같은 숲의 네 가지 밤. 달밤, 사냥개의 밤, 포자의 밤, 거인의 밤](./docs/design/survivor-restart/images/four-nights.webp)

![4분, 숲이 붉게 어두워지고 재의 군주가 나타나는 장면](./docs/design/survivor-restart/images/night-sovereign.webp)

## 조작

| 하는 일 | PC | 휴대폰 | 게임패드 |
| --- | --- | --- | --- |
| 이동 | WASD 또는 방향키 | 화면을 누른 채 밀기 | 왼쪽 스틱 |
| 돌파(짧은 돌진) | Space | 돌파 버튼 | A |
| 고유기(충전되면 발동) | E | 고유기 버튼 | X |
| 카드 고르기 | 1·2·3, 방향키와 Enter, 클릭 | 누르기 | 스틱으로 옮기고 A |
| 일시정지 | Esc | 오른쪽 위 버튼 | Start |

음악은 전투가 거세질수록 악기가 늘어나요. 음악과 효과음 크기, 휴대폰과 게임패드의 진동은 `화면·소리`에서 정해요.

## 동료

| 동료 | 싸우는 방식 | 만나는 방법 |
| --- | --- | --- |
| 잿빛 검사 | 황동 검으로 가까운 무리를 베어요 | 처음부터 |
| 불씨술사 | 빠르게 움직이며 불씨를 쏴요 | 한 판에서 60초 생존 |
| 룬 수호자 | 몸을 도는 룬으로 버텨요 | 누적 200 처치 |

기록은 지금 쓰는 브라우저에만 저장돼요.

## 내 컴퓨터에서 실행하기

Node.js 22가 필요해요.

```sh
npm ci
npm run dev
```

`http://127.0.0.1:5173/`을 열면 돼요.

고친 뒤에는 이 두 가지를 확인해요.

```sh
npm run qa:survivor
```

```sh
GITHUB_PAGES=true npm run build && npm run qa:survivor:production
```

`main`에 올리면 GitHub Actions가 같은 검사를 통과한 뒤 공개 주소에 배포해요.

## 더 알아보기

- [플레이·개발 안내](./docs/survivor.md) — 무기, 진화, 유물, 고유기의 정확한 규칙
- [설계 기록 모음](./docs/design/survivor-restart/README.md) — 무엇을 왜 바꿨는지 순서대로
- [그림 출처](./public/art/survivor/README.md) · [글꼴 출처와 라이선스](./public/fonts/README.md)

Canvas 2D와 Vite로 만들었고 실행할 때 쓰는 외부 라이브러리는 없어요. 게임 코드는 `src/survivor/`에 있고, 어느 파일이 무엇을 맡는지는 [플레이·개발 안내](./docs/survivor.md#코드-찾아보기)에 있어요.
