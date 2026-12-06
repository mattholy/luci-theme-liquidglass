// SPDX-License-Identifier: Apache-2.0
(function () {
	'use strict';

	const surfaces = document.querySelectorAll('.glass-topbar, .glass-sidebar');
	if (!surfaces.length)
		return;

	const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
	const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');

	for (const surface of surfaces) {
		surface.addEventListener('pointermove', (event) => {
			if (event.pointerType !== 'mouse' || reducedMotion.matches || reducedTransparency.matches)
				return;

			const bounds = surface.getBoundingClientRect();
			surface.style.setProperty('--ag-light-x', (event.clientX - bounds.left) + 'px');
			surface.style.setProperty('--ag-light-y', (event.clientY - bounds.top) + 'px');
		}, { passive: true });

		surface.addEventListener('pointerleave', () => {
			surface.style.removeProperty('--ag-light-x');
			surface.style.removeProperty('--ag-light-y');
		});
	}

	// Blink composites SVG displacement filters on backdrops. Keep the CSS
	// bevel and light blur on engines that can't render this step.
	if (!/\b(?:Chrome|Chromium)\//.test(navigator.userAgent) ||
	    !CSS.supports('backdrop-filter', 'url("#ag-lens")') ||
	    typeof ResizeObserver !== 'function')
		return;

	const svgNamespace = 'http://www.w3.org/2000/svg';
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d');
	if (!context)
		return;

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

	const svg = svgNode('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
	svg.style.position = 'absolute';
	const defs = svgNode('defs', {});
	svg.appendChild(defs);
	document.body.appendChild(svg);

	for (const [index, surface] of Array.from(surfaces).entries()) {
		const id = 'ag-lens-' + index;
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
				surface.style.removeProperty('--ag-refraction');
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
			surface.style.setProperty('--ag-refraction', 'url("#' + id + '") blur(2px)');
		}
		new ResizeObserver(updateLens).observe(surface);
		reducedTransparency.addEventListener('change', updateLens);
	}
})();
