'use strict';
'require ui';
'require view';

return view.extend({
	render() {
		const form = document.querySelector('form');
		const btn = document.querySelector('button.btn');
		const dlg = ui.showModal(
			_('Welcome back'),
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
