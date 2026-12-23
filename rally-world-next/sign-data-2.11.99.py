import base64 as b,hashlib,json,os,sys
from pathlib import Path
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa
mode,previous,public,candidate,out=sys.argv[1:]
old=Path(previous).read_bytes()
spki=b.b64decode(Path(public).read_bytes().strip(),validate=True)
pub=serialization.load_der_public_key(spki)
assert isinstance(pub,rsa.RSAPublicKey) and pub.key_size==3072
def validate(raw,ver):
 sig,msg=raw.split(b'\n',1)
 assert len(sig)==512 and len(raw)<=8388608 and msg.startswith(b'WORLD2 '+ver+b'\n')
 pub.verify(b.b64decode(sig,validate=True),msg,padding.PKCS1v15(),hashes.SHA256())
 return msg.split(b'\n',1)[1]
baseline=validate(old,b'2.11.97')
assert hashlib.sha256(baseline).hexdigest()=='ae13b5d1f9f57d09d82a644cf5de069957a1e2d072b1251a317f1fec1592c22b'
html=Path(candidate).read_bytes()
assert hashlib.sha256(html).hexdigest()=='7939fdca38857439522bdfa4d13f9e4f6330e4fe02e55f4c7b9443c5c99a9630'
assert len(html)+530<8388608 and b'</html>' in html
assert 21199 > 21197
html.decode('utf-8')
assert baseline!=html and html.count(b"WORLD 2.11.99';")==1 and html.count(b"const here='2.11.99'")==1
if mode=='sign':
 keys=json.loads(os.environ.pop('RALLY_KEY_JSON'))
 k=serialization.load_der_private_key(b.b64decode(keys['data'],validate=True),None)
 assert isinstance(k,rsa.RSAPrivateKey) and k.key_size==3072
 del keys
 assert k.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==spki
 raw=b'WORLD2 2.11.99\n'+html
 sig=k.sign(raw,padding.PKCS1v15(),hashes.SHA256())
 Path(out).write_bytes(b.b64encode(sig)+b'\n'+raw)
assert validate(Path(out).read_bytes(),b'2.11.99')==html
print(hashlib.sha256(Path(out).read_bytes()).hexdigest())
