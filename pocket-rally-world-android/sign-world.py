from pathlib import Path
import base64,sys
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes,serialization
p=Path('android/signing')
k,c,_=load_key_and_certificates((p/'world.p12').read_bytes(),(p/'pass').read_bytes().strip())
data=('WORLD1 '+sys.argv[1]+'\n').encode()+Path('index.html').read_bytes()
sig=k.sign(data,padding.PKCS1v15(),hashes.SHA256())
Path('world-update.txt').write_bytes(base64.b64encode(sig)+b'\n'+data)
print(base64.b64encode(c.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode())
