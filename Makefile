# SPDX-License-Identifier: Apache-2.0

include $(TOPDIR)/rules.mk

LUCI_NAME:=luci-theme-liquidglass
LUCI_TITLE:=Liquid Glass Theme
LUCI_DEPENDS:=+luci-base
LUCI_DESCRIPTION:=A responsive liquid-glass theme for the LuCI web interface.
LUCI_MINIFY_CSS:=0

ifneq ($(LIQUIDGLASS_PACKAGE_VERSION),)
PKG_VERSION:=$(LIQUIDGLASS_PACKAGE_VERSION)
endif

PKG_LICENSE:=Apache-2.0
PKG_MAINTAINER:=Liquid Glass Theme contributors

define Build/Prepare/luci-theme-liquidglass
	chmod 0755 $(PKG_BUILD_DIR)/root/usr/libexec/liquidglass-config
	chmod 0644 $(PKG_BUILD_DIR)/root/etc/config/liquidglass
endef

define Package/luci-theme-liquidglass/conffiles
/etc/config/liquidglass
endef

define Package/luci-theme-liquidglass/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.LiquidGlass
	uci commit luci
}
endef

include ../../luci.mk

# call BuildPackage - OpenWrt buildroot signature
