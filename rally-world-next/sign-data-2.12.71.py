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
baseline=validate(old,b'2.12.70')
assert hashlib.sha256(baseline).hexdigest()=='856fbe70e571a72ceacf691eed65bf762db54da80d9ee1a1ef7914e1596996a7'
html=Path(candidate).read_bytes()
assert hashlib.sha256(html).hexdigest()=='4d13e2bd68c614a150609da9d13526856434fa8d2149e4b9004331d167e8c0fe'
assert len(html)+530<8388608 and b'</html>' in html
assert 21271 > 21270
html.decode('utf-8')
assert baseline!=html and html.count(b"WORLD 2.12.71';")==1 and html.count(b"const here='2.12.71'")==1
if mode=='sign':
 keys=json.loads(os.environ.pop('RALLY_KEY_JSON'))
 k=serialization.load_der_private_key(b.b64decode(keys['data'],validate=True),None)
 assert isinstance(k,rsa.RSAPrivateKey) and k.key_size==3072
 del keys
 assert k.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==spki
 raw=b'WORLD2 2.12.71\n'+html
 sig=k.sign(raw,padding.PKCS1v15(),hashes.SHA256())
 Path(out).write_bytes(b.b64encode(sig)+b'\n'+raw)
assert validate(Path(out).read_bytes(),b'2.12.71')==html
print(hashlib.sha256(Path(out).read_bytes()).hexdigest())
