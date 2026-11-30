document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('destacados-container');
    if (!container) return;

    try {
        const [mueblesExt, mueblesPro] = await Promise.all([
            api.getDestacados().catch(() => []),
            api.getMueblesPropios().catch(() => [])
        ]);

        let todosDestacados = [];
        if (!mueblesExt.error) todosDestacados = todosDestacados.concat(mueblesExt);
        if (!mueblesPro.error) todosDestacados = todosDestacados.concat(mueblesPro);

        // Shuffle
        todosDestacados.sort(() => 0.5 - Math.random());
        
        // Take 3
        const muebles = todosDestacados.slice(0, 3);

        if (muebles.length === 0) {
            container.innerHTML = '<div class="col-12 text-center"><p class="text-muted">No hay productos destacados disponibles en este momento.</p></div>';
            return;
        }

        const porId = {};
        container.innerHTML = muebles.map(m => {
            const isPropio = m.tipo === 'propio';
            const precioVenta = parseFloat(m.precio_venta ?? m.precio ?? 0) || 0;
            const precioFormateado = '$' + precioVenta.toLocaleString('es-CL');
            const imgs = isPropio ? (Array.isArray(m.imagenes) ? m.imagenes : []) : (m.imagen ? String(m.imagen).split(',') : []);
            const imgPath = imgs.length ? imagenUrl(imgs[0].trim()) : imagenPlaceholderUrl();
            const productoId = isPropio ? `P_${Number(m.id)}` : `E_${Number(m.id_mueble)}`;
            porId[productoId] = { m, imgs, precioFormateado };

            const badgeHtml = isPropio ? `<span class="badge position-absolute top-0 end-0 m-2" style="background-color: var(--royal-violet); z-index: 2; border: 1px solid rgba(255,255,255,0.2);">Línea Propia</span>` : '';

            return `
                <div class="col-md-4">
                    <div class="product-item-clean position-relative" style="cursor: pointer;" data-action="abrirDestacado" data-arg="${productoId}" role="button" tabindex="0">
                        ${badgeHtml}
                        <div class="product-img-wrapper">
                            <img src="${escapeHtml(imgPath)}" class="img-fluid" alt="${escapeHtml(m.nombre)}" data-fallback>
                        </div>
                        <div class="product-info mt-3">
                            <div class="d-flex justify-content-between align-items-center">
                                <h3 class="product-title m-0">${escapeHtml(m.nombre)}</h3>
                                <span class="product-price">${escapeHtml(precioFormateado)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        registrarAcciones({
            abrirDestacado: id => {
                const d = porId[id];
                if (!d) return;
                abrirModalProducto(d.m.nombre || '', d.precioFormateado, d.m.medidas || 'N/A',
                    d.m.nombre_categoria || 'Sin Categoría', d.imgs.join(','), d.m.video_url || '', id);
            }
        });
    } catch (error) {
        console.error('Error cargando destacados:', error);
        container.innerHTML = '<div class="col-12 text-center"><p class="text-danger">Error al cargar productos destacados. Por favor, intenta más tarde.</p></div>';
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

function abrirModal(...args) { return abrirModalProducto(...args); }
