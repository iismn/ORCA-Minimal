# Orca desktop customizations

This patch applies the customized Orca UI to upstream Orca v1.4.314. It includes the black and white themes, the unified model picker and provider icons, the remaining-quota display, sidebar fold fixes, and five transparent 3D Orca Bots avatars. New bots start with a random 3D avatar, and a picture you pick takes precedence.

Run these commands from a clean directory on macOS, Linux, or Git Bash.

```sh
git clone --depth 1 --branch v1.4.314 https://github.com/stablyai/orca.git orca
git clone --depth 1 --branch codex/orca-custom https://github.com/iismn/OpenGPT.git orca-customizations
cd orca
git apply --check ../orca-customizations/orca-custom.patch
git apply ../orca-customizations/orca-custom.patch
```

See the [Orca v1.4.314 source](https://github.com/stablyai/orca/tree/v1.4.314) for build instructions and licensing.
