"""Read-only release/history acceptance on the legitimate Editor runner."""
import argparse
import base64
import stat
import hashlib
import json
import os
from pathlib import Path
import re
import time
import urllib.request

import catalog_quiesce as q

ROOT=Path('/srv/zoj-editor')
NONCE='332233f66f40e63621d40eb28d4526fd'
MANIFEST_SHA='81e088f9cfc93121dff428bc7342b3650af264e9b811d04d50a5bab6de87c7dc'
DB_SHA='b3de5f6b27c0a39b8fd02cbe119b9b5e7e51e2a7e912fa26b8e1c1ad122813d5'
BACKEND='6e0651760d02d2bef44d9098fb5625aee0a82509'
CATALOG='f9b6de58b8caffa279232ab5c5f485f193a40a188fbd73a7c9112a072991d7af'
OLD_FRONTEND='c33b14a99ad68f6bf60d9610b02a0339ffdbde59'
ROUTE_HOLD=b'Recovery incomplete; verify traffic and both workers before removing this file.\n'
VENDOR='d1c804918c8491a0672d9de42c71e26730dbc3769585425bb0216a7d9f4c108e'

def identity_sha(value):return q.sha(json.dumps(value,sort_keys=True,separators=(',',':')).encode())
def key(value):return json.dumps(value,sort_keys=True,separators=(',',':'))
def identifier(value):
 q.require(isinstance(value,str)and re.fullmatch('[a-z_][a-z0-9_]*',value),'invalid_history_identifier')
 return '"'+value+'"'

def verify_rows(original,current):
 expected={};observed={};extras=0
 for row in original:
  k=key(row['key']);q.require(k not in expected,'duplicate_original_history_key');expected[k]=row['sha256']
 for row in current:
  k=key(row['key']);q.require(k not in observed,'duplicate_current_history_key');observed[k]=row['sha256']
 q.require(all(observed.get(k)==v for k,v in expected.items()),'original_history_row_changed_or_missing')
 return {'original_rows':len(expected),'matched_original_rows':len(expected),'additional_rows':len(observed)-len(expected)}

def route_hold_identity(path):
 raw=q.safe_file(path);st=path.lstat()
 q.require(raw==ROUTE_HOLD and stat.S_ISREG(st.st_mode)and st.st_nlink==1 and stat.S_IMODE(st.st_mode)==0o600,'unexpected_route_recovery_hold')
 return (st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns,st.st_ctime_ns)

def release_route_hold(path,expected_identity):
 q.require(route_hold_identity(path)==expected_identity,'route_hold_cas_changed')
 os.unlink(path);q.sync_dir(path.parent);q.require(not path.exists(),'route_hold_reappeared')

def read_routes(frontend):
 opener=urllib.request.build_opener(urllib.request.ProxyHandler({}));result={}
 for path,expected in [('/api/health',BACKEND),('/release.txt',frontend)]:
  request=urllib.request.Request('http://10.10.10.118:8090'+path,headers={'Connection':'close','Cache-Control':'no-cache'})
  with opener.open(request,timeout=20)as response:
   raw=response.read(65537);q.require(response.status==200 and len(raw)<65537,'route_response_invalid')
  if path.endswith('health'):
   row=json.loads(raw);q.require(row.get('status')=='ok'and row.get('release')==expected,'backend_route_not_current')
  else:q.require(raw.decode().strip()==expected,'frontend_route_not_current')
  result[path]={'status':200,'release':expected}
 return result

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--frontend-sha',required=True);parser.add_argument('--output',type=Path,required=True);parser.add_argument('--reconcile-route-hold',action='store_true');args=parser.parse_args()
 q.require(re.fullmatch('[a-f0-9]{40}',args.frontend_sha),'invalid_frontend_sha');os.umask(0o077)
 out=args.output.parent.resolve(strict=True);temp=Path(os.environ['RUNNER_TEMP']).resolve(strict=True)
 q.require(out.is_relative_to(temp)and out!=temp and not out.stat().st_mode&0o077,'private_runner_output_required')
 report={'passed':False,'read_only':True,'application_or_database_mutation':False,'fake_account_or_app_canary':False}
 io=q.LiveIO(ROOT,{},report);io.backup=out/(args.output.stem+'-pg');io.backup.mkdir(mode=0o700,exist_ok=False)
 try:
  with io.lock():
   hold=ROOT/'config/recovery-required';hold_identity=None
   if args.reconcile_route_hold:
    q.require(args.frontend_sha==OLD_FRONTEND,'unexpected_reconciliation_frontend')
    hold_identity=route_hold_identity(hold);raw=q.safe_file(hold);st=hold.lstat()
    report['generic_route_hold_preimage']={'sha256':q.sha(raw),'base64':base64.b64encode(raw).decode(),
      'identity':list(hold_identity),'owner_uid':st.st_uid,'mode':stat.S_IMODE(st.st_mode)}
   else:q.require(not hold.exists(),'owned_hold_not_absent')
   release_preimage=q.sha(q.safe_file(ROOT/'config/release.env'))
   rows,db=io.inventory();q.require(identity_sha(db)==DB_SHA,'database_identity_changed')
   release={}
   for line in q.safe_file(ROOT/'config/release.env').decode().splitlines():
    k,v=line.split('=',1);q.require(k not in release,'duplicate_release_key');release[k]=v
   q.require(release.get('EDITOR_API_IMAGE')=='zoj-editor-api:'+BACKEND
             and release.get('EDITOR_FRONTEND_IMAGE')=='zoj-editor-frontend:'+args.frontend_sha,'release_metadata_differs')
   workers=[r for r in rows if r['running']and r['service']in q.WORKERS]
   apis=[r for r in rows if r['running']and r['service']in q.APIS]
   q.require(len(workers)==1 and workers[0]['service']==release.get('EDITOR_WORKER_SERVICE')
             and workers[0]['image_ref']=='zoj-editor-api:'+BACKEND,'current_worker_not_unique')
   q.require(apis and all(r['image_ref']=='zoj-editor-api:'+BACKEND for r in apis),'old_generation_api_running')
   ready="import time;from pathlib import Path;p=Path('/tmp/editor-worker-ready');assert p.is_file()and time.time()-p.stat().st_mtime<60;assert not Path('/tmp/editor-worker-drained').exists()"
   io.docker('exec',workers[0]['id'],'python','-c',ready)
   caps_script="""import json;from app.config import get_settings;from app import core_judge;from app.judge_catalog import CATALOG_ID,CATALOG_DIGEST,PROFILES,INTERNAL_PROFILE_IDS
s=get_settings();assert s.core_judge_api_url.startswith('https://') and s.core_judge_ca_file and s.core_judge_ca_file.is_file()
r=core_judge.request('GET','/capabilities',timeout=20)
expected={p['profile_id']for p in PROFILES.values()}|set(INTERNAL_PROFILE_IDS)
assert r['protocol']=='editor-execute-v1' and r['catalog_id']==CATALOG_ID and r['catalog_digest']==CATALOG_DIGEST
assert set(r['runtime_profile_ids'])==expected and len(expected)==24 and r['online_nodes']==12
assert r['full_suite_online_nodes']==12 and r['reference_output_online_nodes']==12
queue=core_judge.request('GET','/queue-status',timeout=20)
assert queue['paused'] is True and queue['active_count']==0 and queue['waiting_count']==0 and queue['competing_work'] is False
print(json.dumps({'tls_verified':True,'catalog_id':r['catalog_id'],'catalog_digest':r['catalog_digest'],'profiles':len(expected),'online_nodes':r['online_nodes'],'protocol':r['protocol']}))
"""
   caps=json.loads(io.docker('exec',apis[0]['id'],'python','-c',caps_script,timeout=40));q.require(caps['catalog_digest']==CATALOG,'wrong_catalog')
   folder=ROOT/'backups'/('catalog-quiesce-'+NONCE);manifest_raw=q.safe_file(folder/'original-history-manifest.private.json')
   q.require(q.sha(manifest_raw)==MANIFEST_SHA,'original_manifest_changed');manifest=json.loads(manifest_raw)
   q.require(set(manifest['tables'])==set(q.HISTORY),'wrong_original_history_scope')
   tables={};session=q.PgSession(io)
   try:
    tx=session.one("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;SET LOCAL statement_timeout='5min';SET LOCAL TIME ZONE 'UTC';SET LOCAL DateStyle='ISO, YMD';SELECT json_build_object('read_only',current_setting('transaction_read_only'));")
    q.require(tx['read_only']=='on','history_query_not_readonly')
    for table,keys in q.HISTORY.items():
     old=manifest['tables'][table];original_raw=q.safe_file(folder/(table+'.original-rows.jsonl'))
     q.require(q.sha(original_raw)==old['sha256'],'original_history_backup_changed')
     cols=old['original_columns'];q.require(set(keys)<=set(cols),'original_primary_key_missing')
     select=','.join(identifier(c)for c in cols)
     query="SELECT json_build_object('key',json_build_array("+','.join(identifier(k)for k in keys)+"),'sha256',encode(sha256(convert_to(row_to_json(t)::text,'UTF8')),'hex')) FROM (SELECT "+select+' FROM public.'+identifier(table)+') t ORDER BY '+','.join(identifier(k)for k in keys)+';'
     original=[json.loads(line)for line in original_raw.splitlines()]
     q.require(len(original)==old['rows'],'original_history_count_changed')
     tables[table]=verify_rows(original,(json.loads(line)for line in session.lines(query)))
   finally:session.close()
   counts=io.pg_counts();q.zero(counts)
   report.update(routes=read_routes(args.frontend_sha),core=caps,history=tables,original_manifest_sha256=MANIFEST_SHA,
    database_identity_preserved=True,owned_hold_absent=True,current_worker_ready=True,current_worker_count=1,
    current_running_api_count=len(apis),backend_release=BACKEND,frontend_release=args.frontend_sha)
   if args.reconcile_route_hold:
    # Both in-container paths already passed in the failed coordinator before its external503.
    # Re-probe them independently while holding the same deployment lock.
    for service in ['frontend','internal-gateway']:
     ids=io.docker('ps','-q','--filter','label=com.docker.compose.project='+q.PROJECT,
                   '--filter','label=com.docker.compose.service='+service).split()
     q.require(len(ids)==1,'gateway_identity_ambiguous')
     health=json.loads(io.docker('exec',ids[0],'wget','-q','-O','-','http://127.0.0.1:8081/api/health'))
     q.require(health.get('status')=='ok'and health.get('release')==BACKEND,'restored_gateway_backend_mismatch')
     if service=='frontend':
      q.require(io.docker('exec',ids[0],'wget','-q','-O','-','http://127.0.0.1:8081/release.txt').strip()==OLD_FRONTEND,
                'restored_gateway_frontend_mismatch')
    q.require(q.sha(q.safe_file(ROOT/'config/release.env'))==release_preimage,'reconciliation_release_changed')
    release_route_hold(hold,hold_identity)
    report.update(passed=True,read_only=False,only_mutation='Unlink exact source-matching route recovery marker and fsync',
      reconciled_generic_route_hold=True,hold_unlink_directory_fsynced=True,owned_hold_absent=True)
    return 0
   # The exact deployed Main tree carries the reviewed 1.1.1 package and its22-profile UI.
   frontrepo=Path('/srv/editor-source/editor_frontend_v1')
   tar=io.run(['git','-C',str(frontrepo),'ls-tree','-r','--name-only',args.frontend_sha]).splitlines()
   vendor=[p for p in tar if p.endswith('zoj-judge-guide-ui-1.1.1.tgz')]
   q.require(len(vendor)==1,'reviewed_guide_tarball_missing')
   import subprocess
   body=subprocess.run(['git','-C',str(frontrepo),'show',args.frontend_sha+':'+vendor[0]],stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=20)
   q.require(body.returncode==0 and hashlib.sha256(body.stdout).hexdigest()==VENDOR,'reviewed_guide_tarball_changed')
   report.update(guide_package_version='1.1.1',guide_package_sha256=VENDOR,reviewed_ui_profile_count=22,
    frontend_main_tree=io.run(['git','-C',str(frontrepo),'rev-parse',args.frontend_sha+'^{tree}']).strip(),
    manual_problems_link_behavior='Preserved by exact reviewed5ff tree; no Home link added in this deployment')
   q.require(report['frontend_main_tree']=='5ff1f3269d46cd5ece6f1169bd674641eaf3cb98','frontend_tree_differs')
   report['passed']=True
 except Exception as error:
  report.update(error_type=type(error).__name__)
  if isinstance(error,q.OpsError)and re.fullmatch('[a-z_]+',str(error)):report['error_code']=str(error)
 finally:q.private_write(args.output,(json.dumps(report,sort_keys=True)+'\n').encode())
 print('Read-only Editor acceptance '+('passed.'if report['passed']else'failed; inspect encrypted evidence.'))
 return 0 if report['passed']else 1

if __name__=='__main__':raise SystemExit(main())
