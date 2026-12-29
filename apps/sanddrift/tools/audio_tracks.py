"""Original procedurally scored loops and one-shots. No external recordings."""
import json
import os
import re
import subprocess
import numpy as np

RATE = 24000
FF = os.environ.get('FFMPEG','ffmpeg')
rng = np.random.default_rng(2400)


def voice(buf, onset, note, gain, decay, bell=False):
    # Wrap the tail over sample zero, including the sympathetic partials.
    t = np.arange(int(decay*6*RATE))/RATE
    phase = 2*np.pi*440*2**((note-69)/12)*t
    y = np.sin(phase)+.22*np.sin(phase*2.002)+.08*np.sin(phase*(4.21 if bell else 3))
    y *= (1-np.exp(-t/(.009 if bell else .035)))*np.exp(-t/decay)*gain
    np.add.at(buf,(np.arange(len(t))+int(RATE*onset))%len(buf),y)


def music(wind):
    buf = np.zeros(32*RATE)
    chords = ([(45,52,59,62),(41,48,55,60),(48,55,62,64),(43,50,57,59)] if wind else
              [(38,45,52,57),(43,50,54,59),(40,47,54,55),(45,52,59,62)])
    for k in range(8):
        root,fifth,a,b = chords[k%4]
        for j,note in enumerate([root,fifth,a,b]):
            voice(buf,4*k+.13*j,note,.32/(1+j*.28),1.58)
        for j,note in enumerate(([b,a,fifth,b+7] if k%2 else [a,b,b+7,a+12])):
            start = k*4+([.62,1.2,2.32,3.73] if wind else [.4,1.55,2.6,3.12])[j]
            if (k+j)%5:
                voice(buf,start,note+12,.094 if wind else .16,.79,wind)
                voice(buf,start+.365,note+12,.029,.92,wind)
    t = np.arange(len(buf))/RATE
    surf = np.convolve(rng.normal(size=len(t)),np.ones(28)/28,mode='same')
    return buf+surf*(.025+.017*np.cos(2*np.pi*t/8))


def ff(args, data=None):
    return subprocess.run([FF,'-hide_banner','-nostdin','-y',*args],input=data,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stderr.decode()


def render(out):
    out.mkdir()
    result={}
    for name in ['coast','wind','tap','sand','clear','aurora','ice','win']:
        loop=name in ('wind','coast')
        if loop:
            buf=np.tanh(1.2*music(name=='wind'))  # Leave headroom after lossy encoding.
        else:
            length,notes={'tap':(.12,[76]),'sand':(.37,[62,69]),'clear':(.77,[62,69,76]),
                          'aurora':(1.15,[69,76,81,86,88]),'ice':(.36,[90,97,102]),
                          'win':(1.65,[62,69,74,78,81,88])}[name]
            buf=np.zeros(int(length*RATE))
            for i,n in enumerate(notes):
                voice(buf,i*length*.47/len(notes),n,.45,length*.11,True)
            t=np.arange(len(buf))/RATE
            if name in ('sand','ice'):
                buf=buf*.2+rng.normal(size=len(buf))*np.sin(np.pi*t/length)**.6*(.18 if name=='sand' else .06)
            buf*=np.minimum(1,(length-t)*140)
        audio=(buf/np.max(abs(buf))).astype('<f4').tobytes()
        src=['-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0']
        target=-16 if loop else -23
        file=out/(name+'.mp3')
        filt='loudnorm=I=%s:TP=-1.8:LRA=9'%target
        stats=json.loads(re.search(r'\{\s*"input_i".*?\}',ff(src+['-af',filt+':print_format=json','-f','null','-'],audio),re.S)[0]) if loop else None
        gain=target-float(stats['input_i']) if loop else (-16 if name=='tap' else -9)
        for _ in range(3):
            ff(src+['-af','volume=%.3fdB'%gain,'-ar',str(RATE),'-b:a','64k',str(file)],audio)
            if not loop: break
            log=ff(['-i',str(file),'-af','ebur128=peak=true','-f','null','-'])
            value=float(re.findall(r'I:\s*(-?[0-9.]+) LUFS',log)[-1])
            peak=float(re.findall(r'Peak:\s*(-?[0-9.]+) dBFS',log)[-1])
            if -17<=value<=-15 and peak<=-1:
                print(name, value, 'LUFS, peak', peak, 'dBFS')
                result[name]=value
                break
            gain+=target-value
        else:
            raise ValueError((name,value))
    return result
