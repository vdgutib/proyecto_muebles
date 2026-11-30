let allMueblesConVideo = [];
let currentFilter = 'todos';

document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('gallery-grid');
    const tabsContainer = document.getElementById('filter-tabs');
    if (!container || !tabsContainer) return;

    try {
        const [muebles, categorias] = await Promise.all([
            api.getMueblesPropios().catch(() => []),
            api.getCategoriasPropias().catch(() => [])
        ]);

        if (muebles.error) {
            container.innerHTML = '<div class="col-12 text-center text-danger py-5">Error al cargar la galería.</div>';
            return;
        }

        allMueblesConVideo = muebles.filter(m => m.video_url && m.video_url.trim() !== '');

        if (allMueblesConVideo.length === 0) {
            container.innerHTML = '<div class="text-center text-muted py-5" style="grid-column: 1 / -1;">Aún no hay muebles con videos para mostrar en inspiración.</div>';
            tabsContainer.style.display = 'none';
            return;
        }

        // Extraer categorías únicas que tienen videos
        const catIdsConVideo = new Set(allMueblesConVideo.map(m => m.categoria_id));
        const categoriasConVideo = (categorias || []).filter(c => catIdsConVideo.has(c.id) || catIdsConVideo.has(c.id_categoria));

        let tabsHtml = `<button class="filter-btn active" data-cat="todos" data-action="setFilter" data-arg="todos">Todos</button>`;
        categoriasConVideo.forEach(c => {
            const catIdStr = String(Number(c.id || c.id_categoria));
            tabsHtml += `<button class="filter-btn" data-cat="${catIdStr}" data-action="setFilter" data-arg="${catIdStr}">${escapeHtml(c.nombre)}</button>`;
        });
        tabsContainer.innerHTML = tabsHtml;
        registrarAcciones({ setFilter: setFilter, abrirGaleria: abrirGaleria });

        renderGallery();

    } catch (error) {
        console.error('Error cargando inspiración:', error);
        container.innerHTML = '<div class="col-12 text-center text-danger w-100 py-5">Error al cargar los videos.</div>';
    }

    // Detener videos al cerrar el modal
    const modalEl = document.getElementById('modalProducto');
    if (modalEl) {
        modalEl.addEventListener('hidden.bs.modal', function () {
            const inner = document.getElementById('m-carrusel-inner');
            if (inner) inner.innerHTML = '';
        });
    }
});

function setFilter(catId) {
    currentFilter = catId;
    
    // Update active tab class
    document.querySelectorAll('#filter-tabs .filter-btn').forEach(btn => {
        if (btn.getAttribute('data-cat') === catId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    renderGallery();
}

function renderGallery() {
    const container = document.getElementById('gallery-grid');
    if (!container) return;

    let filtrados = allMueblesConVideo;
    if (currentFilter !== 'todos') {
        filtrados = allMueblesConVideo.filter(m => String(m.categoria_id) === currentFilter);
    }

    if (filtrados.length === 0) {
        container.innerHTML = '<div class="text-center text-muted py-5" style="grid-column: 1 / -1;">No hay videos para esta categoría.</div>';
        return;
    }

    container.innerHTML = filtrados.map(m => {
        const youtubeId = youtubeIdSeguro(m.video_url);
        if (!youtubeId) return '';
        return `
            <div class="gallery-card" data-action="abrirGaleria" data-arg="${Number(m.id)}" style="cursor: pointer;" role="button" tabindex="0">
                <div class="ratio ratio-16x9 w-100" style="pointer-events: none;">
                    <iframe src="https://www.youtube-nocookie.com/embed/${youtubeId}?controls=0&mute=1&rel=0&autoplay=0" title="Video del producto" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allowfullscreen></iframe>
                </div>
                <span class="card-tag" style="background-color: var(--royal-violet);">Línea Propia</span>
                <div class="card-overlay" style="background: linear-gradient(to top, rgba(0,0,0,0.8), transparent); display: flex; flex-direction: column; justify-content: flex-end;">
                    <span class="card-category text-white mb-1"><i class="bi bi-play-circle-fill me-1"></i> Ver Detalles</span>
                    <h3 class="card-title text-white">${escapeHtml(m.nombre)}</h3>
                    <p class="card-desc text-white-50">${escapeHtml(m.medidas || 'N/A')}</p>
                </div>
            </div>
        `;
    }).join('');
}

function abrirGaleria(id) {
    const m = allMueblesConVideo.find(x => String(Number(x.id)) === String(id));
    if (!m) return;
    const precio = parseFloat(m.precio ?? 0) || 0;
    abrirModalProducto(m.nombre || '', '$' + precio.toLocaleString('es-CL'), m.medidas || 'N/A',
        m.nombre_categoria || 'Sin Categoría', (m.imagenes || []).join(','), m.video_url || '', `P_${Number(m.id)}`);
}

function abrirModal(...args) { return abrirModalProducto(...args); }
