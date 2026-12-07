'use strict';
'require baseclass';
'require ui';

return baseclass.extend({
	__init__() {
		ui.menu.load().then((tree) => this.render(tree));
	},

	render(tree) {
		let node = tree;
		let url = '';

		this.renderModeMenu(tree);

		if (L.env.dispatchpath.length >= 3) {
			for (let i = 0; i < 3 && node; i++) {
				node = node.children[L.env.dispatchpath[i]];
				url += (url ? '/' : '') + L.env.dispatchpath[i];
			}
			if (node)
				this.renderTabMenu(node, url);
		}

		this.bindNavigation();
	},

	renderTabMenu(tree, url, level) {
		const container = document.querySelector('#tabmenu');
		const ul = E('ul', { class: 'tabs' });
		const children = ui.menu.getChildren(tree);
		let activeNode = null;

		children.forEach((child) => {
			const isActive = L.env.dispatchpath[3 + (level || 0)] === child.name;
			ul.appendChild(E('li', { class: `tabmenu-item-${child.name} ${isActive ? 'active' : ''}` }, [
				E('a', { href: L.url(url, child.name) }, [_(child.title)]),
			]));
			if (isActive)
				activeNode = child;
		});

		if (!ul.children.length)
			return E([]);

		container.appendChild(ul);
		container.style.display = '';
		if (activeNode)
			this.renderTabMenu(activeNode, `${url}/${activeNode.name}`, (level || 0) + 1);
		return ul;
	},

	renderMainMenu(tree, url, level) {
		const ul = level ? E('ul', { class: 'dropdown-menu' }) : document.querySelector('#topmenu');
		const children = ui.menu.getChildren(tree);

		if (!children.length || level > 1)
			return E([]);

		children.forEach((child) => {
			const submenu = this.renderMainMenu(child, `${url}/${child.name}`, (level || 0) + 1);
			const hasChildren = !!submenu.firstElementChild;
			const isActive = L.env.dispatchpath[(level || 0) + 1] === child.name;
			const li = E('li', {
				class: `${hasChildren && !level ? 'dropdown ' : ''}${isActive ? 'active ' : ''}menu-item-${child.name}`,
			}, [
				E('a', {
					class: hasChildren && !level ? 'menu' : '',
					href: hasChildren ? '#' : L.url(url, child.name),
					'aria-expanded': hasChildren ? String(isActive) : null,
				}, [_(child.title)]),
				submenu,
			]);
			if (isActive && hasChildren)
				li.classList.add('open');
			ul.appendChild(li);
		});

		ul.style.display = '';
		return ul;
	},

	renderModeMenu(tree) {
		const ul = document.querySelector('#modemenu');
		const children = ui.menu.getChildren(tree);

		children.forEach((child, index) => {
			const isActive = L.env.requestpath.length ? child.name === L.env.requestpath[0] : index === 0;
			ul.appendChild(E('li', { class: isActive ? 'active' : '' }, [
				E('a', { href: L.url(child.name) }, [_(child.title)]),
			]));
			if (isActive)
				this.renderMainMenu(child, child.name);
		});

		if (ul.children.length > 1)
			ul.style.display = '';
	},

	bindNavigation() {
		const body = document.body;
		const toggle = document.querySelector('.glass-nav-toggle');
		const scrim = document.querySelector('.glass-scrim');
		const close = () => {
			body.classList.remove('nav-open');
			toggle?.setAttribute('aria-expanded', 'false');
		};

		toggle?.addEventListener('click', () => {
			const open = body.classList.toggle('nav-open');
			toggle.setAttribute('aria-expanded', String(open));
		});
		scrim?.addEventListener('click', close);
		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape')
				close();
		});

		document.querySelectorAll('#topmenu > li.dropdown > a.menu').forEach((anchor) => {
			anchor.addEventListener('click', (event) => {
				event.preventDefault();
				const item = anchor.parentElement;
				const open = item.classList.toggle('open');
				anchor.setAttribute('aria-expanded', String(open));
			});
		});

		document.querySelectorAll('#topmenu .dropdown-menu a').forEach((anchor) => {
			anchor.addEventListener('click', close);
		});
	},
});
