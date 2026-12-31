# ORCA-Minimal for Mac

[Orca v1.4.328](https://github.com/stablyai/orca/tree/4f816346f01766765b7f5898dac160e3fed0160a)에 적용하는 macOS용 소스 패치입니다. Mac 브랜치 하나로 Minimal 화면과 새 아이콘을 적용할 수 있습니다.

## 모델 선택기

- 전체 모델 목록에서 현재 선택한 모델을 먼저 보여 줍니다. Pi에 등록한 로컬 모델도 고를 수 있습니다.
- 왼쪽 아래 톱니바퀴에서 사용할 에이전트를 선택합니다. 숨긴 항목은 전체 목록과 검색 결과에서도 제외됩니다.
- 지원하는 모델에서는 추론 수준을 조절할 수 있습니다. 시작 직후 모델 목록이 늦게 도착할 때 표시를 갱신하도록 수정했습니다.

## 창과 사이드바

- **설정 → 모양**에서 창 배경 효과와 불투명도를 조절할 수 있습니다. 글자와 아이콘은 선명하게 유지됩니다.
- 검색, 봇, 프로젝트 행과 왼쪽 아이콘의 간격을 맞췄습니다. 프로젝트 이름은 폴더에서 이어지는 선으로 구분합니다.
- 상태 표시줄에 Antigravity를 포함한 제공자의 남은 할당량을 백분율로 표시합니다. 여유가 많으면 초록색, 적으면 주황색과 빨간색으로 표시합니다.

창 제목은 Orca-minimal로 표시됩니다. 앱, 메뉴 막대와 모바일에 같은 점눈 범고래 아이콘을 사용합니다. 글꼴 라이선스는 패치 안의 `src/renderer/src/app-shell/appearance/fonts/`에 있습니다.

## 적용과 실행

Node.js 24와 pnpm 12.18.0을 사용합니다. 새 폴더에서 다음 명령을 실행하세요.

```sh
git clone --depth 1 --branch v1.4.328 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch Mac https://github.com/iismn/ORCA-Minimal.git orca-mac
cd orca
git apply --check ../orca-mac/orca-custom.patch
git apply ../orca-mac/orca-custom.patch
pnpm install --frozen-lockfile
(cd mobile && pnpm install --frozen-lockfile)
pnpm dev
```

macOS 패키지는 [원본 빌드 안내](https://github.com/stablyai/orca/blob/v1.4.328/.github/CONTRIBUTING.md)를 참고해 `pnpm run build:mac`으로 빌드할 수 있습니다. 배포용 앱 이름, 번들 ID와 코드 서명은 별도의 패키징 설정입니다.

## 업데이트

공식 버전 알림과 릴리스 노트는 유지됩니다. 공식 패키지로 덮어쓰지 않도록 다운로드와 자동 설치를 막고 Mac 패치 링크를 표시합니다. 다음 버전은 이 브랜치의 대상 버전을 확인한 뒤 해당 소스에 패치를 적용하고 빌드하세요.

## 모바일에서 Pi 대화 이어가기

맥에서 Pi에 모델을 등록하고 Orca의 Chat UI로 대화를 시작하세요. [Orca 모바일 앱](https://orca.dev/docs/mobile)을 맥과 페어링한 다음 같은 세션을 열면 휴대폰에서 대화를 이어갈 수 있습니다. 맥과 Orca는 켜져 있어야 합니다. 모델 서버 포트를 인터넷에 공개할 필요가 없습니다.

페어링한 기기에서 워크스페이스 파일과 터미널에도 접근할 수 있습니다. 신뢰하는 기기만 연결하고 QR 코드와 페어링 코드는 비공개로 보관하세요.

이 브랜치는 소스 패치와 문서만 제공합니다. 로컬 모델용 Pi 도구와 인라인 시각화 확장은 별도로 구성해야 합니다. 모델 파일, 로컬 추론 서버, 개인 설정, 로그인 정보와 서명된 앱은 포함하지 않습니다.

[라이선스](./LICENSE)
