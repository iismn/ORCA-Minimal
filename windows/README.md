# Windows · Orca v1.4.328

[원본 태그](https://github.com/stablyai/orca/tree/v1.4.328)에 [패치](../orca-custom.patch)를 적용합니다. 새로 빌드할 때 쓸 [아이콘](../orca-minimal.ico)도 포함합니다. 기존 공식 실행 파일의 서명과 관리자 권한 창 아이콘은 그대로 유지됩니다.

## 업데이트

Windows 앱의 업데이트 버튼은 배포본과 UI 패치의 호환성을 먼저 확인합니다. 지원되지 않는 버전, 누락된 도구, 패치 충돌, 서명 검증 실패, 빌드 오류가 있으면 설치를 보류합니다.

로컬 배포 환경에서 사용하는 구성은 다음과 같습니다.

- `app/`에 설치한 Orca와 `tools/minimal-update/`에 복사한 [검사 스크립트](./minimal-update)가 같은 상위 폴더를 사용합니다. `orca-custom.patch`를 스크립트 옆에 `ui.patch`라는 이름으로 복사합니다.
- `source/`에 의존성을 설치한 v1.4.328 원본 체크아웃을 둡니다. 다른 위치라면 `ORCA_MINIMAL_SOURCE`를 지정합니다. 작업 폴더와 앱을 같은 드라이브에 두세요.
- `tools/node/node.exe`, `tools/git/cmd/git.exe`, `tools/minimal-update/pnpm.exe`(12.18.0), `tools/minimal-update/7za.exe`를 사용합니다. 실행 파일은 별도로 준비합니다.

검사기는 새 1.4.x 태그에 패치를 적용하고 공식 설치 파일의 해시와 서명자를 검사합니다. 빌드와 두 테마 실행 검사를 통과한 뒤 앱이 종료되면 이전 버전을 백업하고 교체합니다. 실패 원인은 `tools/minimal-update/update.log`에 남습니다. 공식 설치 프로그램을 별도로 실행하면 이 검사를 거치지 않습니다.

## Qwen4

[로컬 라우터](./qwen4/Orca-Qwen4-Router.pyw)는 OpenCode 2에서 `http://127.0.0.1:17487/v1`로 보낸 요청을 한 번에 하나씩 처리합니다. 일반 모델과 어댑터 모델은 전환할 때 번갈아 메모리에 올립니다.

| 선택 | OpenCode 2 모델 | 서버 모델 ID |
| --- | --- | --- |
| 일반 | `strata-qwen4/qwen4-35b-a3b` | `qwen4-35b-a3b` |
| 무검열 | `qwen4-local/qwen4-35b-uncensored` | `qwen4-heretic-v3` |

두 스크립트는 Windows와 NVIDIA GPU 환경용입니다. Python의 `psutil`, Basalt, LM Studio의 llama.cpp 런타임, 양쪽 모델과 Heretic v3 어댑터가 필요합니다. 스크립트 상단의 경로와 모델 크기는 해당 배포본에 맞추세요. ComfyUI 대기열에 작업이 있거나 모델을 올리기에 메모리가 부족하면 요청을 보류합니다.

라우터 폴더에 충분히 긴 임의 키를 `orca-router.key`로 생성하고 로컬 공급자 두 곳에 같은 값을 설정합니다. 키, 사용자 설정, 모델 가중치, 런타임, 로그는 배포에 포함하지 않습니다.
