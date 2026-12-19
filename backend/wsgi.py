import sys
import os

# Agregar la carpeta backend al path para que funcionen los imports
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app import app as application
