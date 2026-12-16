#!/usr/bin/env bash
set -euo pipefail

repo=$(git rev-parse --show-toplevel)
package=luci-theme-liquidglass
version=${RELEASE_TAG:-${DEV_VERSION:-}}
suffix='(\.(0[1-9]|[1-9][0-9]+))?'
if [[ -z ${RELEASE_TAG:-} ]]; then
    suffix='\.dev(0[1-9]|[1-9][0-9]+)'
fi
if [[ ! $version =~ ^v([0-9]{4})\.([0-9]{2})\.([0-9]{2})${suffix}$ ]]; then
    echo 'Expected vYYYY.MM.DD or vYYYY.MM.DD.01 for releases, vYYYY.MM.DD.dev01 for internal builds' >&2
    exit 1
fi
date -d "${BASH_REMATCH[1]}-${BASH_REMATCH[2]}-${BASH_REMATCH[3]}" >/dev/null
LIQUIDGLASS_PACKAGE_VERSION=${version#v}
if [[ $PACKAGE_FORMAT == apk && $version == *.dev* ]]; then
    # APK uses a named prerelease suffix instead of a dotted dev component.
    LIQUIDGLASS_PACKAGE_VERSION=${LIQUIDGLASS_PACKAGE_VERSION/.dev/_alpha}
fi
export LIQUIDGLASS_PACKAGE_VERSION

work=$(mktemp -d "${RUNNER_TEMP:-/tmp}/liquidglass-sdk.XXXXXXXX")
sdk="openwrt-sdk-${OPENWRT_VERSION}-x86-64_gcc-${SDK_GCC_VERSION}_musl.Linux-x86_64.tar.zst"
base_url="https://downloads.openwrt.org/releases/$OPENWRT_VERSION/targets/x86/64"

cd "$work"
curl --fail --silent --show-error --location --retry 4 --retry-all-errors \
    --output "$sdk" "$base_url/$sdk"
curl --fail --silent --show-error --location --retry 4 --retry-all-errors \
    --output feeds.buildinfo "$base_url/feeds.buildinfo"
printf '%s  %s\n' "$SDK_SHA256" "$sdk" "$FEEDS_SHA256" feeds.buildinfo \
    | sha256sum --check --strict

mkdir sdk
tar --zstd -xf "$sdk" --strip-components=1 -C sdk
cd sdk

# Preserve the SDK's own base feed and use the release's exact revisions for
# the package feeds. Re-index LuCI after adding this standalone theme.
awk '$2 == "base" || $3 == "base"' feeds.conf.default > feeds.conf
cat ../feeds.buildinfo >> feeds.conf
./scripts/feeds update -a

theme="feeds/luci/themes/$package"
mkdir -p "$theme"
git -C "$repo" archive HEAD -- Makefile LICENSE htdocs root ucode | tar -xf - -C "$theme"
./scripts/feeds update -i luci
./scripts/feeds install -p luci "$package"

cat > .config <<'EOF'
# CONFIG_ALL is not set
# CONFIG_ALL_KMODS is not set
# CONFIG_ALL_NONSHARED is not set
CONFIG_PACKAGE_luci-theme-liquidglass=m
EOF
make defconfig
grep -Fx "CONFIG_PACKAGE_${package}=m" .config
make -j"$(nproc)" V=s "package/$package/compile"

mapfile -d '' -t packages < <(find bin/packages -type f -name "$package[-_]*.$PACKAGE_FORMAT" -print0)
if (( ${#packages[@]} != 1 )) || [[ ! -s ${packages[0]} ]]; then
    echo "Expected a single non-empty $PACKAGE_FORMAT package for $package" >&2
    exit 1
fi
mkdir -p "$PACKAGE_OUTPUT"
cp -v -- "${packages[0]}" "$PACKAGE_OUTPUT/"
