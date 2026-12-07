#!/usr/bin/env bash
set -euo pipefail

repo=$(git rev-parse --show-toplevel)
package=luci-theme-liquidglass
tag=${RELEASE_TAG:-}
if [[ $tag =~ ^v?([0-9]+\.[0-9]+\.[0-9]+(\.[0-9]+)?)$ ]]; then
    export LIQUIDGLASS_PACKAGE_VERSION=${BASH_REMATCH[1]}
else
    commit_time=$(git -C "$repo" show -s --format=%ct HEAD)
    LIQUIDGLASS_PACKAGE_VERSION=$(date -u -d "@$commit_time" '+0.%Y%m%d.%H%M%S')
    export LIQUIDGLASS_PACKAGE_VERSION
fi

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
