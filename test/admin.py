"""Runs the real server and checks accounts, the superadmin dashboard, backups and upgrades."""
import json,subprocess,os,time,sqlite3,sys,tempfile,re,stat
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=tempfile.mkdtemp();DB=D+'/t.db';B='http://localhost:3077'
def start(cwd=R,**env):
    log=open(D+'/log','w');p=subprocess.Popen(['node','--disable-warning=ExperimentalWarning','--import','tsx','server/index.ts'],cwd=cwd,env={**os.environ,'PORT':'3077','DB_FILE':DB,'NODE_ENV':'production',**env},stdout=log,stderr=log)
    for _ in range(60):
        if subprocess.run(['curl','-sf','-o','/dev/null',B]).returncode==0 or p.poll() is not None:break
        time.sleep(.2)
    return p
def stop(p):p.terminate();p.wait()
def c(w,m,u,b=None,raw=False):
    a=subprocess.run(['curl','-s','-X',m,B+'/api'+u,'-b',D+'/'+w,'-c',D+'/'+w,'-w','\n%{http_code}']+(['-H','Content-Type: application/json','-d',json.dumps(b)] if b is not None else []),capture_output=True).stdout.rsplit(b'\n',1);s=int(a[1]);return s,(a[0] if raw else json.loads(a[0]))
bad=0
def ok(n,v):
    global bad;bad+=not v;print('PASS' if v else 'FAIL',n)
# a version from before superadmins makes the database, and the current one has to upgrade it
old=D+'/old';os.mkdir(old);subprocess.run(f'git -C {R} archive 3ad7c1f server shared package.json tsconfig.json | tar x -C {old} && ln -s {R}/node_modules {old}/node_modules && mkdir {old}/dist && echo x > {old}/dist/index.html',shell=True,check=True)
p=start(old);A={'email':'ana@example.com','name':'Ana','password':'wool-test-1'};_,a=c('a','POST','/register',A);stop(p)
p=start();ok('old database upgrades, Ana still logged in',c('a','GET','/me')[1]['user']['role']=='')
f=D+'/superadmin.txt';t=open(f).read();em,pw=re.search('Email: (.*)',t)[1],re.search('Password: (.*)',t)[1]
ok('login file is private',stat.S_IMODE(os.stat(f).st_mode)==0o600);ok('password not in the log',pw not in open(D+'/log').read())
ok('superadmin logs in',c('s','POST','/login',{'email':em,'password':pw})[1]['user']['role']=='super')
stop(p);p=start();q=sqlite3.connect(DB);ok('restart makes no second superadmin',q.execute("select count(*) from users where role='super'").fetchone()[0]==1)
P={'password':pw};ida=a['user']['id'];ids=c('s','GET','/me')[1]['user']['id']
# permissions
for m,u in [('GET','/admin'),('POST','/admin/users'),('PUT','/admin/users/'+ida),('POST',f'/admin/users/{ids}/password'),('POST',f'/admin/users/{ids}/delete'),('PUT','/admin/settings'),('POST','/admin/logout-all'),('POST','/admin/backups'),('POST','/admin/compact')]:
    ok('normal user refused, visitor refused: '+m+' '+re.sub(ida+'|'+ids,'ID',u),(c('a',m,u,{'role':'super','password':'wool-test-1'})[0],c('none',m,u,{})[0])==(403,401))
pr=c('a','GET','/me')[1]['profile'];pr['data']['role']='super';c('a','PUT','/profile',pr);ok('cannot promote yourself through your profile',c('a','GET','/admin')[0]==403)
c('a','GET','/me');t0=time.strftime('%Y-%m-%d',time.gmtime())
u=lambda:[x for x in c('s','GET','/admin?today='+t0)[1]['users'] if x['id']==ida][0]
ok('opening Purl counts as active',u()['last'] in (t0,time.strftime('%Y-%m-%d')) and u()['seen']>0 and u()['purchases']==0)
ok('visit shows in the chart',sum(c('s','GET','/admin?today='+t0)[1]['series']['active'])>=1)
g=lambda n:c('s','POST',f'/admin/users/{ida}/stitches',{'n':n})
old=c('a','GET','/me')[1]['profile'];ok('give 5000',g(5000)[1]=={'stitches':5000} and u()['stitches']==5000);ok('take 1200',g(-1200)[1]['stitches']==3800);ok('never below zero',g(-99999)[1]['stitches']==0);g(250)
ok('nonsense refused',[g(x)[0] for x in (0,'abc',None,2000000)]==[400]*4)
ok('normal user cannot give',c('a','POST',f'/admin/users/{ida}/stitches',{'n':5})[0]==403)
st,x=c('a','PUT','/profile',old);ok('an open app cannot overwrite the gift',st==409 and x['data']['spent']==-250)
# Purl Plus: people ask, the superadmin gives it by hand
ok('nobody has Plus at first',c('a','GET','/me')[1]['user']['plus']=='' and c('a','GET','/me')[1]['user']['ask'] is None)
site=lambda:c('none','GET','/site')[1]['sell']
ok('prices and upgrades start hidden',site() is False and c('a','GET','/me')[1]['sell'] is False and c('a','POST','/plus/ask',{'plan':'year'})[0]==403)
c('s','PUT','/admin/settings',{'sell':True});ok('one switch shows them to everyone',site() is True and c('a','GET','/me')[1]['sell'] is True and c('s','GET','/admin')[1]['settings']['sell'] is True)
ok('a bad plan is refused',c('a','POST','/plus/ask',{'plan':'gold'})[0]==400)
c('a','POST','/plus/ask',{'plan':'year'});ok('asking is remembered',c('a','GET','/me')[1]['user']['ask']['plan']=='year' and u()['plus_ask']=='year')
ok('normal user cannot give Plus',c('a','POST',f'/admin/users/{ida}/plus',{'until':'2099-01-01'})[0]==403)
ok('a bad date is refused',c('s','POST',f'/admin/users/{ida}/plus',{'until':'soon'})[0]==400)
c('s','POST',f'/admin/users/{ida}/plus',{'until':'2099-01-01'});me_=c('a','GET','/me')[1]['user'];ok('giving Plus answers the request',me_['plus']=='2099-01-01' and me_['ask'] is None)
ok('giving Plus is written down',c('s','GET','/admin')[1]['audit'][0]['what']=='Gave Plus until 2099-01-01')
c('s','POST',f'/admin/users/{ida}/plus',{'until':''});ok('Plus can be taken back',c('a','GET','/me')[1]['user']['plus']=='')
bk=c('a','GET','/me')[1]['books'][0];bk['data']['wools']=[{'id':'w1','n':'Kids','color':'#e2456f','base':'other'}]
ok('your own categories need Plus',c('a','PUT','/books/'+bk['id'],{'rev':bk['rev'],'data':bk['data']})[0]==402)
c('s','POST',f'/admin/users/{ida}/plus',{'until':'2099-01-01'});ok('with Plus they save',c('a','PUT','/books/'+bk['id'],{'rev':bk['rev'],'data':bk['data']})[0]==200)
c('s','POST',f'/admin/users/{ida}/plus',{'until':''});bk=c('a','GET','/me')[1]['books'][0];bk['data']['wools'][0]['n']='Children'
ok('after Plus ends they are kept and can be renamed',c('a','PUT','/books/'+bk['id'],{'rev':bk['rev'],'data':bk['data']})[0]==200)
bk['data']['wools'].append({'id':'w2','n':'Car','color':'#1e88a8','base':'move'});bk['rev']+=1
ok('but no new ones without Plus',c('a','PUT','/books/'+bk['id'],{'rev':bk['rev'],'data':bk['data']})[0]==402)
# more budgets and a shared household
ok('a second budget needs Plus',c('a','POST','/books',{'name':'Trip'})[0]==402)
c('s','POST',f'/admin/users/{ida}/plus',{'until':'2099-01-01'});nb=c('a','POST','/books',{'name':'Home'})[1]['id']
ok('with Plus there are two budgets',len(c('a','GET','/me')[1]['books'])==2)
code_=c('a','POST',f'/books/{nb}/invite',{})[1]['code'];ok('only the owner can invite',c('s','POST',f'/books/{nb}/invite',{})[0]==404)
ok('a wrong code is refused',c('s','POST','/books/join',{'code':'NOPE'})[0]==404)
ok('someone joins with the code',c('s','POST','/books/join',{'code':code_})[1]['id']==nb)
hb=[x for x in c('s','GET','/me')[1]['books'] if x['id']==nb][0];ok('they join as a member, without the code',hb['role']=='member' and hb['code'] is None and len(hb['people'])==2)
hb['data']['periods']['2026-01-01']={'start':'2026-01-01','end':'2026-01-31','from':'2026-01-01','income':900,'bills':[],'save':0,'already':0,'sp':[],'done':[],'mend':[],'paid':[],'pics':{}}
st_=c('s','PUT','/books/'+nb,{'rev':hb['rev'],'data':hb['data']});ok('a member can start a month and log',st_[0]==200)
hb=[x for x in c('s','GET','/me')[1]['books'] if x['id']==nb][0];hb['data']['periods']['2026-01-01']['income']=5000
ok('but cannot change the plan',c('s','PUT','/books/'+nb,{'rev':hb['rev'],'data':hb['data']})[0]==403)
c('a','DELETE',f'/books/{nb}/invite');ok('the code can be withdrawn',c('x','POST','/books/join',{'code':code_})[0] in (401,404))
ok('the member leaves',c('s','POST',f'/books/{nb}/leave',{})[0]==200 and len([x for x in c('s','GET','/me')[1]['books'] if x['id']==nb])==0)
ok('the last budget cannot be left',c('s','POST','/books/'+c('s','GET','/me')[1]['books'][0]['id']+'/leave',{})[0]==400)
ok('the owner deletes it',c('a','POST',f'/books/{nb}/leave',{})[0]==200 and len(c('a','GET','/me')[1]['books'])==1)
c('s','POST',f'/admin/users/{ida}/plus',{'until':''})
# secret spending never leaves
b=c('a','GET','/me')[1]['books'][0];today=time.strftime('%Y-%m-%d');b['data']['periods'][today]={'start':today,'end':today,'from':today,'income':1000,'bills':[],'save':0,'already':0,'sp':[{'id':'z','d':today,'a':98765.43,'c':'cafe','n':'SECRETNOTE'}],'done':[],'mend':[],'paid':[],'pics':{}};b['data']['v']='ORIGINAL'
ok('Ana saves',c('a','PUT','/books/'+b['id'],{'rev':b['rev'],'data':b['data']})[0]==200)
s,raw=c('s','GET','/admin?days=30&today='+today,raw=True);d=json.loads(raw)
# the currency list has codes of its own, which are not anybody's friend code
raw=json.dumps({**d,'settings':{**d['settings'],'currencies':None}}).encode()
ok('no amounts, notes, passwords or budgets in the dashboard',s==200 and not any(x in raw for x in [b'98765',b'SECRETNOTE',b'"pass"',b'income',b'"profile"',b'"code"']))
ok('counts right',sum(d['series']['buys'])==1 and sum(d['series']['joined'])==2 and len(d['days'])==30 and [u for u in d['users'] if u['id']==ida][0]['purchases']==1)
# no lockout
for n,r in [('block self',c('s','PUT','/admin/users/'+ids,{'blocked':True})),('demote self',c('s','PUT','/admin/users/'+ids,{'role':'',**P})),('delete self',c('s','POST',f'/admin/users/{ids}/delete',P)),('delete own superadmin account',c('s','POST','/delete-account',P))]:ok('refused: '+n,r[0]==400)
ok('wrong password refused',c('s','POST',f'/admin/users/{ida}/delete',{'password':'x'})[0]==403)
ok('email change needs password',c('s','PUT','/admin/users/'+ida,{'email':'new@example.com'})[0]==403)
# backup, block, reset, delete, restore
bk=c('s','POST','/admin/backups',{})[1]['name'];dl=c('s','POST',f'/admin/backups/{bk}/download',P,raw=True);ok('backup downloads',dl[1][:15]==b'SQLite format 3' and c('s','POST',f'/admin/backups/{bk}/download',{'password':'x'})[0]==403)
ok('cannot reach other files',c('s','POST','/admin/backups/..%2Ft.db/download',P)[0]==404)
ok('daily backup exists',any(x['kind']=='daily' for x in c('s','GET','/admin')[1]['backups']))
c('s','PUT','/admin/users/'+ida,{'blocked':True});ok('blocked: logged out and cannot log in',c('a','GET','/me')[0]==401 and c('a','POST','/login',A)==(403,{'error':'blocked'}))
c('s','PUT','/admin/users/'+ida,{'blocked':False});np=c('s','POST',f'/admin/users/{ida}/password',P)[1]['pass'];ok('reset: old password dead, new one works',c('a','POST','/login',A)[0]==401 and c('a','POST','/login',{**A,'password':np})[0]==200)
c('s','PUT','/admin/users/'+ida,{'role':'super',**P});ok('promoted',c('a','GET','/admin')[0]==200);c('s','PUT','/admin/users/'+ida,{'role':'',**P});ok('demoted',c('a','GET','/admin')[0]==403)
ok('add account',c('s','POST','/admin/users',{'name':'Cy','email':'cy@example.com'})[0]==200 and c('s','POST','/admin/users',{'name':'Cy','email':'CY@example.com'})[0]==409)
c('s','PUT','/admin/settings',{'signups':False,'banner':'Hello all','keep':3});ok('sign-up closed',c('x','POST','/register',{**A,'email':'x@example.com'})==(403,{'error':'closed'}));ok('announcement reaches people',c('a','GET','/me')[1]['banner']=='Hello all')
cur={'list':[{'code':'SAR','sym':'ر.س','name':'Riyal'},{'code':'TND','sym':'د.ت','name':'Dinar'}],'def':'SAR'}
ok('currencies start with the three defaults',[x['code'] for x in c('a','GET','/me')[1]['currencies']['list']]==['TND','USD','EUR'])
ok('normal user cannot set currencies',c('a','PUT','/admin/settings',{'currencies':cur})[0]==403)
ok('bad currency list refused',c('s','PUT','/admin/settings',{'currencies':{'list':[],'def':'SAR'}})[0]==400)
ok('currencies reach people',c('s','PUT','/admin/settings',{'currencies':cur})[0]==200 and c('a','GET','/me')[1]['currencies']==cur)
_,nw=c('n','POST','/register',{'email':'nw@example.com','name':'Nw','password':'wool-test-1'}) if c('s','PUT','/admin/settings',{'signups':True})[0]==200 else (0,0)
ok('new accounts start with the default currency',nw['books'][0]['data']['cur']=='SAR');c('s','PUT','/admin/settings',{'signups':False})
c('s','POST',f'/admin/users/{ida}/delete',P);ok('deleted',c('a','GET','/me')[0]==401 and q.execute("select count(*) from books where data like '%SECRETNOTE%'").fetchone()[0]==0)
c('s','POST','/password',{'password':pw,'next':'my-own-password-1'});ok('login file gone once password changed',not os.path.exists(f));P={'password':'my-own-password-1'}
r=c('s','POST',f'/admin/backups/{bk}/restore',P);ok('restore works',r[0]==200);ok('admin keeps login and new password',c('s','GET','/admin')[0]==200 and c('s2','POST','/login',{'email':em,**P})[0]==200)
z=c('a','POST','/login',A);ok('Ana and her budget are back',z[0]==200 and 'SECRETNOTE' in json.dumps(z[1]));ok('account made after the backup is gone',not any(u['email']=='cy@example.com' for u in c('s','GET','/admin')[1]['users']))
ok('safety copy made first',any(x['kind']=='before' for x in c('s','GET','/admin')[1]['backups']));ok('Ana can still save',c('a','PUT','/books/'+b['id'],{'rev':z[1]['books'][0]['rev'],'data':z[1]['books'][0]['data']})[0]==200)
open(D+'/backups/purl-20200101-000000-manual.db','wb').write(b'not a database');n=q.execute('select count(*) from users').fetchone()[0];r=c('s','POST','/admin/backups/purl-20200101-000000-manual.db/restore',P);ok('damaged backup changes nothing',r[0]>=400 and q.execute('select count(*) from users').fetchone()[0]==n and c('s','GET','/admin')[0]==200)
ok('restore again after a failure',c('s','POST',f'/admin/backups/{bk}/restore',P)[0]==200)
ok('compact',c('s','POST','/admin/compact',{})[0]==200);c('s','POST','/admin/logout-all',P);ok('everyone out but the admin',c('a','GET','/me')[0]==401 and c('s','GET','/me')[0]==200)
h=[x['what'] for x in c('s','GET','/admin')[1]['audit']];ok('history written',{'Restored backup','Deleted account','Reset password','Blocked account'}<=set(h))
stop(p);bd=D+'/backups/';c0=set(os.listdir(bd));aged={f'purl-20200102-00000{i}-{k}.db':d for i,(k,d) in enumerate([('daily',8),('manual',8),('before',8),('update',8),('daily',6),('manual',2.5)])}
def age(n,d):open(bd+n,'wb').write(b'x');t=time.time()-d*86400;os.utime(bd+n,(t,t))
q.execute("delete from settings where key='keep'");q.commit()
for n,d in aged.items():age(n,d)
p=start();left=set(os.listdir(bd));ok('backups older than 7 days are deleted, whatever their kind',not [n for n,d in aged.items() if d>7 and n in left]);ok('younger backups stay',all(n in left for n,d in aged.items() if d<7))
c('s','PUT','/admin/settings',{'keep':3});stop(p);p=start();left=set(os.listdir(bd));ok('the number of days can be changed',[n in left for n,d in aged.items() if d<7]==[False,True])
stop(p)
for n in os.listdir(bd):t=time.time()-20*86400;os.utime(bd+n,(t,t))
p=start();ok('there is always a fresh backup left',any(time.time()-os.path.getmtime(bd+n)<60 for n in os.listdir(bd)))
# the demo account: made once, with a year in it, and never touched again
stop(p);DE={'email':'demo@example.org','password':'a-demo-pass'};E={'DEMO_EMAIL':DE['email'],'DEMO_PASSWORD':DE['password']};n0=q.execute('select count(*) from users').fetchone()[0]
p=start(**E);st,x=c('d','POST','/login',DE);ok('demo account is made at the start, with a year in it',st==200 and x['user']['role']=='' and len(x['books'][0]['data']['periods'])==12)
ok('demo password not in the log',DE['password'] not in open(D+'/log').read())
c('d','POST','/password',{'password':DE['password'],'next':'another-pass'});stop(p);p=start(**E)
ok('a restart makes no second one and keeps its password',q.execute('select count(*) from users').fetchone()[0]==n0+1 and c('d','POST','/login',{**DE,'password':'another-pass'})[0]==200)
stop(p);p=start(**{**E,'DEMO_EMAIL':'new@example.org','DEMO_PASSWORD':'short'});ok('a password that is too short makes no account, and Purl still starts',q.execute('select count(*) from users').fetchone()[0]==n0+1 and c('d','GET','/me')[0]==200)
stop(p);print('integrity',q.execute('pragma integrity_check').fetchone()[0],'| failures:',bad)
if bad:print(open(D+'/log').read()[-1500:])
sys.exit(bool(bad))
