"""Lanzador del ejecutable de Muebles LB.

Levanta el backend Flask y sirve el frontend estatico desde el mismo
proceso, en http://localhost:5000, y abre el navegador. Pensado para
empaquetarse con PyInstaller (ver tienda_muebles.spec).
"""
import os
import shutil
import sys
import threading
import time
import webbrowser

PUERTO = 5000
FROZEN = getattr(sys, "frozen", False)

if FROZEN:
    RECURSOS = sys._MEIPASS                       # archivos empaquetados
    CARPETA_EXE = os.path.dirname(sys.executable)  # junto al .exe
    FRONTEND_DIR = os.path.join(RECURSOS, "frontend")
    BACKEND_DIR = os.path.join(RECURSOS, "backend")
else:
    RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    CARPETA_EXE = RAIZ
    FRONTEND_DIR = os.path.join(RAIZ, "frontend")
    BACKEND_DIR = os.path.join(RAIZ, "backend")

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


def mensaje_error(texto):
    print(texto)
    if FROZEN and os.name == "nt":
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, texto, "Muebles LB", 0x10)
        except Exception:
            pass


def main():
    # Permite un .env junto al ejecutable (credenciales de BD, JWT, etc.)
    from dotenv import load_dotenv
    load_dotenv(os.path.join(CARPETA_EXE, ".env"))

    from config import Config

    # En modo empaquetado las imagenes subidas viven junto al .exe
    # (la carpeta interna del bundle es temporal y de solo lectura).
    if FROZEN:
        imagenes = os.path.join(CARPETA_EXE, "imagenes_subidas")
        os.makedirs(imagenes, exist_ok=True)
        placeholder = "producto-placeholder.jpg"
        origen = os.path.join(BACKEND_DIR, "static", "imagenes", placeholder)
        destino = os.path.join(imagenes, placeholder)
        if os.path.exists(origen) and not os.path.exists(destino):
            shutil.copy(origen, destino)
        Config.IMAGENES_DIR = imagenes

    from flask import redirect, send_from_directory
    import app as backend

    flask_app = backend.app

    # La raiz del backend devuelve texto plano: aqui lleva al sitio.
    flask_app.view_functions["home"] = lambda: redirect("/web/html/home.html")

    @flask_app.route("/web/<path:ruta>")
    def sitio(ruta):
        return send_from_directory(FRONTEND_DIR, ruta)

    url = f"http://localhost:{PUERTO}/"

    def abrir_navegador():
        time.sleep(1.5)
        webbrowser.open(url)

    threading.Thread(target=abrir_navegador, daemon=True).start()

    print(f"Muebles LB corriendo en {url}  (cierra esta ventana para detenerlo)")
    try:
        flask_app.run(host="127.0.0.1", port=PUERTO, debug=False, use_reloader=False)
    except OSError:
        mensaje_error(
            f"No se pudo iniciar: el puerto {PUERTO} ya esta en uso.\n"
            "Cierra la otra instancia de la aplicacion e intentalo de nuevo."
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
