# Erzeugt icons/paypal-qr.svg (ab 0.19.3). Aufruf im Hauptordner: pip install segno && python3 tools/make-qr.py
import segno
segno.make('https://paypal.me/CLLudwig', error='m', micro=False).save(
    'icons/paypal-qr.svg', border=4, scale=8, dark='#0e1113', light='#ffffff', xmldecl=False,
    svgclass=None, lineclass=None, title='paypal.me/CLLudwig')
