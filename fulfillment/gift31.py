"""Render two private review packages from the approved fixed 20s demo cuts."""
from pathlib import Path
import subprocess as sp,sys,random,math,wave,array,shutil,tempfile
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.wonderpost/deps'))
from PIL import Image,ImageDraw,ImageFont
from review import fingerprint
ff=shutil.which('ffmpeg') or str(next((root/'.wonderpost/deps/imageio_ffmpeg/binaries').glob('*.exe')))
W,H=704,1232
gold='#edc880'
ink='#123e36'
red='#932339'
paper='#fff5dd'
def panel(name,end,lines,title='The Nice List'):
 im=Image.new('RGB',(W,H),ink if end else '#71182c')
 d=ImageDraw.Draw(im)
 for i in [32,39]:
  d.rounded_rectangle((i,i,W-i,H-i),42,outline=gold,width=2)
 for x,y in [(352,170),(352,1060)]:
  for j in range(8):
   a=j*math.pi/4
   def pt(r,b=0):return x+math.sin(a)*r+math.cos(a)*b,y+math.cos(a)*r-math.sin(a)*b
   d.line([pt(0),pt(45)],gold,3)
   for s in [-1,1]:d.line([pt(22),pt(33,10*s)],gold,3)
 def label(t,y,size,col=paper,font='georgia'):
  f=ImageFont.truetype('C:/Windows/Fonts/'+font+'.ttf',size)
  assert d.textlength(t,font=f)<620,t
  d.text((352,y),t,col,font=f,anchor='mm')
 label('N O R T H   P O L E',270,23,gold,'arialbd')
 if end:
  d.rounded_rectangle((70,333,634,959),18,paper)
  label(title,414,56,ink)
  label(name,553,100,red,'georgiai')
  d.line((165,641,539,641),'#ba8b42',2)
  for i,line in enumerate(lines):label(line,705+i*45,31,ink)
  label('Santa Claus',876,66,red,'ITCEDSCR')
 else:
  label('Special delivery',470,65)
  label('for',602,46,gold,'georgiai')
  label(name,745,122,paper,'georgiai')
  label('F R O M   S A N T A',918,23,gold,'arialbd')
 return im
def music(path):
 rate=24000
 samples=array.array('h',[0])*(31*rate)
 for start,notes in [(0,[523,659,784,1047]),(24,[784,659,523,587,659,784,1047])]:
  for i,hz in enumerate(notes):
   offset=int((start+.12+i*(.69 if start==0 else .77))*rate)
   for n in range(min(2*rate,len(samples)-offset)):
    t=n/rate
    a=math.tau*hz*t
    samples[offset+n]+=int(3100*min(1,t*80)*math.exp(-3*t)*(math.sin(a)+.25*math.sin(2.01*a)+.12*math.sin(3*a)))
 with wave.open(str(path),'wb') as w:
  w.setparams((1,2,rate,0,'NONE','NONE'))
  w.writeframes(samples.tobytes())
def make(name,lines,tmp):
 out=root/'.wonderpost/gift31'/name
 out.mkdir(exist_ok=True,parents=True)
 rng=random.Random(52)
 flakes=[(rng.randrange(W),rng.randrange(H),rng.randint(40,130),rng.randint(1,4)) for _ in range(115)]
 for end,seconds in enumerate((4,7)):
  art=panel(name,end,lines)
  if end:art.save(out/'certificate.pdf',resolution=130,quality=98)
  proc=sp.Popen([ff,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','704x1232','-r','24','-i','-','-vf',f'fade=in:d=0.35,fade=out:st={seconds-.38}:d=0.38','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',str(tmp/f'{end}.mp4')],stdin=sp.PIPE)
  for frame in range(seconds*24):
   im=art.copy()
   d=ImageDraw.Draw(im)
   t=frame/24
   for x,y,v,r in flakes:
    u=(x+18*math.sin(t+x)+10*t)%W
    z=(y+t*v)%H
    if 64<u<640 and 245<z<972:continue
    d.ellipse((u-r,z-r,u+r,z+r),paper)
   proc.stdin.write(im.tobytes())
  proc.stdin.close()
  if proc.wait():raise RuntimeError('render failed')
 src=root/'cloudflare-site/public'/(name.lower()+'.mp4')
 sp.run([ff,'-loglevel','error','-y','-i',tmp/'0.mp4','-i',src,'-i',tmp/'1.mp4','-i',tmp/'bells.wav','-filter_complex','[1:v]scale=704:1232,setsar=1,fade=in:d=0.2,fade=out:st=19.8:d=0.2[m];[0:v][m][2:v]concat=n=3:v=1:a=0[v];[1:a]adelay=4000:all=1[voice];[voice][3:a]amix=inputs=2:duration=longest:normalize=0[a]','-map','[v]','-map','[a]','-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',out/'video.mp4'],check=True)
 fingerprint(out)
 print(name,(out/'video.mp4').stat().st_size)
if __name__=='__main__':
 with tempfile.TemporaryDirectory(dir=root/'.wonderpost') as temp:
  tmp=Path(temp)
  music(tmp/'bells.wav')
  make('Mia',['For reading your little sister','a bedtime story.'],tmp)
  make('Avery',['For helping your little brother','build a snowman.'],tmp)
