// SPDX-License-Identifier: Apache-2.0
(function () {
	'use strict';

	const surfaces = document.querySelectorAll('.glass-topbar, .glass-sidebar');
	if (!surfaces.length)
		return;

	const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
	const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
	const highlightRange = 160;
	const highlights = new Map();
	let pointer;
	let light;
	let lastFrame;
	let highlightFrame = 0;

	// Smooth small movements at any refresh rate. Limit lag during fast sweeps.
	function followPointer(now) {
		if (!pointer || reducedMotion.matches || reducedTransparency.matches)
			return null;
		if (!light)
			return pointer;

		const dx = light.x - pointer.x;
		const dy = light.y - pointer.y;
		const distance = Math.hypot(dx, dy);
		if (distance < .25)
			return pointer;

		const remaining = Math.min(56 / distance, Math.exp(-Math.min(now - lastFrame, 32) / 38));
		queueHighlightUpdate();
		return { x: pointer.x + dx * remaining, y: pointer.y + dy * remaining };
	}

	function updateHighlights(now) {
		highlightFrame = 0;
		const updates = [];
		light = followPointer(now);
		lastFrame = now;

		for (const [surface, lit] of highlights) {
			let strength = 0;
			let x, y;
			if (light) {
				const bounds = surface.getBoundingClientRect();
				x = light.x - bounds.left;
				y = light.y - bounds.top;
				const distance = Math.hypot(
					Math.max(-x, x - bounds.width, 0),
					Math.max(-y, y - bounds.height, 0)
				);
				if (distance < highlightRange && bounds.width && bounds.height &&
				    getComputedStyle(surface).visibility === 'visible') {
					const proximity = 1 - distance / highlightRange;
					strength = proximity * proximity * (3 - 2 * proximity);
				}
			}
			if (strength || lit)
				updates.push({ surface, strength, x, y });
		}

		for (const { surface, strength, x, y } of updates) {
			if (strength) {
				surface.style.setProperty('--lg-light-x', x + 'px');
				surface.style.setProperty('--lg-light-y', y + 'px');
			}
			surface.style.setProperty('--lg-light-strength', strength.toFixed(3));
			highlights.set(surface, strength > 0);
		}
	}

	function queueHighlightUpdate() {
		if (!highlightFrame)
			highlightFrame = requestAnimationFrame(updateHighlights);
	}

	function clearPointer() {
		pointer = null;
		light = null;
		queueHighlightUpdate();
	}

	document.addEventListener('pointermove', (event) => {
		if (event.pointerType !== 'mouse' || event.target.closest?.('#modal_overlay')) {
			if (pointer)
				clearPointer();
			return;
		}
		if (reducedMotion.matches || reducedTransparency.matches)
			return;
		pointer = { x: event.clientX, y: event.clientY };
		queueHighlightUpdate();
	}, { passive: true });
	document.documentElement.addEventListener('pointerleave', clearPointer);
	document.addEventListener('pointercancel', clearPointer);
	window.addEventListener('blur', clearPointer);
	window.addEventListener('resize', queueHighlightUpdate, { passive: true });
	reducedMotion.addEventListener('change', clearPointer);
	reducedTransparency.addEventListener('change', clearPointer);

	function trackHighlight(surface, signal) {
		highlights.set(surface, false);
		if (pointer)
			queueHighlightUpdate();

		signal.addEventListener('abort', () => {
			highlights.delete(surface);
			surface.style.removeProperty('--lg-light-x');
			surface.style.removeProperty('--lg-light-y');
			surface.style.removeProperty('--lg-light-strength');
		}, { once: true });
	}

	// Blink composites SVG displacement filters on backdrops. Keep the CSS
	// bevel and light blur on engines that can't render this step.
	const canRefract = /\b(?:Chrome|Chromium)\//.test(navigator.userAgent) &&
		CSS.supports('backdrop-filter', 'url("#lg-lens")') &&
		typeof ResizeObserver === 'function';
	const svgNamespace = 'http://www.w3.org/2000/svg';
	const canvas = canRefract ? document.createElement('canvas') : null;
	const context = canvas?.getContext('2d');

	function svgNode(name, attributes) {
		const node = document.createElementNS(svgNamespace, name);
		for (const [key, value] of Object.entries(attributes))
			node.setAttribute(key, value);
		return node;
	}

	// Encode the rounded rectangle's outward normal in red and green.
	// The center is neutral. A narrow band near the curved rim samples
	// adjacent backdrop pixels to bend lines crossing the glass.
	function drawMap(width, height, radius) {
		canvas.width = Math.min(width, 1024);
		canvas.height = Math.min(height, 720);
		const image = context.createImageData(canvas.width, canvas.height);
		const rim = Math.min(15, radius);
		for (let y = 0; y < canvas.height; y++) {
			const dy = (y + 0.5) * height / canvas.height - height / 2;
			const cornerY = Math.abs(dy) - height / 2 + radius;
			for (let x = 0; x < canvas.width; x++) {
				const dx = (x + 0.5) * width / canvas.width - width / 2;
				const cornerX = Math.abs(dx) - width / 2 + radius;
				const nx = Math.max(cornerX, 0);
				const ny = Math.max(cornerY, 0);
				const length = Math.hypot(nx, ny);
				const depth = radius - length - Math.min(Math.max(cornerX, cornerY), 0);
				let bend = 0;
				if (depth < rim) {
					const position = Math.max(0, depth / rim);
					bend = Math.sin(Math.PI * (0.13 + 0.87 * position)) * 117;
				}
				const offset = (y * canvas.width + x) * 4;
				image.data[offset] = 128 + (length ? nx / length : 0) * Math.sign(dx) * bend;
				image.data[offset + 1] = 128 + (length ? ny / length : 0) * Math.sign(dy) * bend;
				image.data[offset + 3] = 255;
			}
		}
		context.putImageData(image, 0, 0);
		return canvas.toDataURL('image/png');
	}

	const defs = context ? svgNode('defs', {}) : null;
	if (defs) {
		const svg = svgNode('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
		svg.style.position = 'absolute';
		svg.appendChild(defs);
		document.body.appendChild(svg);
	}

	let nextLensId = 0;
	function trackRefraction(surface, signal) {
		const id = 'lg-lens-' + nextLensId++;
		const filter = svgNode('filter', {
			id, x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB',
		});
		const map = svgNode('feImage', { result: 'rim', preserveAspectRatio: 'none' });
		filter.append(map, svgNode('feDisplacementMap', {
			in: 'SourceGraphic', in2: 'rim', scale: 16, xChannelSelector: 'R', yChannelSelector: 'G',
		}));
		defs.appendChild(filter);

		let previousSize;
		function updateLens() {
			if (reducedTransparency.matches) {
				surface.style.removeProperty('--lg-refraction');
				return;
			}
			const width = surface.offsetWidth;
			const height = surface.offsetHeight;
			const radius = Math.min(parseFloat(getComputedStyle(surface).borderTopLeftRadius), width / 2, height / 2);
			if (!radius)
				return;

			const size = width + 'x' + height + '/' + radius;
			if (previousSize !== size) {
				map.setAttribute('width', width);
				map.setAttribute('height', height);
				map.setAttribute('href', drawMap(width, height, radius));
				previousSize = size;
			}
			surface.style.setProperty('--lg-refraction', 'url("#' + id + '") blur(2px)');
		}
		const observer = new ResizeObserver(updateLens);
		observer.observe(surface);
		reducedTransparency.addEventListener('change', updateLens, { signal });
		signal.addEventListener('abort', () => {
			observer.disconnect();
			filter.remove();
			surface.style.removeProperty('--lg-refraction');
		}, { once: true });
	}

	function trackSurface(surface) {
		const controller = new AbortController();
		trackHighlight(surface, controller.signal);
		if (defs)
			trackRefraction(surface, controller.signal);
		return controller;
	}

	surfaces.forEach(trackSurface);

	const main = document.getElementById('maincontent');
	if (!main)
		return;

	const pageActions = ':is(.cbi-page-actions, .actions:has(> :is(.cbi-button-apply, .cbi-button-save, .cbi-button-reset)))';
	const footerSelector = `:scope > ${pageActions}, :scope > form > ${pageActions}`;
	let actions;
	let actionsSurface;

	function updateActionHeight() {
		if (actions)
			document.documentElement.style.setProperty('--lg-action-height', `${actions.offsetHeight}px`);
	}

	const actionSize = typeof ResizeObserver === 'function' ? new ResizeObserver(updateActionHeight) : null;
	function updateActionBar() {
		const footer = main.querySelector('#view')?.querySelector(footerSelector) ?? main.querySelector(footerSelector);
		if (footer === actions)
			return;

		if (actions) {
			actionSize?.unobserve(actions);
			actionsSurface.abort();
			actions.classList.remove('glass-page-actions');
		}

		actions = footer;
		if (actions) {
			actions.classList.add('glass-page-actions');
			actionsSurface = trackSurface(actions);
			actionSize?.observe(actions);
			updateActionHeight();
		} else {
			document.documentElement.style.removeProperty('--lg-action-height');
		}
	}

	new MutationObserver(updateActionBar).observe(main, { childList: true, subtree: true });
	updateActionBar();

	// LuCI scrolls the dropdown's parent on touch. A fixed bar stays in view.
	if ('ontouchstart' in window && typeof L !== 'undefined') {
		L.require('ui').then(ui => {
			const getScrollParent = ui.Dropdown.prototype.getScrollParent;
			ui.Dropdown.prototype.getScrollParent = function (element) {
				return element.closest('.glass-page-actions') ?? getScrollParent.call(this, element);
			};
		});
	}
})();
