import base64, datetime, hashlib, json, os, secrets, sys
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
os.umask(0o077)
p = Path(sys.argv[1]); p.mkdir(mode=0o700)
keys=json.loads(os.environ.pop("RALLY_KEY_JSON"))
assert set(keys)=={"apk","data"} and keys['apk']!=keys['data']
for name, raw in sorted(keys.items()):
    k=serialization.load_der_private_key(base64.b64decode(raw,validate=True),None)
    assert isinstance(k,rsa.RSAPrivateKey) and k.key_size==3072 and k.public_key().public_numbers().e==65537
    spki=k.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
    dn=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,"Pocket Rally WORLD Next "+name.upper())])
    cert=(x509.CertificateBuilder().subject_name(dn).issuer_name(dn).public_key(k.public_key())
      .serial_number((int.from_bytes(hashlib.sha256(spki).digest()[:19],"big") or 1))
      .not_valid_before(datetime.datetime(2026,1,1,tzinfo=datetime.timezone.utc))
      .not_valid_after(datetime.datetime(2055,12,31,tzinfo=datetime.timezone.utc))
      .sign(k,hashes.SHA256()))
    pw=secrets.token_hex(32).encode()
    enc=serialization.BestAvailableEncryption(pw)
    (p/(name+".p12")).write_bytes(pkcs12.serialize_key_and_certificates(b"world",k,cert,None,enc))
    (p/(name+".pass")).write_bytes(pw+b"\n")
    # Only public material escapes the process.
    print(name,hashlib.sha256(spki).hexdigest(),cert.fingerprint(hashes.SHA256()).hex())
