// Utilidades de seguridad compartidas por todas las páginas (V-03, V-04, V-05, V-15).
// - escapeHtml: ÚNICA función de escape de HTML del proyecto.
// - Despachador de eventos por data-action / data-change: reemplaza los onclick="..." inline,
//   de modo que la CSP pueda prohibir scripts en línea (script-src 'self').

(function () {
    'use strict';

    const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

    window.escapeHtml = function (valor) {
        return String(valor === null || valor === undefined ? '' : valor).replace(/[&<>"'`]/g, c => MAPA[c]);
    };

    const PLACEHOLDER = 'producto-placeholder.jpg';
    const RE_ARCHIVO_IMAGEN = /^[A-Za-z0-9_.-]{1,100}$/;

    // Devuelve la URL de una imagen solo si el nombre es un nombre de archivo simple.
    window.imagenUrl = function (nombre) {
        const n = String(nombre || '').trim();
        if (!RE_ARCHIVO_IMAGEN.test(n) || n.includes('..')) return IMAGENES_BASE_URL + PLACEHOLDER;
        return IMAGENES_BASE_URL + n;
    };
    window.imagenPlaceholderUrl = function () { return IMAGENES_BASE_URL + PLACEHOLDER; };

    // Id de YouTube: exactamente 11 caracteres [A-Za-z0-9_-]. Cualquier otra cosa se descarta (L-03).
    window.youtubeIdSeguro = function (valor) {
        const v = String(valor || '').trim();
        if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
        const m = v.match(/^https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[&?#].*)?$/);
        return m ? m[1] : null;
    };
    window.iframeYoutubeHtml = function (valor) {
        const id = window.youtubeIdSeguro(valor);
        if (!id) return '';
        return '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '" title="Video del producto" ' +
            'loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen ' +
            'sandbox="allow-scripts allow-same-origin allow-presentation"></iframe>';
    };

    // Registro de acciones: cada página agrega las suyas con registrarAcciones({ nombre: fn })
    const acciones = {};
    window.registrarAcciones = function (mapa) { Object.assign(acciones, mapa); };

    function despachar(evento, atributo) {
        const el = evento.target.closest ? evento.target.closest('[' + atributo + ']') : null;
        if (!el) return;
        const fn = acciones[el.getAttribute(atributo)];
        if (typeof fn !== 'function') return;
        fn(el.dataset.arg, el, evento);
    }

    document.addEventListener('click', e => despachar(e, 'data-action'));
    document.addEventListener('change', e => despachar(e, 'data-change'));

    // Imagen rota -> placeholder (reemplaza onerror="..." inline)
    document.addEventListener('error', function (e) {
        const img = e.target;
        if (img && img.tagName === 'IMG' && img.hasAttribute('data-fallback') && !img.dataset.fallbackAplicado) {
            img.dataset.fallbackAplicado = '1';
            img.src = IMAGENES_BASE_URL + PLACEHOLDER;
        }
    }, true);
})();
