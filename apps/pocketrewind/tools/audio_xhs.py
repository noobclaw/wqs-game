"""Original 32-bar loop and workshop foley, generated entirely at build time."""
import numpy as np
import subprocess, re
from pathlib import Path

RATE = 44100
TAU = 2*np.pi
def timeline(seconds):
    return np.arange(round(seconds*RATE))/RATE

def synth(folder, ff):
    rng=np.random.default_rng(2501)
    def encode(name, samples, loudness):
        samples=(samples/np.max(np.abs(samples))*.85).astype('<f4')
        path=folder/(name+'.mp3')
        subprocess.run([ff,'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac',str(samples.ndim),'-i','-',
                        '-af',f'loudnorm=I={loudness}:TP=-1.8:LRA=9','-ar','44100','-b:a',
                        '144k' if name=='bgm' else '96k','-map_metadata','-1',str(path)],input=samples.tobytes(),check=True)

    beat=.75
    mix=np.zeros((RATE*96,2))
    def place(at,x,pan=0):
        i=round(at*beat*RATE)
        y=x[:,None]*np.sqrt([1-pan,1+pan])
        end=min(len(mix)-i,len(y))
        mix[i:i+end]+=y[:end]
        if end<len(y): mix[:len(y)-end]+=y[end:]
    def tine(at,n,vol,pan,duration,bell=False):
        t=timeline(duration)
        w=TAU*440*2**((n-69)/12)*(t+.00034*np.sin(t*5.1))
        env=(1-np.exp(-t*(350 if bell else 65)))*np.exp(-3*t/duration)*np.minimum(1,(duration-t)*8)
        x=np.sin(w+.33*np.sin(2*w)*np.exp(-6*t))+.19*np.sin(w*2.002)
        if bell: x+=.29*np.sin(3.97*w)*np.exp(-4*t)+.11*np.sin(6.23*w)*np.exp(-15*t)
        place(at,x*env*vol,pan)
    chords=[(41,57,60,64,67),(40,55,59,62,67),(38,53,57,60,64),(43,53,57,60,62),
            (36,55,59,62,64),(45,55,60,64,71),(38,53,57,60,65),(43,53,59,62,69)]
    phrases=[[76,72,69,67],[71,74,79,76],[77,76,72,69],[69,72,74,71],
             [67,71,76,74],[72,76,79,83],[81,77,76,72],[74,71,67,64]]
    for bar in range(32):
        part,i=divmod(bar,8)
        root,*keys=chords[i]
        base=4*bar
        tine(base,root,.44,0,2.25)
        tine(base+2.56,root+12,.18,0,1.2)
        for j,n in enumerate(keys):
            tine(base+.025*j,n,.21,(j-1.5)*.27,3.4)
            if part!=3: tine(base+2.07+.033*j,n,.10,.18,1.7)
        order=[[0,1,2,3],[2,0,3,1],[1,3,0,2],[0,2,1,3]][part]
        for j,k in enumerate(order):
            if (part==3 and j==1) or (bar%4==3 and j==3):continue
            note=phrases[i][k]
            when=base+([.06,1.55,2.07,3.56] if i%2 else [.55,1.05,2.55,3.05])[j]
            tine(when,note,.22,-.25,1.55,True)
            tine(when+.42,note,.048,.54,1.05,True)
        if part in (1,2):
            for j in range(8):
                t=timeline(.12)
                noise=rng.normal(size=len(t))
                place(base+j*.5+.05*(j%2),np.diff(noise,prepend=0)*np.exp(-50*t)*.014,.35)
            for j in (0,2.55):
                t=timeline(.4)
                place(base+j,np.sin(TAU*65*t+7*(1-np.exp(-44*t)))*np.exp(-12*t)*.32)
    mix+=rng.normal(0,.0016,mix.shape)
    encode('bgm',np.tanh(mix),-16)
    for name,dur in [('screw',.32),('brush',.45),('solder',.65),('calibrate',.42),('click',.10),('alive',1.8),('fail',.25),('cover',.32)]:
        t=timeline(dur)
        noise=rng.normal(size=t.size)
        grit=noise-np.roll(noise,1)
        def ring(freq,decay,at=0):
            s=np.maximum(0,t-at)
            return np.sin(TAU*freq*s)*np.exp(-decay*s)
        if name=='screw':
            x=sum((ring(1320,87,a)+.6*ring(440,60,a)+.3*grit*np.exp(-150*abs(t-a))) for a in [0,.044,.085,.12,.15,.176,.20,.22])
        elif name=='brush':
            x=(np.cos(14*t)**4)*(.3*grit+np.convolve(noise,np.ones(11)/6,'same'))*np.sin(np.pi*t/dur)
        elif name=='solder':
            x=(.12*grit+.3*noise*(rng.random(len(t))<.045))*(.7+.3*np.sin(55*t))+ring(1710,12)*.09
        elif name=='calibrate': x=ring(660,15)+ring(990,12,.10)+.3*ring(1320,18,.16)
        elif name=='alive': x=sum(ring(f,3,i*.084)+.13*ring(2.005*f,5,i*.084) for i,f in enumerate([261.63,392,493.88,587.33,783.99]))
        elif name=='fail': x=ring(205,19)+ring(153,22,.073)
        elif name=='cover': x=ring(120,22)+.25*ring(380,36,.07)+noise*.4*np.exp(-40*t)
        else: x=ring(584,61)+.36*ring(1150,59,.015)+noise*.25*np.exp(-95*t)
        encode(name,x*np.minimum(1,t*900)*np.minimum(1,(dur-t)*37),-17 if name=='alive' else -20)

def measure(file,ff):
    r=subprocess.run([ff,'-hide_banner','-nostats','-i',str(file),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True)
    summary=r.stderr.split('Summary:')[-1]
    print(summary)
    value=float(re.search(r'I:\s+(-?[\d.]+) LUFS',summary)[1])
    assert -17<=value<=-15
    return value
