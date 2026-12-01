/** Bootstrap is injected, so this wrapper can be replaced in component tests. */
export function createModal({ element, Modal, title, id, onHidden }) {
  let instance, controller;
  return {
    mount() {
      element.innerHTML = `<div class="modal" tabindex="-1" aria-labelledby="${id}-dialog-title" aria-hidden="true"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><header class="modal-header"><h2 class="modal-title fs-5" id="${id}-dialog-title"></h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button></header><div class="modal-body"></div></div></div></div>`;
      element.querySelector('.modal-title').textContent = title;
      const modal = element.querySelector('.modal');
      controller = new AbortController();
      modal.addEventListener('hidden.bs.modal', onHidden, { signal: controller.signal });
      instance = new Modal(modal, { backdrop: true, keyboard: true, focus: true });
    },
    body: () => element.querySelector('.modal-body'),
    show() { instance.show(); },
    hide() { instance.hide(); },
    destroy() { instance?.hide(); controller?.abort(); instance?.dispose(); element.replaceChildren(); },
  };
}
