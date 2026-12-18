# Orca desktop customizations

This patch applies the desktop and chat UI customizations to Orca v1.4.289.
The patch includes the modified images, font assets, and the font license.

Run these commands from a clean directory on macOS, Linux, or Git Bash.

```sh
git clone --depth 1 --branch v1.4.289 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch codex/orca-custom https://github.com/iismn/OpenGPT.git orca-customizations
cd orca
git apply --check ../orca-customizations/orca-custom.patch
git apply ../orca-customizations/orca-custom.patch
```

The upstream checkout provides the build instructions and license. See [the upstream project](https://github.com/stablyai/orca/tree/v1.4.289).
