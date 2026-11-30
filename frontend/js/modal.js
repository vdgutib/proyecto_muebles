// Sistema de Modales Globales - Reemplazo de alert() y confirm()

// V-05: por defecto el mensaje se inserta COMO TEXTO (textContent). Solo las funciones *Html reciben
// marcado, y quien las llama debe haber escapado antes con escapeHtml() todo dato dinámico.
function mostrarModal(titulo, mensaje, tipo = 'info', onConfirm = null, textoConfirmar = 'Confirmar', opciones = {}) {
    const modoHtml = opciones && opciones.html === true;
    // Crear modal si no existe
    let modalElement = document.getElementById('global-modal');
    if (!modalElement) {
        const modalHtml = `
            <div class="modal fade" id="global-modal" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title" id="global-modal-title"></h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                        </div>
                        <div class="modal-body" id="global-modal-body"></div>
                        <div class="modal-footer" id="global-modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modalElement = document.getElementById('global-modal');
    }

    const titleElement = document.getElementById('global-modal-title');
    const bodyElement = document.getElementById('global-modal-body');
    const footerElement = document.getElementById('global-modal-footer');
    const dialogElement = modalElement.querySelector('.modal-dialog');

    if (dialogElement) {
        if (modoHtml && mensaje && (mensaje.includes('<table') || mensaje.includes('col-sm-3'))) {
            dialogElement.classList.add('modal-lg');
        } else {
            dialogElement.classList.remove('modal-lg');
        }
    }

    // Configurar según tipo
    let btnClass = 'btn-primary';
    let icon = '';
    
    switch(tipo) {
        case 'success':
            btnClass = 'btn-success';
            icon = '<i class="bi bi-check-circle-fill text-success me-2"></i>';
            break;
        case 'error':
        case 'danger':
            btnClass = 'btn-danger';
            icon = '<i class="bi bi-exclamation-triangle-fill text-danger me-2"></i>';
            break;
        case 'warning':
            btnClass = 'btn-warning';
            icon = '<i class="bi bi-exclamation-circle-fill text-warning me-2"></i>';
            break;
        case 'confirm-danger':
            btnClass = 'btn-danger';
            icon = '<i class="bi bi-exclamation-triangle-fill text-danger me-2"></i>';
            break;
        case 'confirm':
            btnClass = 'btn-primary';
            icon = '<i class="bi bi-question-circle-fill text-primary me-2"></i>';
            break;
        default:
            icon = '<i class="bi bi-info-circle-fill text-info me-2"></i>';
    }

    titleElement.innerHTML = icon;           // el icono es marcado fijo, no datos del usuario
    titleElement.appendChild(document.createTextNode(titulo));
    if (modoHtml) {
        bodyElement.innerHTML = mensaje;
    } else {
        bodyElement.textContent = mensaje;
    }

    // Configurar footer según tipo
    if ((tipo === 'confirm' || tipo === 'confirm-danger') && onConfirm) {
        footerElement.innerHTML = `
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
            <button type="button" class="btn ${btnClass}" id="global-modal-confirm"></button>
        `;
        document.getElementById('global-modal-confirm').textContent = textoConfirmar;
        document.getElementById('global-modal-confirm').addEventListener('click', () => {
            if (onConfirm) onConfirm();
            const modal = bootstrap.Modal.getInstance(modalElement);
            if (modal) modal.hide();
        });
    } else {
        footerElement.innerHTML = `
            <button type="button" class="btn ${btnClass}" data-bs-dismiss="modal">Aceptar</button>
        `;
    }

    // Mostrar modal. Si el modal global se está cerrando (p. ej. el usuario acaba de confirmar),
    // Bootstrap ignora show(); se espera a que termine de cerrarse para no perder el mensaje.
    const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
    if (modal._isTransitioning && !modal._isShown) {
        modalElement.addEventListener('hidden.bs.modal', () => modal.show(), { once: true });
    } else {
        modal.show();
    }
}

// Funciones de conveniencia
function mostrarModalConfirmacionPeligro(titulo, mensaje, onConfirm, textoConfirmar = 'Eliminar') {
    mostrarModal(titulo, mensaje, 'confirm-danger', onConfirm, textoConfirmar);
}

function mostrarModalExito(mensaje) {
    mostrarModal('Éxito', mensaje, 'success');
}

function mostrarModalError(mensaje) {
    mostrarModal('Error', mensaje, 'error');
}

function mostrarModalAdvertencia(mensaje) {
    mostrarModal('Advertencia', mensaje, 'warning');
}

function mostrarModalInfo(mensaje) {
    mostrarModal('Información', mensaje, 'info');
}

function mostrarModalConfirmacion(titulo, mensaje, onConfirm) {
    mostrarModal(titulo, mensaje, 'confirm', onConfirm);
}

// Variantes que aceptan HTML ya escapado (ver nota arriba)
function mostrarModalHtml(titulo, htmlEscapado, tipo = 'info') {
    mostrarModal(titulo, htmlEscapado, tipo, null, 'Confirmar', { html: true });
}

function mostrarModalAdvertenciaHtml(htmlEscapado) {
    mostrarModal('Advertencia', htmlEscapado, 'warning', null, 'Confirmar', { html: true });
}

function mostrarModalConfirmacionHtml(titulo, htmlEscapado, onConfirm, textoConfirmar = 'Confirmar') {
    mostrarModal(titulo, htmlEscapado, 'confirm', onConfirm, textoConfirmar, { html: true });
}

function mostrarModalConfirmacionPeligroHtml(titulo, htmlEscapado, onConfirm, textoConfirmar = 'Eliminar') {
    mostrarModal(titulo, htmlEscapado, 'confirm-danger', onConfirm, textoConfirmar, { html: true });
}

// Reautenticación para acciones críticas (V-10): pide la contraseña y la entrega a onConfirm(password)
function mostrarModalReautenticacion(titulo, mensaje, onConfirm, textoConfirmar = 'Confirmar') {
    mostrarModal(titulo, '', 'confirm-danger', null, textoConfirmar);
    const cuerpo = document.getElementById('global-modal-body');
    const pie = document.getElementById('global-modal-footer');
    cuerpo.textContent = '';
    const p = document.createElement('p');
    p.textContent = mensaje;
    const input = document.createElement('input');
    input.type = 'password';
    input.className = 'form-control';
    input.id = 'global-modal-password';
    input.autocomplete = 'current-password';
    input.placeholder = 'Tu contraseña';
    cuerpo.append(p, input);
    pie.textContent = '';
    const cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn btn-secondary';
    cancelar.setAttribute('data-bs-dismiss', 'modal');
    cancelar.textContent = 'Cancelar';
    const confirmar = document.createElement('button');
    confirmar.type = 'button';
    confirmar.className = 'btn btn-danger';
    confirmar.textContent = textoConfirmar;
    confirmar.addEventListener('click', () => {
        const password = input.value;
        if (!password) { input.focus(); return; }
        const modal = bootstrap.Modal.getInstance(document.getElementById('global-modal'));
        if (modal) modal.hide();
        onConfirm(password);
    });
    pie.append(cancelar, confirmar);
}
