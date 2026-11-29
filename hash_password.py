"""Le due variabili segrete di mario-desk su Railway, calcolate in locale.

    uv run --no-project --with bcrypt python hash_password.py

Chiede due password (non le mostra, non le salva, non finiscono nella cronologia):
    1. quella nuova di mario-desk  -> DESK_HASH  (bcrypt, come `caddy hash-password`)
    2. quella che cboe-gex ha gia' (GEX_PASSWORD) -> GEX_BASIC (base64 di "mario:password")
Stampa i due valori da incollare nelle Variables del servizio mario-desk su Railway.
"""
import base64
import getpass

import bcrypt

desk = getpass.getpass("password nuova di mario-desk: ")
if desk != getpass.getpass("ripetila: "):
    raise SystemExit("le due password non coincidono")
gex = getpass.getpass("GEX_PASSWORD di cboe-gex (invio se non ne ha): ")

print()
print("DESK_HASH=" + bcrypt.hashpw(desk.encode(), bcrypt.gensalt(14)).decode())
print("GEX_BASIC=" + base64.b64encode(f"mario:{gex}".encode()).decode())
