# ORCA-Minimal

Orca v1.4.323용 Windows 패치입니다. [Mac 버전](https://github.com/iismn/ORCA-Minimal/tree/Mac)의 모델 선택기와 창 배경 설정을 반영했습니다.

[Windows 앱 아이콘 다운로드](./orca-minimal.ico?raw=1)

새로 빌드하면 Windows 앱과 설치·제거 프로그램에 같은 아이콘이 들어갑니다. 기존 서명본의 관리자 권한 승인 창에는 원래 아이콘이 표시됩니다.

## 패치 적용

```sh
git -c core.autocrlf=false clone --depth 1 --branch v1.4.323 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch codex/orca-custom https://github.com/iismn/ORCA-Minimal.git orca-minimal
cd orca
git -c core.autocrlf=false apply --check ../orca-minimal/orca-custom.patch
git -c core.autocrlf=false apply ../orca-minimal/orca-custom.patch
```

[빌드 안내](https://github.com/stablyai/orca/blob/v1.4.323/.github/CONTRIBUTING.md) · [라이선스](./LICENSE)
