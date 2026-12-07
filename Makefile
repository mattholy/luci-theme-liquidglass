# SPDX-License-Identifier: Apache-2.0

include $(TOPDIR)/rules.mk

LUCI_NAME:=luci-theme-appleglass
LUCI_TITLE:=Liquid Glass Theme
LUCI_DEPENDS:=+luci-base
LUCI_DESCRIPTION:=A responsive liquid-glass theme for the LuCI web interface.
LUCI_MINIFY_CSS:=0

ifneq ($(LIQUIDGLASS_PACKAGE_VERSION),)
PKG_VERSION:=$(LIQUIDGLASS_PACKAGE_VERSION)
endif

PKG_LICENSE:=Apache-2.0
PKG_MAINTAINER:=Apple Glass Theme contributors

define Build/Prepare/luci-theme-appleglass
	chmod 0755 $(PKG_BUILD_DIR)/root/usr/libexec/appleglass-config
	chmod 0644 $(PKG_BUILD_DIR)/root/etc/config/appleglass
endef

define Package/luci-theme-appleglass/conffiles
/etc/config/appleglass
endef

define Package/luci-theme-appleglass/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.AppleGlass
	uci commit luci
}
endef

include ../../luci.mk

# call BuildPackage - OpenWrt buildroot signature
