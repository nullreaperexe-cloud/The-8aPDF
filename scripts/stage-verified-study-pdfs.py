"""Copy only existing public files which passed the separate text privacy check.
The two image/manual-review PDFs are deliberately excluded; no source file is changed.
"""
from pathlib import Path
from io import BytesIO
from hashlib import sha256
import re
import requests
from pypdf import PdfReader
FOLDER='d2821525-d8d5-4448-bc5e-55a9ad7f0f64'
BASE='https://xudhjwojgxblbsebkzso.supabase.co/storage/v1/object/public/study-pdfs/'+FOLDER+'/'
ASSETS={
'aa9218ae-24ae-4845-b441-c24ca9c61790.pdf':(71157,'73a4e4d747526893b204245b45d643bd288677875118b5245bb1b950a6c4ef58'),
'd895772b-37be-421a-b28d-2fd55951147b.pdf':(53160,'e479a97c270eb63a103714a53faedb1f5038558117a27327916e1fe5e38edaf3')}
def main():
    out=Path('assets/study-pdfs')/FOLDER
    out.mkdir(parents=True,exist_ok=True)
    for name,(size,digest) in ASSETS.items():
        target=out/name
        if target.exists():
            data=target.read_bytes()
        else:
            data=bytearray()
            with requests.get(BASE+name,timeout=(8,30),stream=True,allow_redirects=False,headers={'Accept-Encoding':'identity'}) as response:
                if response.status_code!=200 or int(response.headers.get('Content-Length','0') or 0)!=size:raise RuntimeError('source response not verified')
                for chunk in response.iter_content(16384):
                    data.extend(chunk)
                    if len(data)>size:raise RuntimeError('source size overflow')
        if len(data)!=size or sha256(data).hexdigest()!=digest or not data.startswith(b'%PDF'):raise RuntimeError('source integrity mismatch')
        pages=[page.extract_text() or '' for page in PdfReader(BytesIO(data)).pages]
        if not pages or not all(t.strip() for t in pages) or re.search(r'\b(your (child|ward|son|daughter)|student (id|name)|admission (no|number)|roll no|fee (due|receipt|balance)|report card|individual attendance|medical record|parent contact)\b',' '.join(pages),re.I):
            raise RuntimeError('manual review required')
        if not target.exists():target.write_bytes(data)
        print(f'{name}: verified {size} bytes')
    print('verified staged PDFs=2, bytes=124317; other 2 remain on hold')
if __name__=='__main__':main()
