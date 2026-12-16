// SPDX-License-Identifier: Apache-2.0
'use strict';
'require baseclass';
'require form';

return baseclass.extend({
	__init__() {
		const save = form.Map.prototype.save;

		// LuCI calls save silently from the grid editor and discards its rejection.
		form.Map.prototype.save = function (callback, silent) {
			const map = this.root;
			const modal = map?.closest('#modal_overlay > .cbi-modal');
			const actions = modal?.querySelector(':scope > .button-row');
			if (!silent || !actions)
				return save.call(this, callback, silent);

			actions.querySelector('.modal-save-error')?.remove();
			return Promise.resolve().then(() => save.call(this, callback, silent)).catch((error) => {
				if (actions.isConnected && !map.classList.contains('hidden') &&
				    document.body.classList.contains('modal-overlay-active')) {
					const message = E('p', { class: 'modal-save-error', role: 'alert' }, [
						_('An error occurred while saving the form:'), ' ', error?.message ?? String(error),
					]);
					actions.prepend(message);
					actions.addEventListener('click', () => message.remove(), { capture: true, once: true });

					const invalid = Array.from(map.querySelectorAll('.cbi-input-invalid'))
						.find((field) => field.getClientRects().length);
					invalid?.focus({ preventScroll: true });
					invalid?.scrollIntoView({ block: 'center', inline: 'nearest' });
				}
				throw error;
			});
		};
	},
});
