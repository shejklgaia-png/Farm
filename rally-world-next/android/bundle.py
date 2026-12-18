from zipfile import ZipFile,ZIP_STORED,ZIP_DEFLATED,ZipInfo
from pathlib import Path
from struct import pack,unpack
from hashlib import sha256
import sys
mode,htmlfile,apkfile=sys.argv[1:]
html=Path(htmlfile).read_bytes()
html.decode('utf-8')
assert b'<html' in html and b'</html>' in html
if mode=='make':
    with ZipFile('base.apk','r') as src,ZipFile(apkfile,'w') as out:
        def write(name,content):
            entry=ZipInfo(name)
            if name in ('resources.arsc','classes.dex'):
                start=out.fp.tell()+30+len(name.encode())
                add=(-start)%4
                if add:entry.extra=pack('<HH',0xffff,add)+bytes(add)
                entry.compress_type=ZIP_STORED
            else:entry.compress_type=ZIP_DEFLATED
            out.writestr(entry,content)
        for name in src.namelist():
            write(name,src.read(name))
        write('assets/index.html',html)
        write('classes.dex',Path('dex/classes.dex').read_bytes())
else:
    with ZipFile(apkfile) as built:
        assert built.testzip() is None
        assert built.read('assets/index.html')==html
        assert built.read('classes.dex')==Path('dex/classes.dex').read_bytes()
        assert b'Ljp/farm/pocketrally/world/MainActivity;' in built.read('classes.dex')
        for name in ['resources.arsc','classes.dex']:
            item=built.getinfo(name)
            assert item.compress_type==ZIP_STORED
            base=item.header_offset+30
            built.fp.seek(base-4)
            offset=base+sum(unpack('<HH',built.fp.read(4)))
            assert offset%4==0
        print('Verified app resources, 4-byte alignment, classes.dex and exact game asset')
        print('Game SHA256',sha256(html).hexdigest())
        print('APK SHA256',sha256(Path(apkfile).read_bytes()).hexdigest())
