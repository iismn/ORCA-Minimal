<div align="center">

# ORCA-Minimal

Codex · Antigravity · OpenCode 2

<img src="docs/images/hero.gif" alt="Orca의 새 봇 화면에서 3D 아바타 다섯 가지를 차례로 고르는 모습" width="800">

**한 채팅 화면에서 모델을 고르고, 흑백 테마와 3D 아바타로 작업 공간을 꾸미세요.**

**[패치 적용 안내](#패치-적용)**

Orca v1.4.314 기반 · 데스크톱 UI 패치

[모델 선택](#모델-선택) · [화면](#화면) · [문제 신고](https://github.com/iismn/ORCA-Minimal/issues)

</div>

## 모델 선택

채팅 입력창의 모델 선택기에서 연결한 **Codex**, **Antigravity**, **OpenCode 2** 모델을 검색하세요. 왼쪽 아이콘으로 공급자를 바꿔도 목록 크기가 유지됩니다. 상태 표시줄의 사용량은 남은 비율로 표시할 수 있습니다.

## 화면

| 다크 테마 | 라이트 테마 |
| :---: | :---: |
| <img src="docs/images/orca-dark.png" width="640" alt="다크 테마의 Orca 시작 화면"> | <img src="docs/images/orca-light.png" width="640" alt="라이트 테마의 모양 설정"> |

**설정 → 모양**에서 테마와 창 배경을 바꿀 수 있습니다. **새 봇**을 만들 때는 3D 아바타 5종 중 하나가 기본으로 선택되며, 원하는 아바타로 바꿀 수 있습니다.

## 패치 적용

Orca **v1.4.314** 소스에 패치를 적용한 뒤 빌드합니다. [패치 파일](https://github.com/iismn/ORCA-Minimal/blob/codex/orca-custom/orca-custom.patch) · [원본 Orca 빌드 안내](https://github.com/stablyai/orca/blob/v1.4.314/.github/CONTRIBUTING.md)

<details>
<summary><strong>적용 명령</strong></summary>

```sh
git clone --depth 1 --branch v1.4.314 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch codex/orca-custom https://github.com/iismn/ORCA-Minimal.git orca-minimal
cd orca
git apply --check ../orca-minimal/orca-custom.patch
git apply ../orca-minimal/orca-custom.patch
```

</details>
