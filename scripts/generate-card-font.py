"""Generate anti-aliased Lato glyph atlases for the worker's PNG renderer.

Lato is an open font by Łukasz Dziedzic (SIL Open Font License 1.1).
Only rasterized glyphs, not font files, are included in the worker.
"""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import base64, json, subprocess
root = Path(__file__).resolve().parents[1]
sizes = [(18,False),(20,False),(24,False),(24,True),(26,True),(28,True),(34,True),(42,True),(74,True),(96,True)]
out = {}
for size,bold in sizes:
    fontfile = subprocess.check_output(['fc-match','-f','%{file}', 'Lato:style='+('Bold' if bold else 'Regular')], text=True)
    font = ImageFont.truetype(fontfile,size)
    glyphs = {}
    for i in range(32,127):
        c=chr(i)
        x0,y0,x1,y1=font.getbbox(c,anchor='ls')
        w,h=x1-x0,y1-y0
        im=Image.new('L',(max(1,w),max(1,h)))
        if w and h:
            ImageDraw.Draw(im).text((-x0,-y0),c,font=font,fill=255,anchor='ls')
        glyphs[c]=[x0,y0,w,h,round(font.getlength(c),2),base64.b64encode(im.tobytes()).decode('ascii') if w and h else '']
    out[('b' if bold else 'r')+str(size)]=glyphs
(root/'src/card-font.json').write_text(json.dumps(out,separators=(',',':')))
