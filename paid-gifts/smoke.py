from pathlib import Path
import hashlib,json,secrets,time,requests,datetime as dt
root=Path(__file__).resolve().parent
local='http://127.0.0.1:8643'
def sha(b):return hashlib.sha256(b).hexdigest()
def run(server=local,secret='q'*43):
    session=requests.Session()
    ident=secrets.token_urlsafe(12)
    access=[ident+secrets.token_urlsafe(20) for i in range(3)]
    url=server+'/manage/'+ident
    def api(method,path,content=None,extra=None,code=204):
        r=session.request(method,url+'/'+path,data=content,headers={'Authorization':'Bearer '+secret,**(extra or {})},allow_redirects=False,timeout=25)
        assert r.status_code==code,(path,r.status_code,code)
    def view(index,path,code,headers=None,method='GET'):
        r=session.request(method,server+'/g/'+access[index]+'/'+path,headers=headers,allow_redirects=False,timeout=20)
        assert r.status_code==code,(path,r.status_code,code)
        assert 'no-store' in r.headers['Cache-Control']
        return r
    assert session.post(url+'/publish',data=b'{}',timeout=20).status_code==404
    assert session.get(server+'/app.js',timeout=20).status_code==200
    assets=[]
    for i,k in enumerate(['Mia-help','Avery-brave']):
        folder=root.parent/'.wonderpost'/'stock'/'v2'/'review'/k
        # Local fixtures spanning multiple SQLite rows.
        assets.append([(folder/'video.mp4').read_bytes()[:1400000],(folder/'certificate.pdf').read_bytes()])
    spec={'items':[{'name':n,'scene':s,'hash':sha(access[i].encode()),'video':sha(assets[i][0]),'card':sha(assets[i][1])} for i,(n,s) in enumerate([('Mia','help'),('Avery','brave')])]}
    def release(ttl,code=204):
        spec['expiresAt']=(dt.datetime.now(dt.timezone.utc)+dt.timedelta(seconds=ttl)).isoformat().replace('+00:00','Z')
        api('POST','publish',json.dumps(spec).encode(),code=code)
    try:
        view(0,'details',404)
        path='/g/'+access[0]
        short=session.get(server+path+'?view=email',allow_redirects=False,timeout=20)
        assert short.status_code==307 and short.headers['Location']==path+'/'
        assert 'no-store' in short.headers['Cache-Control']
        assert session.get(server+path[:-1],allow_redirects=False,timeout=20).status_code==404
        assert view(0,'',200).content.startswith(b'<!doctype html>')
        release(-1,422)
        api('PUT','file/0/video',assets[0][0],{'X-File-SHA256':'0'*64},422)
        for i,files in enumerate(assets):
            for k,data in zip(['video','card'],files):
                if i==1 and k=='card':
                    release(120,409)
                    view(0,'video.mp4',404)
                api('PUT',f'file/{i}/{k}',data,{'X-File-SHA256':sha(data)})
        release(120)
        api('POST','publish',json.dumps(spec).encode())
        release(180,409)
        assert view(0,'details',200).json()['name']=='Mia'
        assert view(1,'details',200).json()['name']=='Avery'
        view(2,'details',404)
        view(2,'download.mp4',404)
        for i in [0,1]:
            v,card=assets[i]
            assert view(i,'video.mp4',200).content==v
            assert view(i,'download.mp4',200).content==v
            assert view(i,'card.pdf',200).content==card
            for span,expected in [('524280-524292',v[524280:524293]),('-7',v[-7:]),('1048575-',v[1048575:])]:
                assert view(i,'video.mp4',206,{'Range':'bytes='+span}).content==expected
            view(i,'video.mp4',416,{'Range':'bytes=50000001-'})
            assert view(i,'video.mp4',200,method='HEAD').headers['Content-Length']==str(len(v))
    finally:
        api('DELETE','revoke')
    for i in [0,1]:
        for k in ['details','video.mp4','download.mp4','card.pdf']:view(i,k,404)
    release(60,409)
    ident=secrets.token_urlsafe(12)
    access=[ident+secrets.token_urlsafe(20)]
    url=server+'/manage/'+ident
    spec['items']=spec['items'][:1]
    spec['items'][0]['hash']=sha(access[0].encode())
    for k,data in zip(['video','card'],assets[0]):
        api('PUT',f'file/0/{k}',data,{'X-File-SHA256':sha(data)})
    release(3)
    view(0,'details',200)
    time.sleep(3.5)
    for k in ['details','video.mp4','download.mp4','card.pdf']:view(0,k,404)
    print('Auth, live expiry, digest, atomic family staging, isolation, GET/HEAD/ranges, idempotency and permanent withdrawal passed.')
if __name__=='__main__':run()
