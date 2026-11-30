import logging
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required, get_jwt, set_access_cookies, unset_jwt_cookies
)
from services.auth_service import AuthService
from services.auditoria_service import registrar
from services.seguridad import error_interno, revocar_token

logger = logging.getLogger(__name__)
auth_bp = Blueprint('auth_bp', __name__)


@auth_bp.route('/api/login', methods=['POST'])
def login():
    datos = request.get_json(silent=True) or {}
    try:
        resultado = AuthService.autenticar(
            datos.get('usuario'), datos.get('password'), request.remote_addr or '?'
        )
    except Exception:
        return error_interno("Error inesperado durante el login")

    if not resultado:
        return jsonify({"status": "error", "error": "Datos inválidos"}), 400

    if not resultado.get("success"):
        if resultado.get("locked"):
            respuesta = jsonify({"status": "error", "error": resultado["error"]})
            respuesta.status_code = 429
            respuesta.headers['Retry-After'] = str(resultado.get("retry_after", 60))
            return respuesta
        return jsonify({"status": "error", "error": resultado.get("error")}), 401

    admin = resultado["admin"]
    registrar("LOGIN", "sesion", None, admin['id_admin'], admin['nombre_usuario'])
    # V-06: el JWT viaja en cookie HttpOnly; no se entrega en el cuerpo de la respuesta
    respuesta = jsonify({"status": "success", "usuario": admin['nombre_usuario'], "rol": admin.get('rol')})
    set_access_cookies(respuesta, resultado["access_token"])
    return respuesta, 200


@auth_bp.route('/api/logout', methods=['POST'])
@jwt_required()
def logout():
    token = get_jwt()
    try:
        revocar_token(token['jti'], token['exp'])
    except Exception:
        return error_interno("No se pudo revocar el token en el logout")
    registrar("LOGOUT", "sesion", None, int(token['sub']), token.get('usuario'))
    respuesta = jsonify({"status": "success"})
    unset_jwt_cookies(respuesta)
    return respuesta, 200


@auth_bp.route('/api/sesion', methods=['GET'])
@jwt_required()
def sesion():
    token = get_jwt()
    return jsonify({"status": "success", "usuario": token.get('usuario'), "rol": token.get('rol')}), 200
