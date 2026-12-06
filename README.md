# LuCI Apple Glass

一个面向现代 OpenWrt LuCI 的液态玻璃主题。它使用原生 CSS 和少量 LuCI JavaScript，不依赖外部字体、CDN 或运行时网络请求。

## 特性

- 自适应系统浅色 / 深色模式
- 无描边的导航玻璃以透明底色、低模糊和局部反光呈现，Chromium 浏览器额外启用轻微的边缘折射
- 桌面端玻璃侧边栏，移动端抽屉导航，内置 Font Awesome Free 菜单图标
- 覆盖 LuCI 常用表单、表格、状态卡片、弹窗、标签页和登录页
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

## 本地构建与实机验证

开发时用本地 OpenWrt SDK 构建当前工作区，在测试路由器 `gate` 上验证后再提交和推送。当前 `gate` 使用 `opkg`，所以开发测试构建 IPK。

在 Linux 或 WSL 的 OpenWrt 24.10 SDK 根目录执行以下命令。把 `theme_repo` 改成本地主题仓库的绝对路径：

```sh
theme_repo=/path/to/luci-theme-liquidglass
theme_feed=feeds/luci/themes/luci-theme-appleglass
./scripts/feeds update -a
mkdir -p "$theme_feed"
cp "$theme_repo/Makefile" "$theme_repo/LICENSE" "$theme_feed/"
for dir in htdocs root ucode; do
    mkdir -p "$theme_feed/$dir"
    rsync -a --delete "$theme_repo/$dir/" "$theme_feed/$dir/"
done
./scripts/feeds update -i luci
./scripts/feeds install -p luci luci-theme-appleglass
make menuconfig
```

在 `LuCI > Themes` 中将 `luci-theme-appleglass` 选为模块。每次修改后重新同步主题文件，再构建：

```sh
make package/luci-theme-appleglass/clean
make package/luci-theme-appleglass/compile V=s
```

在 `bin/packages` 找到生成的 IPK，上传到 `gate:/mnt/sda1` 并从该路径安装：

```sh
ipk=/path/to/luci-theme-appleglass_VERSION_all.ipk
remote_ipk="/mnt/sda1/${ipk##*/}"
scp -O "$ipk" "gate:$remote_ipk"
ssh gate "opkg install '$remote_ipk'"
```

重新安装同版本时用 `opkg --force-reinstall install`。安装后打开 LuCI，验证登录页和本次改动涉及的页面。

## 手动安装（开发测试）

把文件复制到路由器上的对应路径：

```text
htdocs/*  -> /www/
ucode/*   -> /usr/share/ucode/luci/
root/*    -> /
```

然后执行：

```sh
uci set luci.themes.AppleGlass='/luci-static/appleglass'
uci set luci.main.mediaurlbase='/luci-static/appleglass'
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
htdocs/luci-static/appleglass/                 CSS、图标与玻璃效果脚本
htdocs/luci-static/resources/                  菜单和登录视图脚本
ucode/template/themes/appleglass/              LuCI 页面模板
root/etc/uci-defaults/                         主题注册脚本
Makefile                                       OpenWrt 软件包定义
```

## 定制颜色

主要颜色、玻璃透明度、圆角与阴影都位于 `cascade.css` 顶部的 `:root` 和 `:root[data-darkmode="true"]` 变量中。

## 许可

Apache License 2.0。模板与菜单结构参考 OpenWrt LuCI 的 `luci-theme-bootstrap`，保留了原始版权声明。

菜单图标来自 [Font Awesome Free 6.7.2](https://github.com/FortAwesome/Font-Awesome/tree/6.7.2/svgs/solid)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。主题使用 CSS 为原始 SVG 图形着色。
