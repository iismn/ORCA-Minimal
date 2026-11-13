# OpenGPT

개인용 OpenCode 수정 모음입니다. Windows용 OpenCode 2.2.7의 한국어 번역과 모델 선택 목록을 정리합니다.

## 한국어 번역

앱·공통 UI·기본 확장 기능 15개의 번역 키 2,134개를 확인했습니다. 누락된 한국어 852개를 추가하고 기존 번역 166개를 수정했습니다. 제품명, 명령어, URL 예시와 기술 약어는 필요한 경우 원문을 유지합니다.

| 기존 표현 | 수정한 표현 |
| --- | --- |
| 어느 | 자동 선택 |
| 할 수 있게 하다 | 사용 |
| 검색을 사용하지 마세요 | 검색 사용 안 함 |
| 일하고 있는 | 작업 중 |
| 껍데기 | 셸 명령 |
| 관습 | 사용자 지정 |
| 고급의 | 고급 설정 |
| 에 대한 | OpenCode 정보 |
| 출구 | 셸 모드 종료 |
| 1 웹 검색 사용됨 | 웹 검색 1회 사용 |
| Favorites | 즐겨찾기 |

검색 설정, 모델 메뉴, 작업 상태, 타임라인, 알림, 파일·브라우저·터미널·MCP 화면, Office 미리보기, 기기 연결, 업데이트 화면을 포함합니다. 모델이 생성하는 답변이나 외부 웹사이트의 본문은 번역 대상이 아닙니다.

## 적용

Node.js 22.18 이상이 필요합니다. 이 패치는 **Windows x64 OpenCode 2.2.7의 검증된 빌드**에만 적용됩니다. 다른 버전이나 다른 빌드를 발견하면 덮어쓰지 않고 중단합니다.

```powershell
npm ci --ignore-scripts
npm run check -- --install-root D:\Workspace\LLM\OpenCode
```

OpenCode를 종료한 뒤 적용합니다. 실행 중인 앱이나 진행 중인 세션을 강제로 종료하지 않습니다.

```powershell
npm run apply -- --install-root D:\Workspace\LLM\OpenCode
```

다음 파일은 설치 폴더 아래에만 생성되며 저장소에 포함하지 않습니다.

- 원본: `customizations/korean-ui/backups/app.original-2.2.7.asar`
- 수정본: `customizations/korean-ui/build/app.asar`
- 검증 결과: `customizations/korean-ui/verification.json`
- 항목별 수정 내역: `customizations/korean-ui/changes.json`

원본 복구:

```powershell
npm run restore -- --install-root D:\Workspace\LLM\OpenCode
```

업데이트로 앱 파일이 교체되면 패치도 사라질 수 있습니다. 새 버전에는 그대로 적용하지 말고 대상 빌드와 번역 키를 다시 확인해야 합니다. 서명 검사나 앱의 보안 설정을 해제하는 기능은 포함하지 않습니다.

## 검증 방식

- 기본 번역 키의 한국어 누락과 `{{count}}` 같은 자리표시자를 검사합니다.
- 생성한 JavaScript 문법과 번역 모듈의 내보내기를 검사합니다.
- 기본 확장 기능의 한국어 보완은 영어 사전의 전체 내용이 일치하는 경우에만 적용합니다. 다른 언어와 사용자 플러그인의 번역 동작도 확인합니다.
- 다시 만든 ASAR의 파일 11,822개를 원본과 비교합니다. 수정 대상 25개 외의 11,797개는 내용이 동일해야 합니다. 압축 해제 여부, 실행 속성 및 파일별 무결성 해시도 확인합니다.
- 원본을 먼저 백업하고, 설치 중 검증이 실패하면 백업을 복원합니다.

## 모델 목록 정리

`plugins/model-categories`는 기존 인증 플러그인에 추가하는 작은 로컬 플러그인입니다.

- ChatGPT, Google, 로컬 Qwen의 공급자 표시 이름을 구분합니다.
- Google 모델의 Low·Medium·High·XHigh 중복 행을 모델별 한 줄과 기본 옵션 메뉴로 합칩니다.
- 선택한 단계는 실제 해당 단계의 원본 모델 ID로 연결합니다.
- 예전 모델 ID가 저장된 세션은 다음 메시지를 보낼 때 해당 단계가 보존되는 새 선택값으로 전환합니다.
- 계정이나 모델 이용 권한을 추가하지 않습니다. 사용 가능한 모델과 단계는 기존 공급자의 목록을 따릅니다.

OpenCode의 기존 `plugins` 배열에 이 폴더의 `file:///` 경로를 추가합니다. 예:

```json
"file:///D:/Workspace/LLM/OpenGPT/plugins/model-categories"
```

기존 `plugins` 배열과 공급자 설정은 유지하세요. 자세한 내용은 [모델 목록 플러그인](plugins/model-categories/README.md)을 확인하세요.

## 로컬 Qwen 이름과 추론 단계

기존 Strata 연결이 있다면 다음 명령으로 표시 이름을 **Qwen 3.8 FLN**으로 바꾸고 추론 옵션을 추가합니다. 실제 모델 ID와 인증·주소 설정은 유지합니다.

```powershell
node scripts/configure-qwen.mjs --install-root D:\Workspace\LLM\OpenCode
```

OpenCode 설정을 다시 불러오면 모델 옵션 메뉴에서 `None`(끔), `Low`(낮음), `Medium`(보통), `High`(높음)를 선택할 수 있습니다. 기본값은 High이며, 각 옵션은 `reasoning_effort`와 `enable_thinking`을 함께 지정합니다. Strata의 `reasoning_content`를 추론 과정으로 읽도록 설정하고, 추론과 답변을 함께 담을 수 있도록 출력 상한을 8,192토큰으로 설정합니다. 컨텍스트 한도는 변경하지 않습니다.

이 단계들은 모델의 추론 지시 수준이며 일정한 응답 시간을 의미하지 않습니다. 추론 반복을 줄이기 위해 별도의 추론 상한을 Low 768토큰, Medium 2,048토큰, High 4,096토큰으로 설정합니다. 간단한 질문에서는 High도 짧게 답할 수 있습니다. 네 단계의 실제 전송 값과 응답을 확인했고, Low·Medium·High에서는 추론 과정이 저장되는 것도 확인했습니다.

원래 설정은 설치 폴더의 `config/opencode/backups`에 보관합니다. 이 백업과 실제 사용자 설정은 Git에 추가하지 마세요. 공개 예제인 `examples/strata-qwen.json`에는 이름·추론 옵션만 있으며 API 키나 로그인 정보는 없습니다.

## 일반 대화와 검색 보완

```powershell
npm run configure:chat -- --install-root D:\Workspace\LLM\OpenCode --project-root "D:\Workspace\LLM\OpenCode\projects\기본 프로젝트"
```

`--project-root`는 실제 프로젝트 경로로 바꾸세요. 생략하면 기존 프로젝트의 기본 에이전트·모델은 변경하지 않습니다. 지정하면 그 프로젝트의 새 세션은 Chat / Qwen High로 시작합니다. 이미 열려 있는 세션은 에이전트와 모델 메뉴에서 Chat / Qwen 3.8 FLN / High를 선택하세요.

- 한국어 일반 대화용 `Chat` 에이전트를 추가합니다.
- Qwen의 정보 질문은 중립적인 검색어로 자료를 먼저 가져와 답변에 사용합니다. 검색어에 확인되지 않은 노선·지명·인물을 끼워 넣지 않습니다.
- OpenCode 내장 Exa 검색을 우선하고, 요청 실패 시 TinyFish로 대체합니다. 별도의 API 키 없이 동작하는 경로를 확인했지만, 공급자의 무료 제공 정책과 한도는 바뀔 수 있습니다.
- 질문과 검색어는 검색 공급자에게 전송됩니다. 답변 모델은 로컬 Qwen을 유지합니다.
- 정보 질문에서는 실행 도구의 자동 카탈로그도 함께 제거해 도구 지시 충돌을 줄입니다. 사용자·프로젝트 지시는 보존합니다. 웹 도구와 질문 도구만 모델에 제공하며 `execute`를 통한 우회 호출도 줄입니다. 코드·파일 작업으로 바뀌거나 Qwen 이외의 모델로 전환하면 이 제한은 적용하지 않습니다.
- 자동 요약이 질문을 체크포인트로 바꾸어도 요약의 추측이 아닌 최근 사용자 원문을 찾아 검색합니다.
- 선행 검색은 질문당 한 번으로 유지하고, 요약 후에도 같은 질문의 검색 한도를 이어갑니다. 추가 도구 결과가 생기면 선행 결과를 중복 삽입하지 않으며, 각 본문을 약 6,000자로 제한합니다.
- 모델이 추가 검색을 반복하지 않도록 다음 추론 단계에서 도구 목록을 줄입니다. 원문 페이지는 Markdown으로 읽고 과도한 공백과 긴 본문을 정리합니다. 생략한 내용은 표시합니다.
- 32,768토큰 모델의 자동 요약 기준은 기본 약 16,768토큰에서 약 24,576토큰으로 늦춥니다(`buffer: 25%`). 요약 뒤에는 최근 사용자 기록을 6,000토큰 범위로 유지합니다. 자동 요약은 계속 켜져 있습니다.
- Qwen 요약 요청에는 None을 선택하는 모델 해석 훅을 등록합니다. 일반 답변의 High 선택은 유지합니다.

### Strata의 추론 복구

```powershell
node scripts/configure-strata-recovery.mjs --strata-root D:\Workspace\LLM\OllamaLLM
docker restart OllamaLLM
```

`reasoning_loop_recovery: recover`, `reasoning_close_retry: true`, `answer_room: true`를 적용합니다. 재시작 시 모델을 다시 읽는 시간이 필요합니다. 이 설치에서는 약 2~3분이 걸렸습니다. 다른 컨테이너나 WSL 재시작은 필요하지 않습니다.

실제 High 시험에서도 잘못된 환승역, 근거 없는 시간, 대기 제외 추정치를 전체 시간으로 바꾸는 오류가 발생했습니다. 이 시험은 사실 정확도 합격으로 처리하지 않았습니다. 정보 검색, 본문 정리, 추론 상한과 복구는 실패 가능성을 줄이는 보완입니다. IQ2_XS 양자화 모델의 사실 정확도를 보장하거나 실제 지도 경로 계산을 대체하지 않습니다. 이동 시간은 실제 길찾기나 운영기관의 해당 구간 자료로 확인한 경우에만 숫자로 답하도록 지시합니다. 거리로 환산한 추정값을 대기 포함 전체 시간으로 바꾸지 않으며, 검증하지 못하면 조회하지 못했다고 답하도록 합니다. 실시간 도착 예측·요금·막차는 별도의 운영기관 또는 지도 확인이 필요합니다.

```powershell
npm test
```

도구 횟수 제한, 중립적인 검색어, 본문·출처 보존, 코드 작업 및 다른 모델에 영향을 주지 않는지 검사합니다.

## 공개 범위

이 저장소에는 수정 소스, 번역문과 적용 방법만 포함합니다. API 키, OAuth 토큰, 로그인 계정 파일, 인증 DB, 대화·체크포인트 기록, 실제 사용자 설정, 모델 파일, 앱 실행 파일과 ASAR 백업은 포함하지 않습니다. 공개 가능한 파일 경로를 허용 목록으로 제한하고 일반적인 인증 정보 패턴을 검사합니다.

```powershell
npm run check:public
```

번역 검사는 설치된 원본 앱의 사전을 사용하므로 OpenCode 설치가 필요합니다. `check:public`은 Git에 추가된 공개 소스만 검사합니다.

## 출처

OpenCode는 [anomalyco/opencode](https://github.com/anomalyco/opencode)의 MIT 라이선스 소프트웨어입니다. 원본 라이선스와 출처는 [NOTICE](NOTICE)에 포함되어 있습니다. 이 저장소는 별도 배포되는 로컬 수정 모음이며 OpenCode의 공식 배포판이 아닙니다.
