// Configuración del frontend. En producción cambie solo API_ORIGIN (por ejemplo https://api.midominio.cl)
// y agregue ese mismo origen en CORS_ORIGINS del backend y en la <meta> Content-Security-Policy.
const API_ORIGIN = 'http://localhost:5000';
const API_BASE_URL = API_ORIGIN + '/api';
const IMAGENES_BASE_URL = API_ORIGIN + '/static/imagenes/';
