"""Crea (o actualiza con --actualizar) un administrador con contraseña robusta.

Uso:
    ADMIN_USER=nombre ADMIN_PASSWORD='...' python scripts/crear_admin.py
    python scripts/crear_admin.py            # pide usuario y contraseña de forma interactiva
    python scripts/crear_admin.py --actualizar
"""
import argparse
import getpass
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from werkzeug.security import generate_password_hash  # noqa: E402
import mysql.connector  # noqa: E402
from config import Config  # noqa: E402

MIN_LARGO = 15
COMUNES = {
    "123456", "12345678", "123456789", "password", "admin", "admin123", "qwerty",
    "contraseña", "contrasena", "111111", "abc123", "letmein", "welcome",
    "passwordpassword", "123456789012345", "administrador", "muebles",
}


def validar_password(usuario, password):
    if len(password) < MIN_LARGO:
        return f"La contraseña debe tener al menos {MIN_LARGO} caracteres."
    bajo = password.lower()
    if bajo in COMUNES or bajo.replace(" ", "") in COMUNES:
        return "La contraseña es demasiado común."
    if usuario and usuario.lower() in bajo:
        return "La contraseña no puede contener el nombre de usuario."
    if len(set(password)) < 6:
        return "La contraseña es demasiado repetitiva."
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--actualizar", action="store_true", help="actualiza la contraseña si el usuario existe")
    ap.add_argument("--rol", default="superadmin", choices=["superadmin", "editor"])
    args = ap.parse_args()

    usuario = os.getenv("ADMIN_USER") or input("Usuario: ").strip()
    password = os.getenv("ADMIN_PASSWORD")
    if not password:
        password = getpass.getpass("Contraseña (mín. 15 caracteres): ")
        if password != getpass.getpass("Repite la contraseña: "):
            sys.exit("Las contraseñas no coinciden.")
    if not usuario or len(usuario) > 100:
        sys.exit("Usuario inválido.")
    error = validar_password(usuario, password)
    if error:
        sys.exit(error)

    hash_pw = generate_password_hash(password, method="scrypt")
    conn = mysql.connector.connect(**Config.DB_CONFIG)
    cur = conn.cursor()
    cur.execute("SELECT id_admin FROM administrador WHERE nombre_usuario = %s", (usuario,))
    fila = cur.fetchone()
    if fila and not args.actualizar:
        sys.exit("El usuario ya existe. Use --actualizar para cambiar su contraseña.")
    if fila:
        cur.execute("UPDATE administrador SET password = %s, rol = %s WHERE id_admin = %s",
                    (hash_pw, args.rol, fila[0]))
    else:
        cur.execute("INSERT INTO administrador (nombre_usuario, password, rol) VALUES (%s, %s, %s)",
                    (usuario, hash_pw, args.rol))
    conn.commit()
    cur.close()
    conn.close()
    print(f"Administrador '{usuario}' ({args.rol}) guardado correctamente.")


if __name__ == "__main__":
    main()
