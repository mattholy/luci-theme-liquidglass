# LuCI 液态玻璃

一个面向现代 OpenWrt LuCI 的液态玻璃主题。它使用原生 CSS 和少量 LuCI JavaScript，页面资源由路由器本地提供。

## 特性

- 自适应系统浅色 / 深色模式
- 无描边的导航玻璃以透明底色、低模糊和局部反光呈现，Chromium 浏览器额外启用轻微的边缘折射
- 桌面端玻璃侧边栏，移动端抽屉导航，内置 Font Awesome Free 菜单图标
- 覆盖 LuCI 常用表单、表格、状态卡片、弹窗、标签页和登录页
- 在「系统 → 液态玻璃」切换登录页布局、上传壁纸和统一图标，以及检查 GitHub Release
- 支持减少动态效果和透明度，提供轻模糊和实色回退样式
- 面向 ucode LuCI（OpenWrt 24.10 / 25.12 及更新版本）

## Release 安装包

在 GitHub 发布 Release 时，Actions 会构建该 Release 标签指向的代码，并把两个安装包附到 **Assets**。

| OpenWrt 系列 | 构建 SDK | 安装包 |
| --- | --- | --- |
| 25.12 | 25.12.6 | `.apk` |
| 24.10 | 24.10.8 | `.ipk` |

本主题只有静态资源和 ucode 模板，包的架构为 `noarch` 或 `all`。请按路由器的 OpenWrt 系列选择格式。建议使用 `v1.2.3` 形式的 Release 标签，包版本会取标签的数字部分。其他标签及测试构建使用提交的 UTC 时间作为包版本。

普通推送不触发打包。在 **Actions → Build OpenWrt packages → Run workflow** 可手动构建，产物可在对应运行记录的 **Artifacts** 下载。

### 从旧包名迁移

新包名为 `luci-theme-liquidglass`，包管理器会把它视为独立的包。已有安装时，先备份旧主题的 UCI 配置和自定义图片，将 LuCI 切回设备自带主题，再卸载旧包并安装新包。需要沿用原设置时，可把备份的配置恢复至 `/etc/config/liquidglass`，自定义图片恢复至 `/www/luci-static/liquidglass/custom/`。

## 在 OpenWrt 源码中构建

将本目录复制到 LuCI feed：

```sh
cp -r luci-theme-liquidglass feeds/luci/themes/
./scripts/feeds update luci
./scripts/feeds install luci-theme-liquidglass
make menuconfig
```

然后在 `LuCI > Themes` 中选择 `luci-theme-liquidglass`，再构建：

```sh
make package/luci-theme-liquidglass/compile V=s
```

## 手动安装（开发测试）

把文件复制到路由器上的对应路径：

```text
htdocs/*  -> /www/
ucode/*   -> /usr/share/ucode/luci/
root/*    -> /
```

然后执行：

```sh
uci set luci.themes.LiquidGlass='/luci-static/liquidglass'
uci set luci.main.mediaurlbase='/luci-static/liquidglass'
uci commit luci
rm -f /tmp/luci-indexcache*
/etc/init.d/uhttpd restart
```

浏览器端建议执行一次强制刷新。恢复默认主题：

```sh
uci set luci.main.mediaurlbase='/luci-static/bootstrap'
uci commit luci
```

## 目录结构

```text
htdocs/luci-static/liquidglass/                 CSS、图标与玻璃效果脚本
htdocs/luci-static/resources/                  菜单和登录视图脚本
ucode/template/themes/liquidglass/              LuCI 页面模板
root/etc/uci-defaults/                         主题注册脚本
Makefile                                       OpenWrt 软件包定义
```

## 定制颜色

主要颜色、玻璃透明度、圆角与阴影都位于 `cascade.css` 顶部的 `:root` 和 `:root[data-darkmode="true"]` 变量中。

## 许可

Apache License 2.0。模板与菜单结构参考 OpenWrt LuCI 的 `luci-theme-bootstrap`，保留了原始版权声明。

菜单图标来自 [Font Awesome Free 6.7.2](https://github.com/FortAwesome/Font-Awesome/tree/6.7.2/svgs/solid)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。主题使用 CSS 为原始 SVG 图形着色。
