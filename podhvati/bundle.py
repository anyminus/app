"""Build the portable game without dependencies or a server."""
from pathlib import Path
import base64, json, re
root = Path(__file__).parent
files = ['scenes.webp','bridge.webp','rider.webp','gorod.mp3','mark.svg','duo.webp']
types = ['image/webp']*3 + ['audio/mpeg','image/svg+xml','image/webp']
assets = ['data:'+kind+';base64,'+base64.b64encode((root/name).read_bytes()).decode()
          for kind,name in zip(types,files)]
code = re.sub('(?m)^const paths = .*?;', 'const paths = '+json.dumps(assets)+';', (root/'game.js').read_text())
html = (root/'index.html').read_text().replace('<script src="game.js?v=gorod3"></script>', '<script>'+code+'</script>')
Path('Anyminus-Play.html').write_text(html)
