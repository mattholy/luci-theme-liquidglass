'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

const HELPER = '/usr/libexec/liquidglass-config';
const ICON_UPLOAD = '/tmp/liquidglass-icon.upload';
const WALLPAPER_UPLOAD = '/tmp/liquidglass-wallpaper.upload';
const ASSETS = '/luci-static/liquidglass';
const RELEASE_URL = 'https://github.com/mattholy/luci-theme-liquidglass/releases/latest';

function cleanVersion(value) {
	return String(value || '').trim().replace(/^v/i, '').replace(/-r\d+$/, '');
}

function assetVersion() {
	const version = uci.get('liquidglass', 'global', 'asset_version');
	return /^\d+$/.test(version) ? version : '0';
}

async function runHelper(action) {
	const result = await fs.exec(HELPER, [ action ]);
	if (result.code !== 0)
		throw new Error(result.stderr?.trim() || _('主题操作失败。'));
	return result.stdout?.trim() || '';
}

return view.extend({
	load() {
		document.head.appendChild(E('link', { rel: 'stylesheet', href: ASSETS + '/config.css' }));
		return Promise.all([
			uci.load('liquidglass'),
			L.resolveDefault(runHelper('version'), ''),
		]);
	},

	notifyError(error) {
		ui.addNotification(null, E('p', {}, [ error.message || String(error) ]), 'error');
	},

	handleCheckUpdate(statusNode, latestNode, ev) {
		const button = ev.currentTarget;
		button.disabled = true;
		button.classList.add('spinning');
		statusNode.textContent = _('正在连接 GitHub Releases…');

		return runHelper('check-update').then((latest) => {
			if (!latest)
				throw new Error(_('GitHub 没有返回可用的 Release 版本。'));

			latestNode.textContent = latest;
			statusNode.textContent = cleanVersion(latest) === cleanVersion(this.currentVersion)
				? _('当前已是最新稳定版。')
				: _('发现不同版本，请打开发布页查看并按设备软件包格式更新。');
		}).catch((error) => {
			statusNode.textContent = _('检查失败：%s').format(error.message || error);
		}).finally(() => {
			button.disabled = false;
			button.classList.remove('spinning');
		});
	},

	handleUpload(kind) {
		const isIcon = kind === 'icon';
		const path = isIcon ? ICON_UPLOAD : WALLPAPER_UPLOAD;
		const action = isIcon ? 'apply-icon' : 'apply-wallpaper';

		return ui.uploadFile(path).then(() => runHelper(action)).then(() => {
			ui.addNotification(null, E('p', {}, [ isIcon ? _('统一图标已应用。') : _('自定义壁纸已应用。') ]), 'info');
			window.setTimeout(() => window.location.reload(), 450);
		}).catch((error) => {
			if (!/cancel/i.test(error.message || ''))
				this.notifyError(error);
		});
	},

	handleReset(kind) {
		return runHelper(kind === 'icon' ? 'reset-icon' : 'reset-wallpaper').then(() => {
			window.location.reload();
		}).catch(this.notifyError.bind(this));
	},

	renderUpdateCard() {
		const latestNode = E('dd', {}, [ _('尚未检查') ]);
		const statusNode = E('p', { class: 'liquidglass-settings-status' }, [ _('点击按钮后通过 GitHub Releases 检查。') ]);

		return E('section', { class: 'cbi-section liquidglass-settings-card' }, [
			E('h3', {}, [ _('主题更新') ]),
			E('dl', { class: 'liquidglass-version-list' }, [
				E('dt', {}, [ _('当前版本') ]), E('dd', {}, [ this.currentVersion ]),
				E('dt', {}, [ _('最新稳定版') ]), latestNode,
			]),
			E('div', { class: 'liquidglass-settings-actions' }, [
				E('button', { class: 'btn cbi-button cbi-button-action', click: this.handleCheckUpdate.bind(this, statusNode, latestNode) }, [ _('检查更新') ]),
				E('a', { class: 'btn cbi-button', href: RELEASE_URL, target: '_blank', rel: 'noreferrer' }, [ _('查看发布页') ]),
			]),
			statusNode,
		]);
	},

	renderIconCard() {
		const enabled = uci.get('liquidglass', 'global', 'custom_icon') === '1';
		const source = enabled
			? ASSETS + '/custom/icon.png?v=' + assetVersion()
			: ASSETS + '/logo.png';

		return E('section', { class: 'cbi-section liquidglass-settings-card' }, [
			E('h3', {}, [ _('统一图标') ]),
			E('p', { class: 'liquidglass-settings-note' }, [ _('上传一张 PNG，同时用于网页图标、主界面左上角和登录页 Logo。最大 1 MiB。') ]),
			E('div', { class: 'liquidglass-asset-preview' }, [ E('img', { src: source, alt: _('当前图标') }) ]),
			E('div', { class: 'liquidglass-settings-actions' }, [
				E('button', { class: 'btn cbi-button cbi-button-action', click: this.handleUpload.bind(this, 'icon') }, [ _('上传 PNG…') ]),
				E('button', { class: 'btn cbi-button cbi-button-negative', disabled: !enabled, click: this.handleReset.bind(this, 'icon') }, [ _('恢复默认') ]),
			]),
		]);
	},

	renderWallpaperCard() {
		const extension = uci.get('liquidglass', 'global', 'wallpaper_ext');
		const uploaded = [ 'png', 'jpg', 'gif', 'webp' ].includes(extension);
		const enabled = uploaded && uci.get('liquidglass', 'global', 'custom_wallpaper') === '1';
		const style = enabled
			? 'background-image:url("' + ASSETS + '/custom/wallpaper.' + extension + '?v=' + assetVersion() + '")'
			: '';

		return E('section', { class: 'cbi-section liquidglass-settings-card' }, [
			E('h3', {}, [ _('自定义壁纸') ]),
			E('p', { class: 'liquidglass-settings-note' }, [ _('支持 PNG、JPEG、GIF 和 WebP，最大 8 MiB；上传后应用到登录页和管理界面。') ]),
			E('div', { class: 'liquidglass-asset-preview liquidglass-wallpaper-preview', style }, [ enabled ? '' : _('当前使用主题默认背景') ]),
			E('div', { class: 'liquidglass-settings-actions' }, [
				E('button', { class: 'btn cbi-button cbi-button-action', click: this.handleUpload.bind(this, 'wallpaper') }, [ _('上传壁纸…') ]),
				E('button', { class: 'btn cbi-button cbi-button-negative', disabled: !uploaded, click: this.handleReset.bind(this, 'wallpaper') }, [ _('恢复默认') ]),
			]),
		]);
	},

	render(data) {
		this.currentVersion = data[1] || _('未知');

		const map = new form.Map('liquidglass');
		const section = map.section(form.NamedSection, 'global', 'global', _('主题配置'));
		let option = section.option(form.ListValue, 'login_style', _('登录页布局'), _('选择左侧栏或居中的紧凑玻璃卡片，下次打开登录页时生效。'));
		option.value('sidebar', _('侧栏'));
		option.value('card', _('居中小卡片'));
		option.default = 'card';
		option.rmempty = false;

		option = section.option(form.Flag, 'custom_wallpaper', _('使用自定义壁纸'), _('关闭后保留已上传文件，但暂时恢复主题默认背景。'));
		option.default = '0';
		option.rmempty = false;

		return map.render().then((mapNode) => E('div', { class: 'cbi-map' }, [
			E('div', { class: 'liquidglass-settings-intro' }, [
				E('h2', {}, [ _('液态玻璃') ]),
			]),
			E('div', { class: 'liquidglass-settings-grid' }, [ this.renderUpdateCard(), this.renderIconCard(), this.renderWallpaperCard() ]),
			mapNode,
		]));
	},
});
