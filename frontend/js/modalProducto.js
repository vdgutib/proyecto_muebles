// Modal de detalle de producto, compartido por catálogo, inicio e inspiración.
// Todos los datos dinámicos se insertan como texto o se escapan (V-03, V-05, L-03).
function abrirModalProducto(nombre, precio, medidas, categoria, imagenesStr, videoUrlStr, productoId = '') {
    document.getElementById('m-nombre').textContent = nombre;
    document.getElementById('m-precio').textContent = precio;

    const medidasLimpias = (medidas || '').replace(/^medidas:\s*/i, '').trim();
    document.getElementById('m-medidas').textContent = medidasLimpias || 'N/A';

    const catEl = document.getElementById('m-categoria');
    const catRow = document.getElementById('m-categoria-row');
    const medidasDiv = document.getElementById('m-medidas-col');
    if (!categoria || categoria === 'Sin Categoría') {
        if (catRow) catRow.style.display = 'none';
        if (medidasDiv) medidasDiv.classList.remove('border-start', 'ps-3');
    } else {
        if (catRow) catRow.style.display = '';
        if (medidasDiv) medidasDiv.classList.add('border-start', 'ps-3');
        catEl.textContent = categoria;
    }

    const carruselInner = document.getElementById('m-carrusel-inner');
    carruselInner.textContent = '';

    let itemsHtml = '';
    let numItems = 0;

    (imagenesStr ? imagenesStr.split(',') : []).forEach(img => {
        if (!img.trim()) return;
        itemsHtml += `
        <div class="carousel-item ${numItems === 0 ? 'active' : ''}">
            <img src="${escapeHtml(imagenUrl(img.trim()))}" class="d-block w-100 rounded modal-custom-img" style="object-fit: contain; max-height: 400px; background: #f8f9fa;" alt="${escapeHtml(nombre)}" data-fallback>
        </div>`;
        numItems++;
    });

    const iframeHtml = iframeYoutubeHtml(videoUrlStr);
    if (iframeHtml) {
        itemsHtml += `
        <div class="carousel-item ${numItems === 0 ? 'active' : ''}">
            <div class="ratio ratio-16x9 w-100 rounded" style="max-height: 400px; background: #000;">
                ${iframeHtml}
            </div>
        </div>`;
        numItems++;
    }

    if (numItems === 0) {
        itemsHtml = `
        <div class="carousel-item active">
            <img src="${escapeHtml(imagenPlaceholderUrl())}" class="d-block w-100 rounded modal-custom-img" style="object-fit: contain; max-height: 400px; background: #f8f9fa;" alt="Placeholder">
        </div>`;
        numItems = 1;
    }

    carruselInner.innerHTML = itemsHtml;

    const prevBtn = document.querySelector('#modalProducto .carousel-control-prev');
    const nextBtn = document.querySelector('#modalProducto .carousel-control-next');
    if (prevBtn) prevBtn.style.display = numItems <= 1 ? 'none' : '';
    if (nextBtn) nextBtn.style.display = numItems <= 1 ? 'none' : '';

    let url = 'formulario.html?producto=' + encodeURIComponent(nombre);
    if (/^[PE]_\d+$/.test(productoId || '')) url += '&producto_id=' + encodeURIComponent(productoId);
    document.getElementById('btn-solicitar-producto').href = url;

    if (typeof bootstrap !== 'undefined') {
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalProducto')).show();
    }
}
