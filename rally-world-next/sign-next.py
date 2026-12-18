from argparse import ArgumentParser
from pathlib import Path
from base64 import b64encode
import re
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa
arg=ArgumentParser()
for k in ['version','html','keystore','password_file','output']:
 arg.add_argument(k)
a=arg.parse_args()
html=Path(a.html).read_bytes()
ver=a.version.encode('ascii')
assert re.fullmatch(rb'[0-9]{1,3}\.[0-9]{1,2}\.[0-9]{1,2}',ver)
assert b"WORLD "+ver+b"';" in html and b"const here='"+ver+b"'" in html
k,c,_=load_key_and_certificates(Path(a.keystore).read_bytes(),Path(a.password_file).read_bytes().strip())
assert isinstance(k,rsa.RSAPrivateKey) and k.key_size==3072
data=b'WORLD2 '+ver+b'\n'+html
sig=k.sign(data,padding.PKCS1v15(),hashes.SHA256())
c.public_key().verify(sig,data,padding.PKCS1v15(),hashes.SHA256())
Path(a.output).write_bytes(b64encode(sig)+b'\n'+data)
print(b64encode(c.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode())
