import logging
import re
from flask import Blueprint, request, jsonify
from extensions import limiter
from repositories.solicitudes_repository import SolicitudesRepository
from services.seguridad import error_interno

logger = logging.getLogger(__name__)
solicitudes_bp = Blueprint('solicitudes_bp', __name__)

RE_CONTACTO = re.compile(r'^[0-9+()\-.\s@A-Za-z_]{3,100}$')  # teléfono o correo
RE_CONTROL = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f]')


def _texto(valor, maximo, obligatorio=False):
    """Devuelve (texto, error). Solo acepta str."""
    if valor is None or valor == '':
        return ('', 'obligatorio') if obligatorio else ('', None)
    if not isinstance(valor, str):
        return None, 'tipo'
    valor = RE_CONTROL.sub('', valor).strip()
    if obligatorio and not valor:
        return None, 'obligatorio'
    if len(valor) > maximo:
        return None, 'largo'
    return valor, None


@solicitudes_bp.route('/api/solicitudes', methods=['POST'])
@limiter.limit("5 per 10 minutes; 30 per hour")  # V-09
def crear_solicitud():
    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        return jsonify({"status": "error", "error": "Solicitud inválida."}), 400

    # Honeypot: un humano no ve este campo; un bot sí lo rellena.
    if datos.get('sitio_web'):
        return jsonify({"status": "success", "mensaje": "Solicitud recibida con éxito", "id": 0}), 201

    campos = {}
    for nombre, maximo, obligatorio in (
        ('nombre', 255, True), ('direccion', 255, True), ('contacto', 100, True),
        ('pago', 50, False), ('mensaje', 1000, False), ('producto', 255, False),
    ):
        valor, error = _texto(datos.get(nombre), maximo, obligatorio)
        if error:
            return jsonify({"status": "error", "error": f"Campo inválido: {nombre}."}), 400
        campos[nombre] = valor

    if not RE_CONTACTO.match(campos['contacto']):
        return jsonify({"status": "error", "error": "Campo inválido: contacto."}), 400

    producto_id = datos.get('producto_id', '')
    if producto_id not in ('', None) and not isinstance(producto_id, (int, str)):
        return jsonify({"status": "error", "error": "Campo inválido: producto_id."}), 400
    if isinstance(producto_id, bool) or (isinstance(producto_id, str) and len(producto_id) > 50):
        return jsonify({"status": "error", "error": "Campo inválido: producto_id."}), 400

    try:
        id_solicitud = SolicitudesRepository.guardar_solicitud(
            producto_id, campos['producto'], campos['nombre'], campos['direccion'],
            campos['contacto'], campos['pago'], campos['mensaje']
        )
        return jsonify({"status": "success", "mensaje": "Solicitud recibida con éxito", "id": id_solicitud}), 201
    except Exception:
        return error_interno("Error guardando solicitud")
