import logging
import os
from datetime import timedelta

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from config import Config
from extensions import limiter
from services.seguridad import token_revocado, error_interno

from routers.auth_router import auth_bp
from routers.upload_router import upload_bp
from routers.muebles_router import muebles_bp
from routers.muebles_propios_router import muebles_propios_bp
from routers.despiece_router import despiece_bp
from routers.solicitudes_router import solicitudes_bp

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s: %(message)s'
)
logger = logging.getLogger(__name__)

Config.validar_produccion()

app = Flask(__name__, static_folder='static')
app.config['MAX_CONTENT_LENGTH'] = Config.MAX_CONTENT_LENGTH  # V-13
# V-15: solo los orígenes del frontend, con credenciales (cookie JWT)
CORS(app, origins=Config.CORS_ORIGINS, supports_credentials=True,
     allow_headers=['Content-Type', 'X-CSRF-TOKEN'],
     methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])

app.config['JWT_SECRET_KEY'] = Config.JWT_SECRET_KEY
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=Config.JWT_ACCESS_TOKEN_EXPIRES_MIN)
# V-06: JWT en cookie HttpOnly + SameSite=Strict + CSRF doble envío
app.config['JWT_TOKEN_LOCATION'] = ['cookies']
app.config['JWT_COOKIE_SECURE'] = Config.JWT_COOKIE_SECURE
app.config['JWT_COOKIE_SAMESITE'] = 'Strict'
app.config['JWT_COOKIE_CSRF_PROTECT'] = True
app.config['JWT_CSRF_IN_COOKIES'] = True
app.config['JWT_ACCESS_CSRF_HEADER_NAME'] = 'X-CSRF-TOKEN'
jwt = JWTManager(app)
limiter.init_app(app)


@jwt.token_in_blocklist_loader
def verificar_blocklist(jwt_header, jwt_payload):
    return token_revocado(jwt_payload['jti'])


@jwt.revoked_token_loader
def manejar_token_revocado(jwt_header, jwt_payload):
    return jsonify({"status": "error", "error": "La sesión fue cerrada, inicia sesión nuevamente"}), 401

# Register Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(upload_bp)
app.register_blueprint(muebles_bp)
app.register_blueprint(muebles_propios_bp)
app.register_blueprint(despiece_bp)
app.register_blueprint(solicitudes_bp)


@app.after_request
def cabeceras_seguridad(resp):
    resp.headers['X-Content-Type-Options'] = 'nosniff'
    resp.headers['X-Frame-Options'] = 'DENY'
    resp.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    resp.headers['Permissions-Policy'] = 'geolocation=(), camera=(), microphone=()'
    resp.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'"
    if request.path.startswith('/api/'):
        resp.headers['Cache-Control'] = 'no-store'
    if request.is_secure or request.headers.get('X-Forwarded-Proto') == 'https':
        resp.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    return resp


@app.errorhandler(413)
def demasiado_grande(e):
    return jsonify({"status": "error", "error": "El archivo supera el tamaño máximo permitido"}), 413


@app.errorhandler(429)
def demasiadas_peticiones(e):
    return jsonify({"status": "error", "error": "Demasiadas solicitudes, inténtalo más tarde"}), 429


@app.errorhandler(Exception)
def error_no_controlado(e):
    if isinstance(e, HTTPException):
        return jsonify({"status": "error", "error": e.name}), e.code
    return error_interno("Excepción no controlada")


@app.route('/')
def home():
    return "El backend está funcionando correctamente"


@app.route('/static/imagenes/<path:filename>')
def servir_imagen(filename):
    """Sirve archivos de imagen desde la carpeta static/imagenes"""
    return send_from_directory(Config.IMAGENES_DIR, filename)

@jwt.unauthorized_loader
def manejar_token_faltante(motivo):
    return jsonify({"status": "error", "error": "Token de autenticación requerido"}), 401


@jwt.invalid_token_loader
def manejar_token_invalido(motivo):
    return jsonify({"status": "error", "error": "Token de autenticación inválido"}), 401


@jwt.expired_token_loader
def manejar_token_expirado(jwt_header, jwt_payload):
    return jsonify({"status": "error", "error": "El token ha expirado, inicia sesión nuevamente"}), 401


if __name__ == '__main__':
    # V-15: el modo debug solo existe si APP_ENV=development
    debug_mode = Config.APP_ENV == 'development' and os.getenv('FLASK_DEBUG', 'False') == 'True'
    app.run(debug=debug_mode, port=5000)