'use strict';
'require ui';
'require view';

return view.extend({
	render() {
		const form = document.querySelector('form');
		const btn = document.querySelector('button.btn');
		const deviceName = document.body.dataset.deviceName || 'OpenWrt';
		const dlg = ui.showModal(
			[
				E('span', { class: 'login-orb', 'aria-hidden': 'true' }),
				E('span', { class: 'login-device-name' }, [ deviceName ]),
			],
			Array.from(document.querySelectorAll('section > *')),
			'login', 'glass-login'
		);

		form.addEventListener('keypress', (event) => {
			if (event.key === 'Enter')
				btn.click();
		});

		btn.addEventListener('click', () => {
			dlg.querySelectorAll('*').forEach((node) => { node.style.display = 'none'; });
			dlg.appendChild(E('div', { class: 'spinning' }, _('Logging in…')));
			form.submit();
		});

		(document.querySelector('input[type="password"]') || document.querySelector('input')).focus();
		return '';
	},
	addFooter() {},
});
