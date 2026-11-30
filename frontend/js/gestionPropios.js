let categoriasPropias = [];
let mueblesPropios = [];
let archivosImagenes = [];
let precioCtl = null;   // controles de formato del formulario (formatoMuebles.js)
let medidasCtl = null;

document.addEventListener('DOMContentLoaded', async () => {
    // V-06: la sesión se valida en el servidor (cookie HttpOnly), no con un token en localStorage
    const sesion = await api.requerirSesion();
    if (!sesion) return;

    cargarCategorias();
    cargarMuebles();

    // Busqueda, filtros y orden (se aplican sobre los datos ya cargados)
    ['buscador-muebles'].forEach(id => document.getElementById(id).addEventListener('input', renderMuebles));
    ['filtro-categoria', 'filtro-estado', 'orden-muebles'].forEach(id => document.getElementById(id).addEventListener('change', renderMuebles));
    document.getElementById('btn-limpiar-filtros').addEventListener('click', () => {
        document.getElementById('buscador-muebles').value = '';
        document.getElementById('filtro-categoria').value = '';
        document.getElementById('filtro-estado').value = 'todos';
        document.getElementById('orden-muebles').value = 'recientes';
        renderMuebles();
    });

    // Eventos modales
    document.getElementById('btn-gestionar-categorias').addEventListener('click', () => {
        const modal = new bootstrap.Modal(document.getElementById('modalCategorias'));
        modal.show();
    });

    // Precio y medidas con formato guiado (ver formatoMuebles.js)
    precioCtl = FormatoMuebles.enlazarPrecio(document.getElementById('mueble-precio'), {
        hint: document.getElementById('precio-hint'),
        chips: document.getElementById('precio-chips')
    });
    medidasCtl = FormatoMuebles.enlazarMedidas({
        ancho: document.getElementById('medida-ancho'),
        prof: document.getElementById('medida-prof'),
        alto: document.getElementById('medida-alto')
    }, {
        vista: document.getElementById('medidas-vista'),
        antiguo: document.getElementById('medidas-antiguo')
    });

    document.getElementById('btn-nuevo-mueble').addEventListener('click', () => {
        document.getElementById('form-mueble-propio').reset();
        precioCtl.reiniciar();
        medidasCtl.reiniciar();
        document.getElementById('mueble-id').value = '';
        document.getElementById('modal-mueble-title').textContent = 'Agregar Mueble Propio';
        archivosImagenes = [];
        actualizarPreviewImagenes();
        const modal = new bootstrap.Modal(document.getElementById('modalMueblePropio'));
        modal.show();
    });

    // Formulario de categoría
    document.getElementById('form-categoria').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('nueva-categoria-nombre');
        const nombre = input.value.trim();
        if(!nombre) return;

        const res = await api.createCategoriaPropia(nombre);
        if(res.status === 'success') {
            input.value = '';
            await cargarCategorias();
        } else {
            mostrarModalError(res.error || 'Error al crear categoría');
        }
    });

    // Guardar mueble
    document.getElementById('btn-guardar-mueble').addEventListener('click', async () => {
        const id = document.getElementById('mueble-id').value;
        const nombre = document.getElementById('mueble-nombre').value.trim();
        const categoria_id = document.getElementById('mueble-categoria').value;

        if(!nombre || !categoria_id) {
            mostrarModalAdvertencia('Nombre y Categoría son obligatorios');
            return;
        }
        const errorPrecio = precioCtl.error();
        if(errorPrecio) {
            mostrarModalAdvertencia(errorPrecio);
            return;
        }
        const medidas = medidasCtl.valor();
        if(medidas.estado === 'incompleto' || medidas.estado === 'invalido') {
            mostrarModalAdvertencia(medidas.mensaje);
            return;
        }

        const data = {
            nombre,
            categoria_id: parseInt(categoria_id),
            precio: precioCtl.valor(),
            descripcion: document.getElementById('mueble-descripcion').value.trim(),
            video_url: document.getElementById('mueble-video').value.trim()
        };
        // Medidas en formato antiguo y sin tocar: no se envian, para no sobrescribirlas
        if(medidas.estado !== 'antiguo') data.medidas = medidas.texto;

        // Subir imagenes si hay nuevas
        const inputFiles = document.getElementById('file-imagenes').files;
        if(inputFiles.length > 0) {
            const uploadRes = await api.subirImagenes(inputFiles);
            if(uploadRes.status === 'success') {
                // Combinar las imagenes ya existentes con las nuevas
                const urlsExistentes = archivosImagenes.filter(f => typeof f === 'string');
                data.imagenes = [...urlsExistentes, ...uploadRes.guardadas];
            } else {
                mostrarModalError('Error al subir imágenes: ' + uploadRes.error);
                return;
            }
        } else {
            // Solo las existentes
            data.imagenes = archivosImagenes.filter(f => typeof f === 'string');
        }

        let res;
        if(id) {
            res = await api.updateMueblePropio(id, data);
        } else {
            res = await api.createMueblePropio(data);
        }

        if(res.status === 'success') {
            bootstrap.Modal.getInstance(document.getElementById('modalMueblePropio')).hide();
            cargarMuebles();
        } else {
            mostrarModalError(res.error || 'Error al guardar mueble');
        }
    });

    // Drag and drop para imágenes
    const dropZone = document.getElementById('drop-zone-imagenes');
    const fileInput = document.getElementById('file-imagenes');

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.backgroundColor = '#e9ecef';
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.style.backgroundColor = '';
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.style.backgroundColor = '';
        if(e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            handleFiles(e.dataTransfer.files);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if(e.target.files.length) {
            handleFiles(e.target.files);
        }
    });

});

function handleFiles(files) {
    // Al seleccionar nuevos archivos, los mantenemos en el input
    // Y visualmente mostramos placeholders
    archivosImagenes = archivosImagenes.filter(f => typeof f === 'string'); // conservar urls viejas
    for(let f of files) {
        archivosImagenes.push(f);
    }
    actualizarPreviewImagenes();
}

function actualizarPreviewImagenes() {
    const container = document.getElementById('preview-imagenes');
    container.innerHTML = '';
    
    archivosImagenes.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'preview-img-container';

        const img = document.createElement('img');
        img.src = typeof item === 'string' ? imagenUrl(item) : URL.createObjectURL(item);
        img.alt = 'Preview';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-remove';
        btn.dataset.action = 'removerImagen';
        btn.dataset.arg = String(index);
        btn.setAttribute('aria-label', 'Quitar imagen');
        btn.innerHTML = '<i class="bi bi-x"></i>';

        div.append(img, btn);
        container.appendChild(div);
    });
}

window.removerImagen = function(index) {
    archivosImagenes.splice(Number(index), 1);
    
    // Sincronizar con el input type file si es que borramos una recien añadida
    const nuevas = archivosImagenes.filter(f => typeof f !== 'string');
    const dt = new DataTransfer();
    nuevas.forEach(f => dt.items.add(f));
    document.getElementById('file-imagenes').files = dt.files;

    actualizarPreviewImagenes();
};

// modal.js usa un unico modal global. Despues de confirmar, ese modal se esta cerrando y
// Bootstrap ignora un show() hecho mientras tanto, asi que se espera a que termine de cerrarse
// antes de mostrar un mensaje de error.
function esperarCierreModalGlobal() {
    return new Promise(resolve => {
        const el = document.getElementById('global-modal');
        if (!el || getComputedStyle(el).display === 'none') return resolve();
        el.addEventListener('hidden.bs.modal', () => resolve(), { once: true });
    });
}

async function cargarCategorias() {
    categoriasPropias = await api.getCategoriasPropias();
    if(categoriasPropias.error) return;

    // Actualizar select del modal
    const select = document.getElementById('mueble-categoria');
    select.innerHTML = '<option value="">Seleccione...</option>';
    
    // Actualizar lista del modal de categorias
    const lista = document.getElementById('lista-categorias');
    lista.innerHTML = '';

    categoriasPropias.forEach(c => {
        // En select de crear
        select.insertAdjacentHTML('beforeend', `<option value="${Number(c.id)}">${escapeHtml(c.nombre)}</option>`);
        
        // En lista de admin
        lista.insertAdjacentHTML('beforeend', `
            <li class="list-group-item d-flex justify-content-between align-items-center">
                ${escapeHtml(c.nombre)}
                <button class="btn btn-sm btn-outline-danger" aria-label="Eliminar categoría" data-action="eliminarCategoria" data-arg="${Number(c.id)}"><i class="bi bi-trash"></i></button>
            </li>
        `);
    });

    poblarFiltroCategorias();
}

window.eliminarCategoria = function(id) {
    id = Number(id);
    mostrarModalConfirmacion(
        'Eliminar categoría',
        '¿Seguro que deseas eliminar esta categoría? Si hay muebles asociados (activos o inactivos), no se podrá eliminar.',
        async () => {
            const res = await api.deleteCategoriaPropia(id);
            if(res.status === 'success') {
                cargarCategorias();
            } else {
                await esperarCierreModalGlobal();
                mostrarModalError(res.error || 'Error al eliminar');
            }
        }
    );
};

function normalizarTexto(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function escaparHtml(t) {
    return escapeHtml(t);   // única función de escape: seguridad.js
}

// Mantiene el filtro de categorias sincronizado con las categorias existentes
function poblarFiltroCategorias() {
    const select = document.getElementById('filtro-categoria');
    const seleccionada = select.value;
    select.innerHTML = '<option value="">Todas las categorías</option>' +
        categoriasPropias.map(c => `<option value="${c.id}">${escaparHtml(c.nombre)}</option>`).join('');
    select.value = [...select.options].some(o => o.value === seleccionada) ? seleccionada : '';
    if(mueblesPropios.length) renderMuebles(); // evita mostrar "sin muebles" antes de que lleguen los datos
}

async function cargarMuebles() {
    const tbody = document.getElementById('tabla-muebles-propios');
    tbody.innerHTML = '<tr><td colspan="6" class="text-center">Cargando...</td></tr>';

    mueblesPropios = await api.getMueblesPropios(false); // todos: activos e inactivos (el admin puede reactivar)

    if(mueblesPropios.error) {
        mueblesPropios = [];
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Error cargando muebles</td></tr>';
        return;
    }
    renderMuebles();
}

function renderMuebles() {
    const tbody = document.getElementById('tabla-muebles-propios');
    const contador = document.getElementById('contador-muebles');
    if(!Array.isArray(mueblesPropios)) return;
    tbody.innerHTML = '';

    if(mueblesPropios.length === 0) {
        contador.textContent = '';
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Aún no has agregado muebles propios.</td></tr>';
        return;
    }

    const texto = normalizarTexto(document.getElementById('buscador-muebles').value.trim());
    const categoria = document.getElementById('filtro-categoria').value;
    const estado = document.getElementById('filtro-estado').value;
    const orden = document.getElementById('orden-muebles').value;

    const lista = mueblesPropios.filter(m => {
        if(categoria && String(m.categoria_id) !== categoria) return false;
        if(estado === 'activos' && !m.activo) return false;
        if(estado === 'inactivos' && m.activo) return false;
        if(texto && !normalizarTexto(`${m.nombre} ${m.nombre_categoria} ${m.descripcion || ''}`).includes(texto)) return false;
        return true;
    });

    lista.sort((a, b) => {
        if(orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es');
        if(orden === 'precio-asc') return a.precio - b.precio;
        if(orden === 'precio-desc') return b.precio - a.precio;
        return b.id - a.id; // recientes
    });

    contador.textContent = `Mostrando ${lista.length} de ${mueblesPropios.length}`;

    if(lista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Ningún mueble coincide con la búsqueda o los filtros.</td></tr>';
        return;
    }

    lista.forEach(m => {
        let imgHtml = '<div style="width:60px;height:60px;background:#f8f9fa;border-radius:8px;display:flex;align-items:center;justify-content:center;border:1px solid #ccc;"><i class="bi bi-image text-muted"></i></div>';
        if(m.imagenes && m.imagenes.length > 0) {
            imgHtml = `<img src="${escapeHtml(imagenUrl(m.imagenes[0]))}" class="img-thumbnail-table" alt="" data-fallback>`;
        }

        const activo = !!m.activo;
        const tr = document.createElement('tr');
        if(!activo) tr.classList.add('fila-inactiva');
        tr.innerHTML = `
            <td data-label="Imagen">${imgHtml}</td>
            <td data-label="Nombre" class="fw-bold">${escapeHtml(m.nombre)}${activo ? '' : ' <span class="badge bg-secondary ms-1">Inactivo</span>'}</td>
            <td data-label="Categoría"><span class="badge" style="background-color: var(--royal-violet);">${escapeHtml(m.nombre_categoria)}</span></td>
            <td data-label="Precio">$${Number(m.precio).toLocaleString('es-CL')}</td>
            <td data-label="Video">${m.video_url ? '<i class="bi bi-check-circle-fill text-success"></i> Sí' : '<i class="bi bi-x-circle text-muted"></i> No'}</td>
            <td data-label="Acciones" class="acciones-celda">
                <button class="btn btn-sm btn-outline-primary" title="Editar" aria-label="Editar" data-action="editarMueble" data-arg="${Number(m.id)}"><i class="bi bi-pencil"></i></button>
                ${activo
                    ? `<button class="btn btn-sm btn-outline-secondary" title="Desactivar" aria-label="Desactivar" data-action="cambiarEstadoMueble" data-arg="${Number(m.id)}"><i class="bi bi-eye-slash"></i></button>`
                    : `<button class="btn btn-sm btn-outline-success" title="Reactivar" aria-label="Reactivar" data-action="cambiarEstadoMueble" data-arg="${Number(m.id)}"><i class="bi bi-eye"></i></button>`}
                <button class="btn btn-sm btn-outline-danger" title="Eliminar definitivamente" aria-label="Eliminar definitivamente" data-action="eliminarMuebleDefinitivo" data-arg="${Number(m.id)}"><i class="bi bi-trash"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

window.eliminarMuebleDefinitivo = function(id) {
    id = Number(id);
    const m = mueblesPropios.find(x => x.id === id);
    if(!m) return;

    mostrarModalConfirmacionPeligroHtml(
        'Eliminar definitivamente',
        `¿Seguro que deseas eliminar <strong>${escaparHtml(m.nombre)}</strong> de forma permanente? ` +
        'Se borrarán también sus imágenes y <strong>no se podrá deshacer</strong>. ' +
        'Si solo quieres ocultarlo del catálogo, usa "Desactivar".',
        async () => {
            const res = await api.deleteMueblePropio(id, true);
            if(res.status === 'success') {
                cargarMuebles();
            } else {
                await esperarCierreModalGlobal();
                mostrarModalError(res.error || 'No se pudo eliminar el mueble');
            }
        }
    );
};

window.editarMueble = function(id) {
    id = Number(id);
    const m = mueblesPropios.find(x => x.id === id);
    if(!m) return;

    document.getElementById('mueble-id').value = m.id;
    document.getElementById('mueble-nombre').value = m.nombre;
    document.getElementById('mueble-categoria').value = m.categoria_id;
    precioCtl.establecer(m.precio);
    medidasCtl.establecer(m.medidas);
    document.getElementById('mueble-descripcion').value = m.descripcion || '';
    document.getElementById('mueble-video').value = m.video_url || '';
    
    archivosImagenes = m.imagenes ? [...m.imagenes] : [];
    document.getElementById('file-imagenes').value = '';
    actualizarPreviewImagenes();

    document.getElementById('modal-mueble-title').textContent = 'Editar Mueble Propio';
    const modal = new bootstrap.Modal(document.getElementById('modalMueblePropio'));
    modal.show();
};

window.cambiarEstadoMueble = function(id) {
    id = Number(id);
    const m = mueblesPropios.find(x => x.id === id);
    if(!m) return;
    const activar = !m.activo;

    const aplicar = async () => {
        const res = await api.updateMueblePropio(id, { activo: activar });
        if(res.status === 'success') {
            cargarMuebles();
        } else {
            await esperarCierreModalGlobal();
            mostrarModalError(res.error || 'No se pudo cambiar el estado del mueble');
        }
    };

    if(activar) {
        aplicar();
        return;
    }
    mostrarModalConfirmacion(
        'Desactivar mueble',
        'El mueble dejará de mostrarse en el catálogo, pero se conservará y podrás reactivarlo cuando quieras.',
        aplicar
    );
};

registrarAcciones({
    removerImagen: i => window.removerImagen(i),
    eliminarCategoria: id => window.eliminarCategoria(id),
    editarMueble: id => window.editarMueble(id),
    cambiarEstadoMueble: id => window.cambiarEstadoMueble(id),
    eliminarMuebleDefinitivo: id => window.eliminarMuebleDefinitivo(id),
    cerrarSesion: () => api.cerrarSesion('login.html'),
    volverInicio: () => api.cerrarSesion('home.html')
});
