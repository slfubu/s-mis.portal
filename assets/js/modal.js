// Local, text-only replacement for the remote alert library.
// Keeps the small subset of dialog options used by this portal.
(function () {
    let current = null;
    function finish(result = {isConfirmed: false}) {
        const state = current;
        if (!state) return;
        current = null;
        clearTimeout(state.timer);
        if (state.dialog.open) state.dialog.close();
        state.dialog.remove();
        state.resolve(result);
    }
    function fire(options = {}) {
        finish();
        return new Promise(resolve => {
            const dialog = document.createElement('dialog');
            dialog.className = 'portal-modal swal2-popup';
            dialog.setAttribute('aria-labelledby', 'portal-modal-title');
            dialog.setAttribute('aria-describedby', 'portal-modal-message');
            const icon = document.createElement('div');
            icon.className = 'portal-modal-icon';
            const symbols = {success: '✓', warning: '!', error: '×', info: 'i'};
            icon.textContent = symbols[options.icon] || '';
            icon.dataset.icon = options.icon || '';
            if (!icon.textContent) icon.hidden = true;
            icon.setAttribute('aria-hidden', 'true');
            const title = document.createElement('h2');
            title.id = 'portal-modal-title';
            title.textContent = options.title || '';
            const message = document.createElement('p');
            message.id = 'portal-modal-message';
            message.textContent = options.text || '';
            const spinner = document.createElement('div');
            spinner.className = 'portal-modal-spinner';
            spinner.hidden = true;
            spinner.setAttribute('role', 'status');
            spinner.setAttribute('aria-label', 'กำลังประมวลผล');
            const buttons = document.createElement('div');
            buttons.className = 'portal-modal-buttons';
            const confirm = document.createElement('button');
            confirm.type = 'button';
            confirm.className = 'portal-modal-confirm';
            confirm.textContent = options.confirmButtonText || 'ตกลง';
            confirm.hidden = options.showConfirmButton === false;
            confirm.addEventListener('click', () => finish({isConfirmed: true}));
            buttons.append(confirm);
            if (options.showCancelButton) {
                const cancel = document.createElement('button');
                cancel.type = 'button';
                cancel.className = 'portal-modal-cancel';
                cancel.textContent = options.cancelButtonText || 'ยกเลิก';
                cancel.addEventListener('click', () => finish());
                buttons.append(cancel);
            }
            dialog.append(icon, title, message, spinner, buttons);
            document.body.append(dialog);
            current = {dialog, resolve, spinner, buttons, timer: null};
            dialog.addEventListener('cancel', event => {
                event.preventDefault();
                if (options.allowEscapeKey !== false) finish();
            });
            dialog.showModal();
            if (options.didOpen) options.didOpen();
            if (options.timer > 0) current.timer = setTimeout(() => finish(), options.timer);
        });
    }
    window.Swal = Object.freeze({
        fire, close: () => finish(),
        showLoading: () => {
            if (!current) return;
            current.spinner.hidden = false;
            current.buttons.hidden = true;
        }
    });
})();
