#!/usr/bin/env python3
"""Synthetic local tests; never access live request state or external services."""
import sys
sys.dont_write_bytecode = True
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / 'plugins/dot-toolkit/skills/dot-work-priority/scripts/coordinator.py'
SCOPE = {'sources': ['source-demo'], 'routes': ['direct', 'scheduled']}
EVENT = {'event_id': 'event-demo', 'source_id': 'source-demo', 'message_id': '1790000000.123456', 'thread_id': None, 'route': 'direct'}


class CoordinatorTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='work-priority-test-')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.state = self.root / 'private-state'

    def run_command(self, command, payload=None, expected=0, extra=(), guard=None, script=SCRIPT, state=None):
        argv = [sys.executable, '-B', str(script), '--state-dir', str(state or self.state), command]
        if payload is not None:
            argv += ['--json', json.dumps(payload)]
        if command not in {'status', 'list', 'init'}:
            if guard is None:
                current = self.run_command('status')
                guard = (current['store_id'] or 'missing', current['revision'] or 0)
            argv += ['--expect-store', guard[0], '--expect-revision', str(guard[1])]
        result = subprocess.run(argv + list(extra), text=True, capture_output=True, timeout=30)
        self.assertEqual(result.returncode, expected, result.stderr)
        return json.loads(result.stdout) if result.stdout else result.stderr

    def init(self):
        return self.run_command('init', SCOPE, extra=('--confirm-new-store',))

    def ready(self, primary='waiting'):
        self.init()
        self.run_command('confirm-history', {'evidence_ref': 'checked-demo'})
        return self.run_command('set-primary', {'run_id': 'run-demo', 'state': primary})

    def enqueue(self, event=EVENT):
        return self.run_command('enqueue', event)

    def transition(self, state, worker='worker-demo', expected=0, **kw):
        return self.run_command('transition', dict(event_id=EVENT['event_id'], worker_run_id=worker, state=state, **kw), expected=expected)

    def test_missing_state_is_not_empty_and_read_does_not_initialize(self):
        for command in ('status', 'list'):
            result = self.run_command(command)
            self.assertEqual(result['record_status'], 'unconfirmed')
            self.assertIsNone(result['items'])
            self.assertEqual(result['claim_block'], 'state_missing')
        self.assertFalse(self.state.exists())
        self.run_command('enqueue', EVENT, expected=2)
        self.assertFalse(self.state.exists())

    def test_init_is_explicit_and_not_history_confirmation(self):
        self.run_command('init', SCOPE, expected=2)
        self.assertFalse(self.state.exists())
        self.run_command('init', {'routes': []}, expected=2, extra=('--confirm-new-store',))
        self.assertFalse(self.state.exists())
        result = self.init()
        self.assertEqual(result['claim_block'], 'history_unconfirmed')
        self.assertFalse(result['history']['confirmed'])
        before = (self.state / 'ledger.json').read_bytes()
        self.run_command('init', SCOPE, expected=2, extra=('--confirm-new-store',))
        self.assertEqual(before, (self.state / 'ledger.json').read_bytes())

    def test_new_event_does_not_erase_missing_history(self):
        self.init()
        self.enqueue()
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'completed'})
        self.transition('in_progress', expected=2)
        self.assertEqual(self.run_command('list')['claim_block'], 'history_unconfirmed')
        self.run_command('confirm-history', {'evidence_ref': 'checked-demo'})
        self.transition('in_progress')

    def test_unconfirmed_history_also_blocks_primary_start(self):
        self.init()
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'running'}, expected=2)
        self.assertIsNone(self.run_command('status')['primary'])
        self.run_command('confirm-history', {'evidence_ref': 'checked-demo'})
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'running'})

    def test_pending_cancellation_does_not_start_work(self):
        self.ready(primary='running')
        self.enqueue()
        result = self.transition('cancelled')
        self.assertEqual(result['items'][0]['state'], 'cancelled')
        self.assertEqual(result['primary']['state'], 'running')
        self.transition('in_progress', expected=2)

    def test_unknown_primary_and_running_block_claim(self):
        self.init()
        self.run_command('confirm-history', {'evidence_ref': 'checked-demo'})
        self.enqueue()
        self.transition('in_progress', expected=2)
        for state in ('unknown', 'running'):
            self.run_command('set-primary', {'run_id': 'run-demo', 'state': state})
            self.transition('in_progress', expected=2)

    def test_terminal_and_waiting_primary_allow_claim(self):
        self.ready()
        self.enqueue()
        for state in ('waiting', 'completed', 'failed', 'stopped'):
            self.run_command('set-primary', {'run_id': 'run-demo', 'state': state})
            self.transition('in_progress')
            self.transition('pending')

    def test_primary_cannot_start_over_active_or_uncertain_queue(self):
        self.ready()
        self.enqueue()
        self.transition('in_progress')
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'running'}, expected=2)
        self.transition('unknown')
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'running'}, expected=2)
        self.transition('in_progress')
        self.transition('approval_wait')
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'running'})
        self.transition('in_progress', expected=2)

    def test_run_replacement_preserves_waiting_and_unknown_owner(self):
        self.ready()
        for state in ('running', 'waiting', 'unknown'):
            self.run_command('set-primary', {'run_id': 'run-demo', 'state': state})
            self.run_command('set-primary', {'run_id': 'other-run', 'state': 'running'}, expected=2)
        self.run_command('set-primary', {'run_id': 'other-run', 'state': 'waiting'}, extra=('--replace-run', 'wrong-run'), expected=2)
        self.run_command('set-primary', {'run_id': 'other-run', 'state': 'waiting'}, extra=('--replace-run', 'run-demo'))

    def test_stale_revision_and_wrong_store_preserve_data(self):
        value = self.ready()
        guard = (value['store_id'], value['revision'])
        self.enqueue()
        before = (self.state / 'ledger.json').read_bytes()
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'completed'}, guard=guard, expected=2)
        self.run_command('set-primary', {'run_id': 'run-demo', 'state': 'completed'}, guard=('wrong-store', guard[1] + 1), expected=2)
        self.assertEqual(before, (self.state / 'ledger.json').read_bytes())

    def test_duplicate_enqueue_preserves_claim_and_ack(self):
        self.ready()
        self.enqueue()
        self.run_command('record-ack', {'event_id': EVENT['event_id'], 'ack_id': 'ack-demo'})
        first = self.transition('in_progress')
        again = self.enqueue()
        self.assertEqual(again['revision'], first['revision'])
        self.assertEqual(again['item']['state'], 'in_progress')
        self.assertEqual(again['item']['ack_id'], 'ack-demo')
        self.run_command('enqueue', dict(EVENT, route='scheduled'), expected=2)
        self.run_command('enqueue', dict(EVENT, event_id='other-event'), expected=2)

    def test_ack_before_claim_and_exact_ids(self):
        self.init()
        self.enqueue()
        result = self.run_command('record-ack', {'event_id': EVENT['event_id'], 'ack_id': '1790000001.000001'})
        item = result['items'][0]
        self.assertIsNone(item['thread_id'])
        self.assertEqual(item['message_id'], '1790000000.123456')
        self.assertEqual(item['state'], 'pending')
        self.assertIsNone(item['worker_run_id'])
        self.run_command('record-ack', {'event_id': EVENT['event_id'], 'ack_id': 'other-ack'}, expected=2)

    def test_delivery_needs_result_and_is_terminal(self):
        self.ready()
        self.enqueue()
        self.transition('in_progress')
        self.transition('delivered', expected=2)
        result = self.transition('delivered', result_id='result-demo')
        self.assertEqual(result['items'][0]['result_id'], 'result-demo')
        self.transition('delivered')
        self.transition('delivered', result_id='other-result', expected=2)
        self.transition('pending', expected=2)

    def test_owner_release_and_cancel(self):
        self.ready()
        self.enqueue()
        self.transition('in_progress')
        for state in ('approval_wait', 'unknown', 'failed'):
            self.transition(state)
            self.transition('pending', worker='other-worker', expected=2)
            if state != 'failed':
                self.transition('in_progress')
        self.transition('pending')
        self.transition('in_progress', worker='other-worker')
        self.transition('cancelled', worker='other-worker')
        self.transition('pending', worker='other-worker', expected=2)

    def test_parallel_claim_has_one_winner(self):
        self.ready()
        current = self.enqueue()
        def claim(index):
            payload = {'event_id': EVENT['event_id'], 'worker_run_id': 'worker-' + str(index), 'state': 'in_progress'}
            argv = [sys.executable, '-B', str(SCRIPT), '--state-dir', str(self.state), 'transition', '--expect-store', current['store_id'], '--expect-revision', str(current['revision']), '--json', json.dumps(payload)]
            return subprocess.run(argv, capture_output=True, timeout=30).returncode
        with ThreadPoolExecutor(max_workers=10) as pool:
            codes = list(pool.map(claim, range(10)))
        self.assertEqual(codes.count(0), 1)
        self.assertEqual(codes.count(2), 9)

    def test_primary_start_and_claim_compete_atomically(self):
        self.ready()
        current = self.enqueue()
        common = ['--expect-store', current['store_id'], '--expect-revision', str(current['revision'])]
        base = [sys.executable, '-B', str(SCRIPT), '--state-dir', str(self.state)]
        requests = [
            ('set-primary', {'run_id': 'run-demo', 'state': 'running'}),
            ('transition', {'event_id': EVENT['event_id'], 'worker_run_id': 'worker-demo', 'state': 'in_progress'}),
        ]
        def act(request):
            command, payload = request
            return subprocess.run(base + [command] + common + ['--json', json.dumps(payload)], capture_output=True, timeout=30).returncode
        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(pool.map(act, requests))
        self.assertEqual(sorted(codes), [0, 2])
        result = self.run_command('list')
        self.assertIn((result['primary']['state'], result['items'][0]['state']), {('running', 'pending'), ('waiting', 'in_progress')})

    def test_argument_errors_do_not_echo_supplied_values(self):
        for args in (['--unknown', 'do-not-echo'], ['status', 'do-not-echo'], ['enqueue', '--expect-store', 'demo', '--expect-revision', 'do-not-echo', '--json', '{}']):
            result = subprocess.run([sys.executable, '-B', str(SCRIPT), '--state-dir', str(self.state)] + args, text=True, capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertNotIn('do-not-echo', result.stdout + result.stderr)
            self.assertNotIn(str(self.state), result.stdout + result.stderr)

    def test_scope_and_payload_validation(self):
        self.ready()
        for change in ({'source_id': 'other-source'}, {'route': 'other-route'}, {'body': 'do-not-store'}, {'message_id': 1790000000.123456}, {'message_id': 'https://example.invalid'}, {'thread_id': []}, {'event_id': '../path'}, {'event_id': 'line\nbreak'}):
            self.run_command('enqueue', dict(EVENT, **change), expected=2)
        for payload in ({'run_id': 'run-demo', 'state': []}, {'run_id': 'run-demo'}, {'run_id': 'run-demo', 'state': 'running', 'body': 'do-not-store'}):
            self.run_command('set-primary', payload, expected=2)
        self.assertEqual(self.run_command('list')['items'], [])

    def test_corrupt_state_and_unknown_schema_not_overwritten(self):
        self.ready()
        file = self.state / 'ledger.json'
        valid = file.read_text()
        for text in ('not-json', '{"schema_version":1,"schema_version":2}', valid.replace('"schema_version": 1', '"schema_version": 2')):
            file.write_text(text)
            self.run_command('list', expected=2)
            self.run_command('init', SCOPE, expected=2, extra=('--confirm-new-store',))
            self.assertEqual(file.read_text(), text)

    def test_deleted_ledger_is_unknown_and_no_implicit_write(self):
        self.ready()
        (self.state / 'ledger.json').unlink()
        self.assertIsNone(self.run_command('list')['items'])
        self.run_command('enqueue', EVENT, expected=2)
        self.assertFalse((self.state / 'ledger.json').exists())

    def test_permissions_and_no_bytecode(self):
        self.ready()
        self.assertEqual(self.state.stat().st_mode & 0o777, 0o700)
        for path in self.state.iterdir():
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
        self.assertFalse((SCRIPT.parent / '__pycache__').exists())

    def test_symlink_directory_and_ancestor_rejected(self):
        target = self.root / 'target'
        target.mkdir(mode=0o700)
        self.state.symlink_to(target)
        self.run_command('init', SCOPE, expected=2, extra=('--confirm-new-store',))
        self.run_command('status', state=self.state / 'nested', expected=2)
        self.assertEqual(list(target.iterdir()), [])

    def test_symlink_hardlink_and_fifo_files_rejected(self):
        self.ready()
        path = self.state / 'ledger.json'
        target = self.root / 'target'
        path.rename(target)
        path.symlink_to(target)
        self.run_command('status', expected=2)
        path.unlink()
        os.link(target, path)
        self.run_command('status', expected=2)
        path.unlink()
        os.mkfifo(path, 0o600)
        self.run_command('status', expected=2)

    def test_unsafe_lock_and_permissions_rejected(self):
        self.ready()
        lock = self.state / '.lock'
        target = self.root / 'target'
        target.write_text('untouched')
        lock.symlink_to(target)
        self.run_command('status', expected=2)
        self.assertEqual(target.read_text(), 'untouched')
        lock.unlink()
        (self.state / 'ledger.json').chmod(0o644)
        self.run_command('status', expected=2)
        self.state.chmod(0o755)
        self.run_command('status', expected=2)

    def test_unexpected_files_prevent_init(self):
        self.state.mkdir(mode=0o700)
        (self.state / 'old-state').write_text('preserve')
        self.run_command('init', SCOPE, expected=2, extra=('--confirm-new-store',))
        self.assertEqual((self.state / 'old-state').read_text(), 'preserve')
        self.assertEqual(os.listdir(self.state), ['old-state'])

    def test_inspection_and_failed_updates_leave_empty_directory_untouched(self):
        self.state.mkdir(mode=0o700)
        for command in ('status', 'list'):
            self.assertEqual(self.run_command(command)['claim_block'], 'state_missing')
        self.run_command('enqueue', EVENT, expected=2)
        self.run_command('init', SCOPE, expected=2)
        self.assertEqual(os.listdir(self.state), [])

    def test_legacy_lock_is_reused(self):
        import fcntl
        self.init()
        path = self.state / '.lock'
        path.touch(mode=0o600)
        lock_inode = path.stat().st_ino
        with path.open('rb') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with subprocess.Popen([sys.executable, '-B', str(SCRIPT), '--state-dir', str(self.state), 'list'],
                                  stdout=subprocess.PIPE, stderr=subprocess.PIPE) as reader:
                try:
                    with self.assertRaises(subprocess.TimeoutExpired):
                        reader.communicate(timeout=0.5)
                finally:
                    fcntl.flock(lock, fcntl.LOCK_UN)
                output, error = reader.communicate(timeout=10)
                self.assertEqual(reader.returncode, 0, error)
                self.assertEqual(json.loads(output)['items'], [])
        self.assertEqual(path.stat().st_ino, lock_inode)

    def test_source_package_state_is_rejected(self):
        copy = self.root / 'plugin'
        shutil.copytree(SCRIPT.parents[3], copy)
        script = copy / 'skills/dot-work-priority/scripts/coordinator.py'
        self.run_command('init', SCOPE, expected=2, extra=('--confirm-new-store',), script=script, state=copy / 'state')
        self.assertFalse((copy / 'state').exists())

    def test_relocated_readonly_package_works(self):
        copy = self.root / 'plugin'
        shutil.copytree(SCRIPT.parents[3], copy)
        for path in copy.rglob('*'):
            path.chmod(0o500 if path.is_dir() else 0o400)
        copy.chmod(0o500)
        script = copy / 'skills/dot-work-priority/scripts/coordinator.py'
        result = self.run_command('init', SCOPE, extra=('--confirm-new-store',), script=script)
        self.assertFalse(result['history']['confirmed'])
        self.assertFalse(list(copy.rglob('__pycache__')))
        # Restore directory permissions for tempfile cleanup on non-root runs.
        for path in copy.rglob('*'):
            if path.is_dir():
                path.chmod(0o700)
        copy.chmod(0o700)

    def test_duplicate_json_keys_and_stdin(self):
        argv = [sys.executable, '-B', str(SCRIPT), '--state-dir', str(self.state), 'init', '--confirm-new-store', '--json', '-']
        bad = subprocess.run(argv, input='{"sources":["a"],"sources":["b"],"routes":["direct"]}', text=True, capture_output=True)
        self.assertEqual(bad.returncode, 2)
        self.assertFalse(self.state.exists())
        good = subprocess.run(argv, input=json.dumps(SCOPE), text=True, capture_output=True)
        self.assertEqual(good.returncode, 0, good.stderr)

    def test_invalid_stored_timestamp_and_boolean_revision(self):
        self.ready()
        path = self.state / 'ledger.json'
        obj = json.loads(path.read_text())
        obj['primary']['observed_at'] = '2026-99-01T00:00:00.000000Z'
        path.write_text(json.dumps(obj))
        self.run_command('status', expected=2)
        obj['primary'] = None
        obj['revision'] = True
        path.write_text(json.dumps(obj))
        self.run_command('status', expected=2)


if __name__ == '__main__':
    unittest.main(verbosity=2)
