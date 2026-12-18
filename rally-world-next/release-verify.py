from pathlib import Path
import base64,re,sys,zipfile,hashlib
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding
d=Path(sys.argv[1]); package='Pocket-Rally-WORLD-Next.apk'
p=d/'world-update.txt'; sig,data=p.read_bytes().split(b'\n',1); header,html=data.split(b'\n',1)
assert header==b'WORLD2 2.10.11'
public=d/'world-next-public.txt'
key=serialization.load_der_public_key(base64.b64decode(public.read_bytes().strip(),validate=True))
key.verify(base64.b64decode(sig,validate=True),data,padding.PKCS1v15(),hashes.SHA256())
with zipfile.ZipFile(d/package) as z:
 assert z.testzip() is None
 assert 'jp.farm.pocketrally.world.next'.encode('utf-16le') in z.read('AndroidManifest.xml')
 bundled=z.read('assets/index.html')
 assert html==bundled.replace(b"WORLD 2.10.10';",b"WORLD 2.10.11';").replace(b"const here='2.10.10'",b"const here='2.10.11'")
 dex=z.read('classes.dex')
 assert public.read_bytes().strip() in dex
 assert b'https://raw.githubusercontent.com/shejklgaia-png/Farm/refs/heads/pocket-rally-world-next/world-update.txt' in dex
 assert b'/main/pocket-rally-world-android/world-update.txt' not in dex
print('PASS: signed 2.10.11 feed; matching embedded data key/channel; APK 2.10.10 same game content')
