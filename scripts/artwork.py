"""Original product studies for Lights On. Regenerate with Pillow + DejaVu Sans."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
from random import Random
import math

out = Path("public/hardware")
out.mkdir(parents=True, exist_ok=True)
rng = Random(411)

def paint(size):
    global base, pen, light, glow
    base = Image.new("RGBA",size)
    pen = ImageDraw.Draw(base)
    light = Image.new("L",size)
    glow = ImageDraw.Draw(light)

def save(name,blur=8):
    # Confine illumination to the light pipes. No idle WebView animation.
    mask=ImageChops.add(light,light.filter(ImageFilter.GaussianBlur(blur)),1.55)
    mask=ImageChops.add(mask,mask.filter(ImageFilter.GaussianBlur(blur*2)),1.18)
    mask=ImageChops.multiply(mask,base.getchannel("A"))
    white=Image.new("RGBA",base.size,"white")
    white.putalpha(mask)
    base.save(out/(name+".webp"),quality=93,method=6)
    white.save(out/(name+"-light.webp"),lossless=True,method=6)
    size=(100,56)
    thumb=Image.alpha_composite(base,white)
    thumb.thumbnail(size,Image.Resampling.LANCZOS)
    thumb.save(out/(name+"-mini.webp"),quality=90)

def gray(c): return (c,c,c+min(4,c//10))
def plate(box, radius, colors, shine=0, texture=2):
    x,y,w,h=box
    layer=Image.new("RGB",(w,h))
    pixels=layer.load()
    for v in range(h):
        k=v/(h-1)*(len(colors)-1)
        i=min(len(colors)-2,int(k))
        m=colors[i]+(colors[i+1]-colors[i])*(k-i)
        for u in range(w):
            a=u/(w-1)
            edge=shine*(math.exp(-((a-.075)/.13)**2)+.7*math.exp(-((a-.95)/.12)**2))
            pixels[u,v]=gray(max(0,min(250,int(m+edge+rng.randint(-texture,texture)))))
    mask=Image.new("L",(w,h))
    ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),radius,255)
    base.paste(layer,(x,y),mask)

def keyboard(mini):
    rows=[
        "ESC 1 2 3 4 5 6 7 8 9 0 − = ←:2",
        "TAB:1.5 Q W E R T Y U I O P [ ] \\:1.5",
        "CAPS:1.75 A S D F G H J K L ; ' ENTER:2.25",
        "SHIFT:2.25 Z X C V B N M , . / SHIFT:2.75",
        "CTRL:1.25 ◫:1.25 ALT:1.25 ━━━:6.25 ALT:1.25 FN:1.25 ▤:1.25 CTRL:1.25"]
    if not mini:
        rows[0]=rows[0].replace("ESC","`")
        rows.insert(0,"ESC _:.5 F1 F2 F3 F4 _:.5 F5 F6 F7 F8 _:.5 F9 F10 F11 F12")
    height=len(rows)*106+94
    paint((1664,height))
    plate((0,0,1664,height),23,[145,61,24,12],0)
    plate((3,3,1658,height-6),21,[58,30,24,32,23,13],6,4)
    plate((11,11,1642,height-27),16,[34,22,15,24,22],5,4)
    plate((26,32,1612,height-72),11,[14,6,15,9,4],2)
    lights=Image.new("L",base.size)
    blur=ImageDraw.Draw(lights)
    keys=[]
    for j,row in enumerate(rows):
        x=37
        y=j*106+47
        for part in row.split():
            symbol,_,a=part.partition(":")
            w=106*float(a or 1)
            if symbol!="_":
                keys.append((int(x+3),y+3,int(w)-6,symbol))
                bx=x+w*.5
                blur.ellipse((bx-56,y-14,bx+56,y+23),195)
                blur.ellipse((bx-25,y-11,bx+25,y+14),255)
                blur.rounded_rectangle((x+3,y+3,x+w-4,y+102),9,82)
                glow.ellipse((bx-20,y-6,bx+20,y+7),255)
                pen.ellipse((bx-16,y-3,bx+16,y+5),gray(70))
            x+=w
    light.paste(ImageChops.add(light,lights.filter(ImageFilter.GaussianBlur(11))))
    for x,y,w,key in keys:
        area=(x,y,x+w-1,y+99)
        glow.rounded_rectangle(area,9,2)
        pen.rounded_rectangle(area,9,gray(4))
        plate((x+1,y+1,w-2,96),8,[79,23,12,9,7,15],10)
        plate((x+6,y+2,w-12,88),7,[78,31,24,18,46],19)
        plate((x+8,y+4,w-16,84),6,[38,29,32,37,28],15,3)
        pen.line((x+11,y+4,x+w-12,y+4),gray(72))
        pen.line((x+13,y+91,x+w-13,y+91),gray(6),2)
        glow.line((x+10,y+1,x+w-12,y+1),126,2)
        glow.line((x+1,y+9,x+1,y+87),64,2)
        glow.line((x+w-3,y+9,x+w-3,y+87),76,2)
        s=28 if len(key)==1 else 16
        font=ImageFont.truetype("DejaVuSans.ttf",s)
        pos=(x+w/2,y+26)
        pen.text(pos,key,font=font,anchor="mm",fill=gray(85))
        glow.text(pos,key,font=font,anchor="mm",fill=255,stroke_width=1)
        if key in ("F","J"):
            pen.rounded_rectangle((x+w/2-10,y+70,x+w/2+10,y+74),2,gray(14))
            pen.line((x+w/2-9,y+70,x+w/2+9,y+70),gray(60))
    save("mini-us" if mini else "keyboard",5)

def memory():
    paint((1440,456))
    plate((22,80,1396,372),6,[31,19,27])
    for i in range(144):
        x=43+int(9.36*i)
        if 74<=i<=76: continue
        y=409+(i%3)
        pen.rectangle((x,y,x+6,450),fill="#a38451")
        pen.line((x+2,y,x+2,449),fill="#e1c58c",width=2)
    pen.rectangle((744,424,758,455),fill=(0,0,0,0))
    plate((28,0,1384,140),26,[168,107,80,24])
    glow.rounded_rectangle((29,1,1410,140),26,190)
    for i in range(8):
        x=i*170+122
        glow.ellipse((x-47,20,x+47,91),240)
    plate((0,73,1440,326),12,[92,48,24,30,15,31,14],8,5)
    glow.rectangle((0,73,1440,455),0)
    for reverse in [False,True]:
        def polygon(vertices,c):
            pen.polygon([(1439-x if reverse else x,y) for x,y in vertices],gray(c))
        for i in range(15):
            x=44+i*38
            polygon([(x,121),(x+24,121),(x+118,342),(x+94,342)],9)
            polygon([(x+1,122),(x+5,122),(x+96,340),(x+93,340)],56)
            polygon([(x+18,124),(x+22,124),(x+114,340),(x+110,340)],26)
        polygon([(0,96),(152,96),(306,360),(42,360),(0,316)],27)
        polygon([(0,96),(152,96),(306,360),(148,100),(0,100)],63)
        polygon([(0,108),(132,108),(267,342),(43,342),(0,300)],21)
        for y in [137,308]:
            x=1374 if reverse else 66
            pen.ellipse((x-13,y-13,x+13,y+13),gray(12),gray(58),width=2)
            pen.regular_polygon((x,y,7),6,fill=gray(31))
        polygon([(324,388),(306,365),(665,365),(552,96),(720,96),(720,388)],12)
        polygon([(344,385),(336,373),(677,373),(564,102),(720,102),(720,385)],49)
        polygon([(344,385),(338,376),(683,376),(570,105),(720,105),(720,385)],29)
        for i in range(5):
            x=597+20*i
            polygon([(x,122),(x+8,122),(x+29,179),(x+21,179)],12)
        polygon([(594,207),(603,207),(654,329),(645,329)],85)
    save("memory")

def header():
    paint((990,420))
    plate((0,0,990,420),27,[50,22,32,26],3)
    for i in range(12):
        pen.line([(0,100+11*i),(86+8*i,100+11*i),(150+8*i,50+11*i),(620+15*i,50+11*i),(990,220+10*i)],gray(48),3)
    plate((124,69,742,280),12,[87,20,11,9],9)
    for i,s in enumerate(["+5V","D","","G"]):
        x=239+i*170
        if not s: continue
        plate((x-34,154,68,88),5,[116,63,42,12])
        pen.rectangle((x-24,162,x+22,208),fill="#c4a76d",outline="#f6da91",width=5)
        pen.text((x,297),s,anchor="mm",font=ImageFont.truetype("DejaVuSans.ttf",38),fill=gray(166))
    pen.rounded_rectangle((148,78,842,96),7,gray(108))
    glow.rounded_rectangle((148,78,842,96),7,255)
    save("header")

keyboard(True)
keyboard(False)
memory()
header()
