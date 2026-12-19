# ORCA-Minimal

Orca v1.4.314에 적용하는 데스크톱 UI 패치입니다.

## 패치 적용

```sh
git clone --depth 1 --branch v1.4.314 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch codex/orca-custom https://github.com/iismn/ORCA-Minimal.git orca-minimal
cd orca
git apply --check ../orca-minimal/orca-custom.patch
git apply ../orca-minimal/orca-custom.patch
```

[빌드 안내](https://github.com/stablyai/orca/blob/v1.4.314/.github/CONTRIBUTING.md) · [라이선스](./LICENSE)
