"""Verify one reviewed Editor release before using the normal coordinator."""
import argparse
import json
import os
from pathlib import Path
import re
import time
import urllib.request

HEX40 = re.compile(r'[a-f0-9]{40}')
HEX64 = re.compile(r'[a-f0-9]{64}')
ORIGIN = 'http://10.10.10.118:8090'
REPOS = {'backend': 'ZERONE-Online-Judge/editor-backend-v1',
         'frontend': 'ZERONE-Online-Judge/editor-frontend-v1'}
EXPECTED_JOBS = {'backend': {'test', 'blue-green-smoke'}, 'frontend': {'build'}}


def require(value, code):
    if not value:
        raise ValueError(code)


def validate_plan(plan, component):
    require(plan.get('schema') == 'zoj-editor-catalog-activation/v1', 'unknown_activation_plan')
    require(plan.get('component') == component, 'wrong_component')
    require(plan.get('activation_approved') is True and bool(plan.get('root_go_reference')),
            'activation_not_approved')
    require(isinstance(plan.get('root_proof_sha256'), str)
            and HEX64.fullmatch(plan['root_proof_sha256']), 'invalid_root_proof')
    for key in ['target_main_sha', 'tested_feature_sha', 'expected_tree']:
        require(isinstance(plan.get(key), str) and HEX40.fullmatch(plan[key]), 'invalid_commit_identity')
    require(type(plan.get('tested_ci_run')) is int and plan['tested_ci_run'] > 0, 'invalid_tested_run')
    require(plan.get('repository') == REPOS[component], 'wrong_repository')
    require(plan.get('maintenance_origin') == ORIGIN, 'wrong_maintenance_origin')
    require(plan.get('automatic_old_writer_restart') is False, 'automatic_old_resume_forbidden')
    if component == 'backend':
        require(plan.get('release_owned_hold') is True, 'owned_hold_release_required')
        require(plan.get('duplicate_main_ci_run') == 47508014274
                and plan.get('duplicate_main_ci_cancel') is False, 'duplicate_ci_must_remain_untouched')
        require(plan.get('failed_main_deploy_job') == 145652762793, 'wrong_historical_deploy_job')
    else:
        require(plan.get('release_owned_hold') is False, 'frontend_must_not_release_hold')
        require(plan.get('reconcile_route_hold_approved') is True, 'route_reconcile_not_approved')
        require(plan.get('failed_main_deploy_job') == 145658558065, 'wrong_failed_frontend_job')


def validate_remote(plan, component, main_ref, main_commit, feature_commit, run, jobs):
    validate_plan(plan, component)
    require(main_ref.get('object', {}).get('sha') == plan['target_main_sha'], 'main_ref_moved')
    require(main_commit.get('sha') == plan['target_main_sha']
            and main_commit.get('tree', {}).get('sha') == plan['expected_tree'], 'main_tree_changed')
    require(feature_commit.get('sha') == plan['tested_feature_sha']
            and feature_commit.get('tree', {}).get('sha') == plan['expected_tree'], 'tested_tree_differs')
    require(run.get('id') == plan['tested_ci_run'] and run.get('head_sha') == plan['tested_feature_sha']
            and run.get('status') == 'completed' and run.get('conclusion') == 'success'
            and run.get('path') == '.github/workflows/ci.yml'
            and run.get('event') in {'push', 'workflow_dispatch'}
            and run.get('repository', {}).get('full_name') == REPOS[component], 'tested_ci_not_successful')
    for name in EXPECTED_JOBS[component]:
        matches = [row for row in jobs if row.get('name') == name]
        require(len(matches) == 1 and matches[0].get('status') == 'completed'
                and matches[0].get('conclusion') == 'success', 'required_test_job_not_successful')
    return {'passed': True, 'component': component, 'target_main_sha': plan['target_main_sha'],
            'tested_feature_sha': plan['tested_feature_sha'], 'expected_tree': plan['expected_tree'],
            'tested_ci_run': plan['tested_ci_run'], 'root_proof_sha256': plan['root_proof_sha256'],
            'maintenance_origin': ORIGIN, 'main_ref_and_tested_tree_equal': True,
            'cancelled_ci': False, 'application_or_database_mutation': False}


def validate_handoff_link(plan, handoff):
    require(handoff.get('approved_phase') == 'handoff'
            and handoff.get('mutations_approved') is True
            and handoff.get('release_approved') is True, 'handoff_not_approved')
    require(handoff.get('root_proof_sha256') == plan['root_proof_sha256']
            and handoff.get('target_main_sha') == plan['target_main_sha']
            and handoff.get('target_backend_main_sha') == plan['target_main_sha'],
            'handoff_activation_proof_differs')


def read_api(repository, suffix):
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'zoj-catalog-activation'}
    if os.environ.get('GH_TOKEN'):
        headers['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']
    request = urllib.request.Request('https://api.github.com/repos/' + repository + suffix,
                                     headers=headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(request, timeout=30) as response:
        raw = response.read(4 * 1024**2 + 1)
    require(len(raw) <= 4 * 1024**2, 'oversized_github_response')
    return json.loads(raw)


def cancel_exact_frontend_duplicate(plan, report, read=read_api, post=None, sleep=time.sleep, persist=lambda report: None):
    require(plan.get('component') == 'frontend' and plan.get('duplicate_main_ci_cancel') is True,
            'frontend_duplicate_cancel_not_approved')
    run_id = plan.get('duplicate_main_ci_run')
    require(type(run_id) is int and run_id > 0, 'invalid_duplicate_main_run')
    repo = REPOS['frontend']; suffix = '/actions/runs/' + str(run_id)
    row = read(repo, suffix); jobs = read(repo, suffix + '/jobs?per_page=100')['jobs']
    require(row.get('id') == run_id and row.get('head_sha') == plan['target_main_sha']
            and row.get('head_branch') == 'main' and row.get('event') == 'push'
            and row.get('path') == '.github/workflows/ci.yml'
            and row.get('repository', {}).get('full_name') == repo, 'duplicate_main_identity_differs')
    report['duplicate_main_before'] = {k: row.get(k) for k in
        ['id', 'head_sha', 'head_branch', 'event', 'path', 'status', 'conclusion']}
    report['duplicate_main_job_summary'] = [{k: j.get(k) for k in
        ['id', 'name', 'status', 'conclusion', 'steps']} for j in jobs]
    require(row.get('status') in {'queued', 'in_progress', 'waiting', 'requested', 'pending'},
            'duplicate_main_not_cancellable')
    require(not any(j.get('name') == 'deploy' and j.get('status') == 'in_progress' for j in jobs),
            'active_frontend_deploy_cannot_be_cancelled')
    # Re-read the Main lease immediately before the one permitted write.
    require(read(repo, '/git/ref/heads/main').get('object', {}).get('sha') == plan['target_main_sha'],
            'main_ref_moved')
    if post is None:
        def post(repository, endpoint):
            request = urllib.request.Request('https://api.github.com/repos/' + repository + endpoint,
                data=b'', method='POST', headers={'Accept':'application/vnd.github+json',
                'User-Agent':'zoj-catalog-activation', 'Authorization':'Bearer ' + os.environ['GH_TOKEN']})
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            with opener.open(request, timeout=30) as response:
                require(response.status == 202, 'duplicate_cancel_not_accepted')
    persist(report)
    post(repo, suffix + '/cancel')
    report['duplicate_cancel_requested'] = run_id
    persist(report)
    for _ in range(60):
        after = read(repo, suffix)
        require(after.get('id') == run_id and after.get('head_sha') == plan['target_main_sha'],
                'duplicate_main_identity_differs')
        if after.get('status') == 'completed':
            require(after.get('conclusion') == 'cancelled', 'duplicate_main_not_cancelled')
            report['duplicate_main_after'] = {'id':run_id, 'status':'completed', 'conclusion':'cancelled'}
            report['cancelled_ci'] = run_id
            return
        sleep(2)
    raise ValueError('duplicate_cancel_timeout')


def verify_terminal_frontend_duplicate(plan, report, read=read_api):
    require(plan.get('component') == 'frontend' and plan.get('duplicate_main_ci_cancel') is False,
            'terminal_continuation_not_approved')
    run_id = plan.get('duplicate_main_ci_run')
    require(type(run_id) is int and run_id > 0, 'invalid_duplicate_main_run')
    require(isinstance(plan.get('preserved_duplicate_log_sha256'), str)
            and HEX64.fullmatch(plan['preserved_duplicate_log_sha256']), 'preserved_duplicate_log_required')
    require(plan.get('terminal_duplicate_failure') == 'public-maintenance-route-probe',
            'unexpected_duplicate_failure')
    repo = REPOS['frontend']; suffix = '/actions/runs/' + str(run_id)
    row = read(repo, suffix); jobs = read(repo, suffix + '/jobs?per_page=100')['jobs']
    require(row.get('id') == run_id and row.get('head_sha') == plan['target_main_sha']
            and row.get('head_branch') == 'main' and row.get('event') == 'push'
            and row.get('path') == '.github/workflows/ci.yml'
            and row.get('repository', {}).get('full_name') == repo, 'duplicate_main_identity_differs')
    require(row.get('status') == 'completed' and row.get('conclusion') == 'failure',
            'duplicate_main_not_terminal_expected_failure')
    require(all(j.get('status') == 'completed' for j in jobs), 'duplicate_job_still_active')
    for name,conclusion in [('build','success'),('deploy','failure')]:
        matches=[j for j in jobs if j.get('name') == name]
        require(len(matches)==1 and matches[0].get('conclusion') == conclusion,
                'unexpected_duplicate_job_result')
    report['duplicate_main_before'] = {k:row.get(k) for k in
        ['id','head_sha','head_branch','event','path','status','conclusion']}
    report['duplicate_main_job_summary'] = [{k:j.get(k) for k in
        ['id','name','status','conclusion','steps']} for j in jobs]
    report['preserved_duplicate_log_sha256'] = plan['preserved_duplicate_log_sha256']
    report['terminal_duplicate_continuation'] = True
    report['cancelled_ci'] = False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', required=True, type=Path)
    parser.add_argument('--component', required=True, choices=REPOS)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--handoff-plan', type=Path)
    parser.add_argument('--cancel-main-duplicate', action='store_true')
    args = parser.parse_args()
    os.umask(0o077)
    plan = json.loads(args.plan.read_bytes())
    validate_plan(plan, args.component)
    if args.component == 'backend':
        require(args.handoff_plan is not None, 'handoff_plan_required')
        validate_handoff_link(plan, json.loads(args.handoff_plan.read_bytes()))
    repo = REPOS[args.component]
    report = validate_remote(plan, args.component,
        read_api(repo, '/git/ref/heads/main'),
        read_api(repo, '/git/commits/' + plan['target_main_sha']),
        read_api(repo, '/git/commits/' + plan['tested_feature_sha']),
        read_api(repo, '/actions/runs/' + str(plan['tested_ci_run'])),
        read_api(repo, '/actions/runs/' + str(plan['tested_ci_run']) + '/jobs?per_page=100')['jobs'])
    args.output.write_text(json.dumps(report, sort_keys=True) + '\n')
    args.output.chmod(0o600)
    if args.component == 'frontend' and not args.cancel_main_duplicate:
        verify_terminal_frontend_duplicate(plan, report)
        args.output.write_text(json.dumps(report, sort_keys=True) + '\n')
    if args.cancel_main_duplicate:
        try:
            cancel_exact_frontend_duplicate(plan, report, persist=lambda value: args.output.write_text(json.dumps(value, sort_keys=True) + '\n'))
        except Exception:
            report['passed'] = False
            raise
        finally:
            args.output.write_text(json.dumps(report, sort_keys=True) + '\n')
    args.output.chmod(0o600)
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf8') as target:
        target.write('target_main_sha=' + plan['target_main_sha'] + '\n')
        target.write('expected_tree=' + plan['expected_tree'] + '\n')
    print('Exact Main/tree and all required tested feature jobs verified; no deployment started.')


if __name__ == '__main__':
    main()
