import logging
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from repositories.muebles_repository import MueblesRepository
from services.imagen_service import ImagenService
from services.auth_service import AuthService
from services.auditoria_service import registrar
from services.seguridad import error_interno, rol_requerido

logger = logging.getLogger(__name__)
muebles_bp = Blueprint('muebles_bp', __name__)


@muebles_bp.route('/api/muebles', methods=['GET'])
def obtener_muebles():
    try:
        return jsonify(MueblesRepository.get_all_muebles()), 200
    except Exception:
        return error_interno("Error obteniendo el listado de muebles")


@muebles_bp.route('/api/admin/muebles', methods=['GET'])
@jwt_required()
def obtener_muebles_admin():
    """Listado con precio_costo: solo para administradores autenticados (V-08)."""
    try:
        return jsonify(MueblesRepository.get_all_muebles(incluir_costo=True)), 200
    except Exception:
        return error_interno("Error obteniendo el listado administrativo")


@muebles_bp.route('/api/muebles/destacados', methods=['GET'])
def obtener_muebles_destacados():
    """Devuelve los 3 muebles más caros para mostrar en el home"""
    try:
        return jsonify(MueblesRepository.get_muebles_destacados()), 200
    except Exception:
        return error_interno("Error obteniendo muebles destacados")


@muebles_bp.route('/api/muebles/<sku>', methods=['GET'])
def obtener_mueble(sku):
    try:
        mueble = MueblesRepository.get_mueble_by_sku(sku)
    except Exception:
        return error_interno(f"Error obteniendo el mueble {sku[:50]!r}")

    if not mueble:
        return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404
    return jsonify(mueble), 200


@muebles_bp.route('/api/muebles/<sku>', methods=['DELETE'])
@rol_requerido('superadmin')
def eliminar_mueble(sku):
    try:
        imagen = MueblesRepository.get_imagen_by_sku(sku)
        if imagen is None:
            return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404

        if not MueblesRepository.delete_mueble(sku):
            return jsonify({"status": "error", "error": "Mueble no encontrado"}), 404

        if imagen:
            try:
                ImagenService.eliminar_imagen(imagen)
            except Exception:
                logger.exception("Mueble eliminado en BD, pero no se pudo borrar la imagen '%s'", imagen)

        registrar("ELIMINAR_MUEBLE", "muebles", f"sku={sku[:50]}",
                  int(get_jwt_identity()), get_jwt().get('usuario'))
        return jsonify({"status": "success", "mensaje": "Mueble eliminado correctamente."}), 200
    except Exception:
        return error_interno("Error eliminando un mueble")


@muebles_bp.route('/api/muebles/limpiar', methods=['POST'])
@rol_requerido('superadmin')
def limpiar_muebles():
    """Elimina todos los muebles. Exige rol superadmin y reautenticación con contraseña (V-10)."""
    datos = request.get_json(silent=True) or {}
    password = datos.get('password')
    if not password or not isinstance(password, str):
        return jsonify({"status": "error", "error": "Debes confirmar con tu contraseña"}), 400

    id_admin = int(get_jwt_identity())
    usuario = get_jwt().get('usuario')
    try:
        if not AuthService.verificar_password(id_admin, password):
            registrar("LIMPIAR_RECHAZADO", "muebles", "reautenticación fallida", id_admin, usuario)
            return jsonify({"status": "error", "error": "Contraseña incorrecta"}), 401

        cantidad = MueblesRepository.limpiar_todos_muebles()
        registrar("LIMPIAR_MUEBLES", "muebles", f"registros={cantidad}", id_admin, usuario)
        return jsonify({
            "status": "success",
            "mensaje": f"Se eliminaron {cantidad} registros de la base de datos."
        }), 200
    except Exception:
        return error_interno("Error limpiando la base de datos de muebles")
