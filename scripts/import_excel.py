"""Extract original catalog, ownership and visual images from the supplied XLSX.
Requires Pillow for full-resolution JPEG export. Never overwrites an existing database or seed."""
import argparse, json, pathlib, zipfile, xml.etree.ElementTree as ET, collections, posixpath, tempfile, shutil, re, io
from PIL import Image, ImageOps
NS={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','x':'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing','a':'http://schemas.openxmlformats.org/drawingml/2006/main'}
REL='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'

def extract(source, target):
    target=pathlib.Path(target)
    if (target/'seed.json').exists() or (target/'collection.db').exists():
        raise SystemExit('Ya existen datos. Importa a otra carpeta para no sobrescribir tu colección.')
    target.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(source) as z, tempfile.TemporaryDirectory(dir=target) as temp:
        tmp=pathlib.Path(temp); (tmp/'images').mkdir()
        strings=[''.join(t.text or '' for t in si.findall('.//s:t',NS)) for si in ET.fromstring(z.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in z.namelist() else []
        def sheet(n):
            return ET.fromstring(z.read(f'xl/worksheets/sheet{n}.xml'))
        def val(c):
            v=c.find('s:v',NS); x=v.text or '' if v is not None else ''
            if c.get('t')=='s': return strings[int(x)] if x else ''
            if c.get('t')=='inlineStr': return ''.join(t.text or '' for t in c.findall('.//s:t',NS))
            return x
        original={c.get('r'):val(c) for c in sheet(1).findall('.//s:c',NS)}
        rels={e.get('Id'):posixpath.normpath(posixpath.join('xl/drawings',e.get('Target'))) for e in ET.fromstring(z.read('xl/drawings/_rels/drawing1.xml.rels'))}
        images={}
        for anchor in ET.fromstring(z.read('xl/drawings/drawing1.xml')):
            row=anchor.find('x:from/x:row',NS); col=anchor.find('x:from/x:col',NS); blip=anchor.find('.//a:blip',NS)
            if row is not None and col is not None and blip is not None:
                key=(int(row.text)+1,int(col.text)+1)
                if key in images: raise ValueError(f'Imagen duplicada: {key}')
                images[key]=rels[blip.get(REL+'embed')]
        items=[]; discrepancies=[]
        for row in sheet(2).findall('.//s:row',NS):
            r=int(row.get('r')); d={c.get('r'):val(c) for c in row.findall('s:c',NS)}
            a,b,c,owned,cell,condition,packaging,notes,priority=[d.get(f'{col}{r}','') for col in 'ABCDEFGHI']
            if r==1 or not c: continue
            if cell not in original: raise ValueError(f'Celda original ausente: {cell}')
            own=original[cell].strip().upper() in ('✓','✔','TRUE','1')
            if own!=(owned=='1'): discrepancies.append(cell)
            ident=r-1; image=''
            letters, number = re.fullmatch(r'([A-Z]+)([0-9]+)',cell).groups()
            col=0
            for letter in letters: col=col*26+ord(letter)-64
            source_row=int(number)
            if original.get(f'{letters}{source_row-1}','').strip()!=c.strip():
                raise ValueError(f'Nombre no coincide con celda original: {cell}')
            media=images.get((source_row-2,col))
            if media:
                # Keep v0.1.0 filenames so existing SQLite references remain valid.
                image=f'{ident:04d}.jpeg'
                with Image.open(io.BytesIO(z.read(media))) as raw:
                    rgba=ImageOps.exif_transpose(raw).convert('RGBA')
                    bg=Image.new('RGB',rgba.size,'white'); bg.paste(rgba,mask=rgba.getchannel('A'))
                    bg.save(tmp/'images'/image,format='JPEG',quality=95,subsampling=0,optimize=True)
            items.append(dict(id=ident,name=c,series=a,category=b,source_cell=cell,image=image,quantity=int(own),condition=condition,packaging=packaging,notes=notes,priority=priority or 'Normal',purchase_cents=0,value_cents=0,location='',wishlist=False))
        if not items or len({i['id'] for i in items})!=len(items): raise ValueError('Catálogo vacío o duplicado')
        if any(not i['image'] for i in items): raise ValueError('Faltan miniaturas; se canceló la importación')
        (tmp/'seed.json').write_text(json.dumps(items,ensure_ascii=False,indent=2),encoding='utf-8')
        if (target/'images').exists() and any((target/'images').iterdir()): raise ValueError('Ya existen imágenes')
        if (target/'images').exists(): (target/'images').rmdir()
        shutil.move(str(tmp/'images'),str(target/'images')); shutil.move(str(tmp/'seed.json'),str(target/'seed.json'))
        print(json.dumps({'total':len(items),'owned':sum(i['quantity']>0 for i in items),'missing':sum(i['quantity']==0 for i in items),'images':len(images),'cached_discrepancies':discrepancies,'series':dict(collections.Counter(i['series'] for i in items))},ensure_ascii=False,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('xlsx'); p.add_argument('--data',default='data'); a=p.parse_args(); extract(a.xlsx,a.data)
