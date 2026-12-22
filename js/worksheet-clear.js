(function () {
    const ORDER_DRAFT_PREFIX = 'glass_order_draft_2026:';
    const DIALOG_ID = 'clear-worksheet-dialog';
    const STATUS_ID = 'worksheet-clear-status';
    let statusTimer = null;

    function injectStyles() {
        if (document.getElementById('worksheet-clear-styles')) return;
        const style = document.createElement('style');
        style.id = 'worksheet-clear-styles';
        style.textContent = `
            .controls-container {
                flex-wrap: wrap;
            }
            .clear-all-btn {
                background-color: #c0392b;
            }
            .clear-all-btn:hover {
                background-color: #a93226;
            }
            .clear-all-btn:focus-visible,
            .worksheet-clear-actions button:focus-visible {
                outline: 3px solid #1d4ed8;
                outline-offset: 2px;
            }
            .worksheet-clear-dialog {
                width: min(420px, calc(100vw - 32px));
                margin: auto;
                padding: 24px;
                border: 1px solid #cbd5e1;
                border-radius: 12px;
                background: #ffffff;
                color: #0f172a;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
                box-sizing: border-box;
                text-align: right;
            }
            .worksheet-clear-dialog:modal {
                overscroll-behavior: contain;
            }
            .worksheet-clear-dialog::backdrop {
                background: rgba(15, 23, 42, 0.55);
                overflow: hidden;
                overscroll-behavior: contain;
            }
            .worksheet-clear-dialog h1 {
                margin: 0 0 10px;
                font-size: 20px;
                font-weight: 700;
                color: #991b1b;
            }
            .worksheet-clear-dialog p {
                margin: 0 0 20px;
                font-size: 15px;
                line-height: 1.6;
                color: #334155;
            }
            .worksheet-clear-actions {
                display: flex;
                gap: 10px;
                justify-content: flex-end;
                flex-wrap: wrap;
                margin: 0;
            }
            .worksheet-clear-actions button {
                min-height: 40px;
                padding: 10px 18px;
                border: 0;
                border-radius: 8px;
                font-family: inherit;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                transition: background-color 0.2s ease, transform 0.1s ease;
            }
            .worksheet-clear-actions button:active {
                transform: translateY(1px);
            }
            .worksheet-clear-cancel {
                background-color: #e2e8f0;
                color: #0f172a;
            }
            .worksheet-clear-cancel:hover {
                background-color: #cbd5e1;
            }
            .worksheet-clear-confirm {
                background-color: #c0392b;
                color: #ffffff;
            }
            .worksheet-clear-confirm:hover {
                background-color: #a93226;
            }
            .worksheet-clear-status {
                position: fixed;
                left: 50%;
                bottom: 24px;
                z-index: 10001;
                transform: translate(-50%, 16px);
                padding: 10px 18px;
                border-radius: 8px;
                background: #0f172a;
                color: #ffffff;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                font-size: 14px;
                font-weight: 700;
                box-shadow: 0 10px 25px rgba(15, 23, 42, 0.25);
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.2s ease, transform 0.2s ease;
            }
            .worksheet-clear-status.visible {
                opacity: 1;
                transform: translate(-50%, 0);
            }
            @media print {
                .worksheet-clear-dialog,
                .worksheet-clear-status,
                .clear-all-btn {
                    display: none !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function ensureDialog() {
        let dialog = document.getElementById(DIALOG_ID);
        if (dialog) return dialog;

        dialog = document.createElement('dialog');
        dialog.id = DIALOG_ID;
        dialog.className = 'worksheet-clear-dialog no-print';
        dialog.setAttribute('lang', 'ku');
        dialog.setAttribute('dir', 'rtl');
        dialog.setAttribute('aria-labelledby', 'clear-worksheet-title');
        dialog.setAttribute('aria-describedby', 'clear-worksheet-desc');
        dialog.setAttribute('closedby', 'any');

        const title = document.createElement('h1');
        title.id = 'clear-worksheet-title';
        title.textContent = 'سڕینەوەی هەموو داتاکان؟';

        const desc = document.createElement('p');
        desc.id = 'clear-worksheet-desc';
        desc.textContent = 'ئایا دڵنیایت دەتەوێت هەموو داتاکانی ناو ئەم بەشە بسڕیتەوە؟';

        const form = document.createElement('form');
        form.method = 'dialog';
        form.className = 'worksheet-clear-actions';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'submit';
        cancelBtn.value = 'cancel';
        cancelBtn.className = 'worksheet-clear-cancel';
        cancelBtn.autofocus = true;
        cancelBtn.textContent = 'پاشگەزبوونەوە';

        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'submit';
        confirmBtn.value = 'confirm';
        confirmBtn.className = 'worksheet-clear-confirm';
        confirmBtn.textContent = 'بەڵێ، هەمووی بسڕەوە';

        form.append(cancelBtn, confirmBtn);
        dialog.append(title, desc, form);
        document.body.appendChild(dialog);

        // Fallback for browsers where <dialog closedby="any"> is not yet supported.
        if (!('closedBy' in HTMLDialogElement.prototype)) {
            const outside = (event, targetDialog) => {
                const rect = targetDialog.getBoundingClientRect();
                return (
                    event.clientX < rect.left ||
                    event.clientX > rect.right ||
                    event.clientY < rect.top ||
                    event.clientY > rect.bottom
                );
            };
            let pressedOutside = false;
            dialog.addEventListener('pointerdown', (event) => {
                pressedOutside = outside(event, dialog);
            });
            dialog.addEventListener('pointerup', (event) => {
                if (pressedOutside && outside(event, dialog)) {
                    dialog.close();
                }
            });
        }

        dialog.addEventListener('close', () => {
            const choice = dialog.returnValue;
            dialog.returnValue = '';
            if (choice === 'confirm') {
                clearAllWorksheetData();
            }
        });

        return dialog;
    }

    function ensureStatusRegion() {
        let status = document.getElementById(STATUS_ID);
        if (status) return status;

        status = document.createElement('div');
        status.id = STATUS_ID;
        status.className = 'worksheet-clear-status no-print';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.setAttribute('lang', 'ku');
        status.setAttribute('dir', 'rtl');
        document.body.appendChild(status);
        return status;
    }

    function announceCleared() {
        const status = ensureStatusRegion();
        status.textContent = 'هەموو داتاکان سڕانەوە';
        status.classList.add('visible');
        if (statusTimer) clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            status.classList.remove('visible');
        }, 2500);
    }

    function clearCellFormatting(container) {
        container.querySelectorAll('td, input').forEach((element) => {
            element.style.removeProperty('background-color');
            element.style.removeProperty('text-align');
        });
    }

    function clearSavedDraft() {
        const rawPage = window.location.pathname.split('/').pop() || 'order';
        const decodedPage = decodeURIComponent(rawPage);
        try {
            localStorage.removeItem(`${ORDER_DRAFT_PREFIX}${decodedPage}`);
            if (rawPage !== decodedPage) {
                localStorage.removeItem(`${ORDER_DRAFT_PREFIX}${rawPage}`);
            }
        } catch (error) {
            console.error('Unable to clear saved worksheet draft.', error);
        }
    }

    function clearAllWorksheetData() {
        if (typeof window.clearSelection === 'function') {
            window.clearSelection();
        }
        document.querySelectorAll('.selected-cell').forEach((el) => {
            el.classList.remove('selected-cell');
        });

        if (typeof window.hideMenu === 'function') {
            window.hideMenu();
        }
        const quickMenu = document.getElementById('glass_quick_menu');
        if (quickMenu) {
            quickMenu.style.display = 'none';
        }

        const root = document.getElementById('printable-area') || document;
        clearCellFormatting(root);

        root.querySelectorAll('input').forEach((input) => {
            if (input.type === 'checkbox' || input.type === 'radio') {
                input.checked = input.defaultChecked;
            } else if (input.id === 'todayDate') {
                input.value = new Date().toISOString().split('T')[0];
            } else {
                input.value = input.defaultValue;
            }
        });

        root.querySelectorAll('textarea').forEach((textarea) => {
            textarea.value = textarea.defaultValue;
        });

        root.querySelectorAll('select').forEach((select) => {
            select.selectedIndex = 0;
        });

        if (typeof window.updateTotals === 'function') {
            window.updateTotals();
        }
        const qTotal = document.getElementById('q-total');
        if (qTotal) qTotal.innerText = '0';
        const grandTotal = document.getElementById('grand-total');
        if (grandTotal) grandTotal.innerText = '0.000';

        const glassTypeInput = document.getElementById('glass_type');
        if (glassTypeInput) {
            glassTypeInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (typeof window.detectGlassTypeUI === 'function') {
            window.detectGlassTypeUI();
        }

        // Remove the persisted draft after dispatching input events so no blank draft remains stored.
        clearSavedDraft();
        announceCleared();
    }

    function init() {
        injectStyles();
        const dialog = ensureDialog();
        ensureStatusRegion();

        // Fallback for browsers without native Invoker Commands (command / commandfor).
        if (!('commandForElement' in HTMLButtonElement.prototype)) {
            document.addEventListener('click', (event) => {
                const trigger = event.target instanceof Element
                    ? event.target.closest(`[commandfor="${DIALOG_ID}"][command="show-modal"]`)
                    : null;
                if (!trigger) return;
                if (!dialog.open) {
                    dialog.showModal();
                }
            });
        }
    }

    if (document.body) {
        init();
    } else {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    }
})();
