"""Protected-runner-only manifest sign action; verifies pinned input and same installed key."""
import base64 as b,hashlib,json,os,re,sys
from pathlib import Path
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa
def sign(body,version,game_sha,expected_body,public,key):
 assert hashlib.sha256(body).hexdigest()==expected_body and len(body)<=2097152
 assert body.endswith(b'\n') and b'\r' not in body
 lines=body.decode('ascii').splitlines()
 assert lines[0]=='WORLD3 '+version and lines[1]=='H '+game_sha
 assert re.fullmatch(r'[a-f0-9]{64}',game_sha)
 assert re.fullmatch(r'\d+\.\d+\.\d+',version)
 def fh(s):return re.fullmatch(r'[a-f0-9]{64}',s)
 f=lines[2].split(' ');assert len(f)==3 and f[0]=='B' and fh(f[1]) and 0<int(f[2])<=33554432 and str(int(f[2]))==f[2]
 size=int(f[2]); packs={}; assets={}; prevp='';preva=''
 for l in lines[3:]:
  a=l.split(' ')
  if a[0]=='P':
   assert not assets and len(a)==3 and fh(a[1]) and prevp<a[1] and 0<int(a[2])<=2097152 and str(int(a[2]))==a[2]
   prevp=a[1];packs[a[1]]=int(a[2]);size+=int(a[2])
  else:
   assert a[0]=='A' and len(a)==5 and fh(a[1]) and preva<a[1] and a[2] in packs
   assert str(int(a[3]))==a[3] and str(int(a[4]))==a[4] and 0<=int(a[3])<packs[a[2]] and 0<int(a[4])<=packs[a[2]]-int(a[3])
   preva=a[1];assets[a[1]]=(a[2],int(a[3]),int(a[4]))
 assert size<=268435456 and packs and assets
 for p,total in packs.items():
  i=0
  for o,n in sorted((o,n) for ph,o,n in assets.values() if ph==p):
   assert o==i;i+=n
  assert i==total
 pub=serialization.load_der_public_key(public)
 assert isinstance(pub,rsa.RSAPublicKey) and pub.key_size==3072 and isinstance(key,rsa.RSAPrivateKey) and key.key_size==3072
 assert key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==public
 signature=key.sign(body,padding.PKCS1v15(),hashes.SHA256())
 pub.verify(signature,body,padding.PKCS1v15(),hashes.SHA256())
 return b.b64encode(signature)+b'\n'+body
if __name__=='__main__':
 path,version,game_sha,expected,public,out=sys.argv[1:]
 body=Path(path).read_bytes();pub=b.b64decode(Path(public).read_bytes().strip(),validate=True)
 keys=json.loads(os.environ.pop('RALLY_KEY_JSON'));key=serialization.load_der_private_key(b.b64decode(keys['data'],validate=True),None);del keys
 raw=sign(body,version,game_sha,expected,pub,key)
 Path(out).write_bytes(raw);print(hashlib.sha256(raw).hexdigest())
