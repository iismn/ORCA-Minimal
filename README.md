# Orca for Mac · 데스크톱 UI 패치

[Orca v1.4.310](https://github.com/stablyai/orca/tree/v1.4.310)용 화면 패치입니다. 기존 [codex/orca-custom](https://github.com/iismn/OpenGPT/tree/ee3f6118cd2aabc8713d5532673c5114b27fe38c) 브랜치의 디자인을 macOS 데스크톱에 맞췄습니다.

- 기본 지형 배경과 반투명 패널을 적용했습니다. **설정 → 모양 → 창 배경**에서 이미지를 바꾸거나 배경을 끌 수 있습니다.
- 어두운 화면에서는 메뉴와 대화 글자를 흰색으로 표시합니다. 탭, 입력창, 설정 카드, 버튼과 팝업은 직각으로 맞췄습니다.
- 새 채팅의 입력창과 모델 선택 메뉴를 정리했습니다. 좁은 창에서는 모델 이름을 줄여 보여 줍니다.
- 사이드바 아이콘, 앱 로고와 Pretendard Variable 글꼴을 포함합니다. 글꼴 라이선스는 패치 안의 `Pretendard-OFL.txt`에 있습니다.

모델 목록에는 사용 중인 에이전트에 등록된 모델이 나타납니다. 모델 가중치, 추론 서버, 계정 정보와 사용자별 설정은 포함하지 않습니다.

## 적용

Node.js 24와 pnpm 12.18.0을 사용합니다. 새 작업 폴더에서 아래 명령을 실행하세요.

```sh
git clone --depth 1 --branch v1.4.310 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch Mac https://github.com/iismn/OpenGPT.git orca-mac
cd orca
git apply --check ../orca-mac/orca-custom.patch
git apply ../orca-mac/orca-custom.patch
pnpm install --frozen-lockfile
pnpm dev
```

다른 버전에 적용할 때는 먼저 대상 버전의 변경 사항을 확인하세요. macOS 앱 패키지는 [Orca 빌드 안내](https://github.com/stablyai/orca/tree/v1.4.310)와 해당 버전의 `pnpm run build:mac`을 따르세요.

## 원복

같은 소스 폴더에서 아래 명령으로 변경 내용을 확인한 뒤 되돌릴 수 있습니다.

```sh
git apply -R --check ../orca-mac/orca-custom.patch
git apply -R ../orca-mac/orca-custom.patch
```

다른 소스 수정이 겹치면 먼저 해당 변경을 보관하세요.
