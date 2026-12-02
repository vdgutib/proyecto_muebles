# -*- mode: python ; coding: utf-8 -*-
# Uso (desde la raiz del repo):  pyinstaller packaging/tienda_muebles.spec
import os
from PyInstaller.utils.hooks import collect_submodules

RAIZ = os.path.abspath(os.getcwd())

a = Analysis(
    [os.path.join(RAIZ, 'packaging', 'launcher.py')],
    pathex=[os.path.join(RAIZ, 'backend')],
    binaries=[],
    datas=[
        (os.path.join(RAIZ, 'frontend'), 'frontend'),
        (os.path.join(RAIZ, 'backend', 'static', 'imagenes', 'producto-placeholder.jpg'),
         os.path.join('backend', 'static', 'imagenes')),
    ],
    hiddenimports=collect_submodules('mysql.connector') + collect_submodules('routers')
                  + collect_submodules('services') + collect_submodules('repositories'),
    hookspath=[],
    runtime_hooks=[],
    excludes=['tkinter', 'matplotlib', 'scipy', 'pytest'],
    noarchive=False,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='MueblesLB',
    debug=False,
    strip=False,
    upx=False,
    console=True,   # ventana con el log del servidor; cerrarla detiene la app
)
