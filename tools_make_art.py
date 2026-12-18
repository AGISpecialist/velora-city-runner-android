#!/usr/bin/env python3
"""Original Velora City Runner art: icon + feature graphic.
Distinct from reference: full-body adult courier in motion (no face close-up,
no cap, no spray can), glowing V/core emblem, elevated neon rail, drone."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os
BOLD="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def grad(w,h,top,mid,bot):
    im=Image.new("RGB",(w,h));d=ImageDraw.Draw(im)
    for y in range(h):
        t=y/h
        c=tuple(int((top[i]*(1-t*2)+mid[i]*(t*2)) if t<.5 else (mid[i]*(2-t*2)+bot[i]*(t*2-1))) for i in range(3))
        d.line([(0,y),(w,y)],fill=c)
    return im
def skyline(d,w,base,color,seed=1,alpha=255):
    import random;rng=random.Random(seed);x=-20
    while x<w:
        bw=rng.randint(int(w*.07),int(w*.15));bh=rng.randint(int(base*.25),int(base*.75))
        d.rectangle([x,base-bh,x+bw,base],fill=color+(alpha,))
        for _ in range(14):
            wx=rng.randint(x+6,max(x+7,x+bw-12));wy=rng.randint(base-bh+8,base-14)
            d.rectangle([wx,wy,wx+5,wy+7],fill=(255,226,154,220))
        x+=bw+rng.randint(4,18)
def drone(d,cx,cy,s):
    d.line([(cx-70*s,cy-16*s),(cx+70*s,cy-16*s)],fill=(16,12,40,255),width=max(2,int(7*s)))
    for a in(-1,1):
        d.ellipse([cx+a*78*s-34*s,cy-24*s,cx+a*78*s+34*s,cy-12*s],fill=(200,225,255,170))
    d.rounded_rectangle([cx-46*s,cy-26*s,cx+46*s,cy+30*s],radius=int(20*s),fill=(24,18,54,255),outline=(126,240,255,255),width=max(2,int(4*s)))
    d.ellipse([cx-13*s,cy-11*s,cx+13*s,cy+15*s],fill=(255,46,77,255))
    d.ellipse([cx-4*s,cy-2*s,cx+4*s,cy+6*s],fill=(255,255,255,255))
def runner_side(d,cx,cy,s,jacket=(255,46,126),pants=(35,35,95),skin=(198,134,66),hair=(30,18,48)):
    """Adult courier, side profile, mid-stride. cy = feet line."""
    def limb(p,q,w,c):d.line([p,q],fill=c+(255,),width=int(w*s));d.ellipse([q[0]-w*s/2,q[1]-w*s/2,q[0]+w*s/2,q[1]+w*s/2],fill=c+(255,))
    hip=(cx-6*s,cy-150*s);sh=(cx+34*s,cy-238*s)
    # back leg extended, front leg bent
    limb(hip,(cx-78*s,cy-92*s),30,pants);limb((cx-78*s,cy-92*s),(cx-138*s,cy-16*s),24,pants)
    limb(hip,(cx+66*s,cy-104*s),30,pants);limb((cx+66*s,cy-104*s),(cx+52*s,cy-8*s),24,pants)
    # shoes
    d.rounded_rectangle([cx-162*s,cy-26*s,cx-112*s,cy-4*s],radius=int(9*s),fill=(255,255,255,255))
    d.rounded_rectangle([cx+30*s,cy-20*s,cx+86*s,cy+2*s],radius=int(9*s),fill=(255,255,255,255))
    d.rectangle([cx-162*s,cy-12*s,cx-112*s,cy-4*s],fill=jacket+(255,))
    d.rectangle([cx+30*s,cy-6*s,cx+86*s,cy+2*s],fill=jacket+(255,))
    # torso leaning forward
    d.polygon([(cx-34*s,cy-158*s),(cx+6*s,cy-252*s),(cx+62*s,cy-238*s),(cx+30*s,cy-146*s)],fill=jacket+(255,))
    # backpack + glowing core
    d.rounded_rectangle([cx-58*s,cy-246*s,cx+2*s,cy-168*s],radius=int(18*s),fill=(29,20,64,255),outline=(255,255,255,200),width=max(2,int(4*s)))
    core=[(cx-28*s,cy-232*s),(cx-6*s,cy-207*s),(cx-28*s,cy-182*s),(cx-50*s,cy-207*s)]
    d.polygon(core,fill=(57,213,232,255))
    d.polygon([(cx-28*s,cy-219*s),(cx-17*s,cy-207*s),(cx-28*s,cy-195*s),(cx-39*s,cy-207*s)],fill=(234,255,255,255))
    # arms pumping
    limb(sh,(cx+92*s,cy-186*s),22,jacket);limb((cx+92*s,cy-186*s),(cx+58*s,cy-140*s),18,skin)
    limb((cx+16*s,cy-232*s),(cx-34*s,cy-182*s),22,jacket);limb((cx-34*s,cy-182*s),(cx+8*s,cy-146*s),18,skin)
    # head (adult, hair, no cap)
    hx,hy=cx+62*s,cy-272*s
    d.ellipse([hx-30*s,hy-30*s,hx+30*s,hy+30*s],fill=skin+(255,))
    d.pieslice([hx-31*s,hy-33*s,hx+31*s,hy+29*s],start=150,end=355,fill=hair+(255,))
    d.rectangle([hx-31*s,hy-16*s,hx-18*s,hy+8*s],fill=hair+(255,))
def v_emblem(d,cx,cy,s):
    d.polygon([(cx-70*s,cy-58*s),(cx-28*s,cy-58*s),(cx,cy+18*s),(cx+28*s,cy-58*s),(cx+70*s,cy-58*s),(cx,cy+66*s)],fill=(255,209,102,255))
    d.polygon([(cx,cy-30*s),(cx+20*s,cy-8*s),(cx,cy+14*s),(cx-20*s,cy-8*s)],fill=(57,213,232,255))
def make_icon(path,size=1024):
    im=grad(size,size,(13,42,74),(58,12,163),(11,6,32)).convert("RGBA")
    d=ImageDraw.Draw(im,"RGBA");S=size/1024
    skyline(d,size,int(size*.62),(26,10,66),seed=7)
    # elevated neon rail deck
    d.polygon([(0,size*.86),(size,size*.70),(size,size),(0,size)],fill=(24,12,58,255))
    for i in range(9):
        t=i/8;x1=t*size;y1=size*.86-t*size*.16
        d.line([(x1,y1),(x1-size*.05,y1+size*.13)],fill=(90,80,160,255),width=int(7*S))
    d.line([(0,size*.845),(size,size*.685)],fill=(255,209,102,255),width=int(10*S))
    d.line([(0,size*.885),(size,size*.725)],fill=(126,240,255,255),width=int(6*S))
    # motion streaks
    for i,(y,l) in enumerate([(0.34,0.30),(0.44,0.22),(0.54,0.34)]):
        d.line([(size*0.04,size*y),(size*(0.04+l),size*y)],fill=(126,240,255,150),width=int(9*S))
    glow=Image.new("RGBA",(size,size),(0,0,0,0));gd=ImageDraw.Draw(glow)
    v_emblem(gd,size*.80,size*.24,1.5*S)
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(18*S)))
    d=ImageDraw.Draw(im,"RGBA");v_emblem(d,size*.80,size*.24,1.5*S)
    drone(d,size*.20,size*.17,1.15*S)
    runner_side(d,size*.47,size*.845,1.55*S)
    im.convert("RGB").save(path)
    return path
def make_feature(path):
    w,h=1024,500
    im=grad(w,h,(13,42,74),(90,24,154),(255,123,84)).convert("RGBA")
    d=ImageDraw.Draw(im,"RGBA")
    skyline(d,w,360,(30,12,74),seed=11)
    d.polygon([(0,440),(w,380),(w,h),(0,h)],fill=(22,10,54,255))
    d.line([(0,432),(w,372)],fill=(255,209,102,255),width=7)
    d.line([(0,452),(w,392)],fill=(126,240,255,255),width=4)
    runner_side(d,845,438,0.82)
    drone(d,905,88,0.8)
    v_emblem(d,92,86,0.85)
    f1=ImageFont.truetype(BOLD,92);f2=ImageFont.truetype(BOLD,54);f3=ImageFont.truetype(BOLD,30)
    d.text((168,36),"VELORA",font=f1,fill=(255,255,255,255),stroke_width=3,stroke_fill=(40,8,80,255))
    d.text((172,136),"CITY RUNNER",font=f2,fill=(255,209,102,255),stroke_width=2,stroke_fill=(40,8,80,255))
    d.text((174,208),"Deliver the cores.",font=f3,fill=(217,247,255,255))
    d.text((174,252),"Outrun the drone. Pulse Shift!",font=ImageFont.truetype(BOLD,27),fill=(255,255,255,255))
    im.convert("RGB").save(path)
    return path
if __name__=="__main__":
    root=os.path.dirname(os.path.abspath(__file__))
    print(make_icon(os.path.join(root,"icon-1024.png")))
    print(make_feature(os.path.join(root,"feature-1024x500.png")))
