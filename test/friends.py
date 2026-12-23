"""Runs the real server and checks that friends see streaks and never budgets."""
import json,subprocess,os,time,sys,tempfile
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=tempfile.mkdtemp();B='http://localhost:3078'
p=subprocess.Popen(['node','--disable-warning=ExperimentalWarning','--import','tsx','server/index.ts'],cwd=R,env={**os.environ,'PORT':'3078','DB_FILE':D+'/t.db','NODE_ENV':'production'},stdout=subprocess.DEVNULL)
for _ in range(60):
    if subprocess.run(['curl','-sf','-o','/dev/null',B]).returncode==0:break
    time.sleep(.2)
def c(w,m,u,b=None):
    o=subprocess.run(['curl','-s','-X',m,B+'/api'+u,'-b',D+'/'+w,'-c',D+'/'+w,'-w','\n%{http_code}']+(['-H','Content-Type: application/json','-d',json.dumps(b)] if b is not None else []),capture_output=True,text=True).stdout.rsplit('\n',1);return int(o[1]),json.loads(o[0])
bad=0
def ok(n,v):
    global bad;bad+=not v;print('PASS' if v else 'FAIL',n)
_,a=c('a','POST','/register',{'email':'a@example.com','name':'Ana','password':'wool-test-1'});_,b=c('b','POST','/register',{'email':'b@example.com','name':'Ben','password':'wool-test-2'})
ha=a['books'][0]['id'];code=a['user']['code']
ok('one budget each',len(a['books'])==len(b['books'])==1)
for m,u in [('POST','/books'),('POST',f'/books/{ha}/invite'),('DELETE',f'/books/{ha}/invite'),('POST','/join'),('POST',f'/books/{ha}/leave')]:ok('gone: %s %s'%(m,u.replace(ha,'ID')),c('a',m,u,{'code':code,'name':'x'})[0]==404)
st,_=c('b','POST','/friends',{'code':code});_,fb=c('b','GET','/friends');_,fa=c('a','GET','/friends')
ok('link makes both friends at once',st==200 and [x['name'] for x in fb]==['Ana'] and [x['name'] for x in fa]==['Ben'])
ok('friends see only name and streaks',sorted(fb[0])==['id','name','streak','today','together'])
_,me=c('b','GET','/me');ok('friend still has only their own budget',[x['name'] for x in me['books']]==['Ben'])
ok('friend cannot write to the other budget',c('b','PUT',f'/books/{ha}',{'rev':1,'data':a['books'][0]['data']})[0]==404)
c('b','POST','/friends',{'code':code});ok('opening the link twice changes nothing',len(c('b','GET','/friends')[1])==1)
ok('own link refused',c('a','POST','/friends',{'code':code})[0]==400)
c('a','DELETE','/friends/'+b['user']['id']);ok('either can remove',c('b','GET','/friends')[1]==[])
p.terminate()
sys.exit(bool(bad))
