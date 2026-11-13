# 모델 목록 정리 플러그인

OpenCode 2.2.7에서 공급자별 표시 이름과 Google Antigravity 모델 목록을 정리합니다. 별도의 인증이나 계정 연결을 만들지 않습니다.

기존 opencode.json의 plugins 배열에 이 폴더의 file:/// 경로를 추가하세요. 기존 인증 플러그인 항목은 유지합니다.

예: file:///D:/Workspace/LLM/OpenGPT/plugins/model-categories

Google의 각 모델을 한 줄로 표시하고 Low, Medium, High, XHigh를 OpenCode 기본 모델 옵션 메뉴로 제공합니다. 실제 계정 목록에 있는 단계만 표시하며, 선택한 단계는 원본 모델 ID로 연결됩니다. Google 계정의 목록에 Claude가 있는 경우에는 Google 제공 모델로 표시합니다. 별도의 Claude 구독 로그인을 추가하지 않습니다.

CLI 사용 예:

    opencode run --model google/antigravity-gemini-4-argon-medium#high

중간 단계 ID는 표시용 대표 항목입니다. #high는 실제 antigravity-gemini-4-argon-high로 연결됩니다. Flash Low, Argon High 및 기존 Flash High 선택의 자동 전환을 실제 응답과 저장된 모델 메타데이터로 확인했습니다.

기존 세션의 단계가 지정된 모델 ID는 다음 메시지를 보낼 때 대표 항목과 해당 옵션으로 전환됩니다. 세션의 대화 내용은 수정하지 않습니다.

원상복구하려면 plugins 배열에서 이 로컬 플러그인 경로만 제거하고 OpenCode 설정을 다시 불러오세요. 모델 수는 Google 계정과 인증 플러그인의 목록에 따라 달라집니다.

이 플러그인은 OpenCode의 experimental.model.resolve 훅을 사용하므로 OpenCode를 업데이트하면 동작을 다시 확인해야 합니다.
