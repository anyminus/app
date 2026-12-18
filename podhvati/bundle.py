"""Archived single-line beta only. The relay requires a secure web origin."""
from pathlib import Path
import base64, json, re
root = Path(__file__).parent
files = ['scenes.webp','bridge.webp','rider.webp','gorod.mp3','mark.svg','duo.webp']
types = ['image/webp']*3 + ['audio/mpeg','image/svg+xml','image/webp']
assets = ['data:'+kind+';base64,'+base64.b64encode((root/name).read_bytes()).decode()
          for kind,name in zip(types,files)]
code = re.sub('(?m)^const paths = .*?;', 'const paths = '+json.dumps(assets)+';', (root/'game.js').read_text())
html = (root/"index.html").read_text().split("<script>")[0]+"<script>"+code+"</script></body></html>"
Path('Anyminus-Play.html').write_text(html)
