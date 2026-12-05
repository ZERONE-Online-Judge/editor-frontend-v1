from pathlib import Path
import copy,importlib.util,json,unittest
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('activation_front',HERE/'catalog_activation.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class FrontendCancelTests(unittest.TestCase):
 def setUp(self):
  self.plan=json.loads((HERE/'catalog-frontend-activation-plan.json').read_bytes())
  self.plan.update(activation_approved=True,root_go_reference='root-test-only',root_proof_sha256='e'*64,
   target_main_sha='a'*40,duplicate_main_ci_cancel=True,duplicate_main_ci_run=123)
  self.run={'id':123,'head_sha':'a'*40,'head_branch':'main','event':'push','path':'.github/workflows/ci.yml',
   'repository':{'full_name':m.REPOS['frontend']},'status':'in_progress','conclusion':None}
  self.jobs=[{'id':456,'name':'build','status':'in_progress','conclusion':None,'steps':[{'name':'Build','status':'in_progress'}]}]
  self.posts=[];self.persist=[];self.after=False
 def read(self,repo,path):
  self.assertEqual(repo,m.REPOS['frontend'])
  if path=='/git/ref/heads/main':return {'object':{'sha':self.plan['target_main_sha']}}
  if path.endswith('/jobs?per_page=100'):return {'jobs':self.jobs}
  if self.after:return dict(self.run,status='completed',conclusion='cancelled')
  return self.run
 def post(self,repo,path):
  self.assertTrue(self.persist)
  self.assertIn('duplicate_main_job_summary',self.persist[-1])
  self.posts.append((repo,path));self.after=True
 def call(self):
  report={};m.cancel_exact_frontend_duplicate(self.plan,report,self.read,self.post,lambda _:None,
   lambda r:self.persist.append(copy.deepcopy(r)))
  return report
 def test_exact_new_run_only_cancelled_and_before_state_persisted(self):
  result=self.call();self.assertEqual(self.posts,[(m.REPOS['frontend'],'/actions/runs/123/cancel')])
  self.assertEqual(result['duplicate_main_after']['conclusion'],'cancelled')
 def test_each_identity_mismatch_rejected_before_write(self):
  for key,value in [('id',124),('head_sha','b'*40),('head_branch','feature'),('event','pull_request'),('path','x.yml')]:
   old=self.run[key];self.run[key]=value
   with self.subTest(key=key),self.assertRaises(ValueError):self.call()
   self.run[key]=old
  self.assertEqual(self.posts,[])
 def test_wrong_repo_rejected(self):
  self.run['repository']['full_name']=m.REPOS['backend']
  with self.assertRaises(ValueError):self.call()
  self.assertEqual(self.posts,[])
 def test_active_deploy_not_cancelled(self):
  self.jobs.append({'name':'deploy','status':'in_progress'})
  with self.assertRaisesRegex(ValueError,'active_frontend_deploy'):self.call()
  self.assertEqual(self.posts,[])
 def test_completed_ci_not_cancelled(self):
  self.run.update(status='completed',conclusion='success')
  with self.assertRaisesRegex(ValueError,'not_cancellable'):self.call()
  self.assertEqual(self.posts,[])
 def test_unapproved_or_unbound_id_rejected(self):
  self.plan['duplicate_main_ci_cancel']=False
  with self.assertRaises(ValueError):self.call()
  self.plan['duplicate_main_ci_cancel']=True;self.plan['duplicate_main_ci_run']=None
  with self.assertRaises(ValueError):self.call()
  self.assertEqual(self.posts,[])
 def test_moved_main_rejected(self):
  def read(repo,path):
   if path=='/git/ref/heads/main':return {'object':{'sha':'b'*40}}
   return self.read(repo,path)
  with self.assertRaisesRegex(ValueError,'main_ref_moved'):
   m.cancel_exact_frontend_duplicate(self.plan,{},read,self.post,lambda _:None)
  self.assertEqual(self.posts,[])
 def test_frontend_tested_tree_guard(self):
  p=self.plan
  feature={'sha':p['tested_feature_sha'],'tree':{'sha':p['expected_tree']}}
  main={'sha':p['target_main_sha'],'tree':{'sha':p['expected_tree']}}
  run={'id':p['tested_ci_run'],'head_sha':p['tested_feature_sha'],'status':'completed','conclusion':'success',
   'path':'.github/workflows/ci.yml','event':'push','repository':{'full_name':p['repository']}}
  jobs=[{'name':'build','status':'completed','conclusion':'success'}]
  result=m.validate_remote(p,'frontend',{'object':{'sha':p['target_main_sha']}},main,feature,run,jobs)
  self.assertTrue(result['passed'])
  feature['tree']['sha']='b'*40
  with self.assertRaisesRegex(ValueError,'tested_tree_differs'):
   m.validate_remote(p,'frontend',{'object':{'sha':p['target_main_sha']}},main,feature,run,jobs)
 def test_prepared_plan_no_actual_authorization(self):
  p=json.loads((HERE/'catalog-frontend-activation-plan.json').read_bytes());p['activation_approved']=False
  with self.assertRaisesRegex(ValueError,'activation_not_approved'):m.validate_plan(p,'frontend')
 def test_expected_normal_frontend_environment_and_delegate(self):
  s=(HERE.parent.parent/'.github/workflows/catalog-frontend-activation.yml').read_text()
  for text in ['editor-frontend-production','runs-on: [self-hosted, zoj-editor, editor-frontend]',
   'EDITOR_DEPLOY_PUBLIC_ORIGIN: http://10.10.10.118:8090',"':deploy/deploy-main.sh",'--component frontend','actions: read']:
   self.assertIn(text,s)
  self.assertNotIn('force-cancel',s)

class TerminalContinuationTests(unittest.TestCase):
 def test_exact_completed_expected_failure_needs_no_cancel(self):
  p=json.loads((HERE/'catalog-frontend-activation-plan.json').read_bytes());p.update(target_main_sha='a'*40,
   duplicate_main_ci_run=123,duplicate_main_ci_cancel=False,preserved_duplicate_log_sha256='b'*64,
   terminal_duplicate_failure='public-maintenance-route-probe')
  run={'id':123,'head_sha':'a'*40,'head_branch':'main','event':'push','path':'.github/workflows/ci.yml',
   'repository':{'full_name':m.REPOS['frontend']},'status':'completed','conclusion':'failure'}
  jobs=[{'name':'build','status':'completed','conclusion':'success'},{'name':'deploy','status':'completed','conclusion':'failure'}]
  def read(repo,path):return {'jobs':jobs}if path.endswith('/jobs?per_page=100')else run
  report={};m.verify_terminal_frontend_duplicate(p,report,read)
  self.assertTrue(report['terminal_duplicate_continuation']);self.assertFalse(report['cancelled_ci'])
  run['status']='in_progress'
  with self.assertRaises(ValueError):m.verify_terminal_frontend_duplicate(p,{},read)
  run['status']='completed';jobs[0]['conclusion']='failure'
  with self.assertRaises(ValueError):m.verify_terminal_frontend_duplicate(p,{},read)

class AcceptanceTests(unittest.TestCase):
 def setUp(self):
  import sys
  sys.path.insert(0,str(HERE))
  spec=importlib.util.spec_from_file_location('acceptance',HERE/'catalog_acceptance.py')
  self.a=importlib.util.module_from_spec(spec);spec.loader.exec_module(self.a)
 def test_immutable_rows_allow_new_rows(self):
  before=[{'key':['id1',1],'sha256':'a'*64}]
  after=before+[{'key':['new',2],'sha256':'b'*64}]
  self.assertEqual(self.a.verify_rows(before,after),{'original_rows':1,'matched_original_rows':1,'additional_rows':1})
 def test_changed_or_missing_original_never_accepted(self):
  before=[{'key':['id1'],'sha256':'a'*64}]
  for after in [[],[{'key':['id1'],'sha256':'b'*64}]]:
   with self.assertRaises(Exception):self.a.verify_rows(before,after)
 def test_duplicate_keys_and_sql_identifiers_rejected(self):
  row={'key':['id1'],'sha256':'a'*64}
  with self.assertRaises(Exception):self.a.verify_rows([row,row],[row])
  with self.assertRaises(Exception):self.a.identifier('id;DROP TABLE jobs')
 def test_exact_generic_marker_removal_and_changed_preimage_rejection(self):
  import tempfile
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'recovery-required';p.write_bytes(self.a.ROUTE_HOLD);p.chmod(0o600)
   identity=self.a.route_hold_identity(p);p.write_bytes(b'other marker')
   with self.assertRaises(Exception):self.a.release_route_hold(p,identity)
   self.assertTrue(p.exists());p.write_bytes(self.a.ROUTE_HOLD)
   with self.assertRaises(Exception):self.a.release_route_hold(p,identity)
   identity=self.a.route_hold_identity(p);self.a.release_route_hold(p,identity);self.assertFalse(p.exists())
 def test_generic_marker_symlink_and_permissions_refused(self):
  import tempfile
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'actual';p.write_bytes(self.a.ROUTE_HOLD);p.chmod(0o644)
   with self.assertRaises(Exception):self.a.route_hold_identity(p)
   p.chmod(0o600);link=Path(d)/'recovery-required';link.symlink_to(p)
   with self.assertRaises(Exception):self.a.route_hold_identity(link)
   self.assertTrue(p.exists())
 def test_final_acceptance_contract_is_readonly_and_original_columns(self):
  src=(HERE/'catalog_acceptance.py').read_text()
  for text in ['REPEATABLE READ READ ONLY',"cols=old['original_columns']",'current_worker_not_unique',
    "r['online_nodes']==12",'core_judge_ca_file.is_file()',"q.require(not hold.exists(),'owned_hold_not_absent')"]:
   self.assertIn(text,src)
  self.assertNotIn('alembic',src)
  self.assertNotIn('INSERT INTO',src)
  self.assertNotIn('UPDATE ',src)

if __name__=='__main__':unittest.main()
