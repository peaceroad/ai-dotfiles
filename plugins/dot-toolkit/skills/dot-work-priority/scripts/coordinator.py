#!/usr/bin/env python3
"""Local, identifier-only priority ledger. No network, dispatch, or sending."""
import sys
sys.dont_write_bytecode = True
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import re
import secrets
import stat

MAX_BYTES = 2 * 1024 * 1024
RUN_STATES = {'running', 'waiting', 'stopped', 'failed', 'completed', 'unknown'}
ITEM_STATES = {'pending', 'in_progress', 'approval_wait', 'unknown', 'delivered', 'failed', 'cancelled'}
IDENTITY = {'event_id', 'source_id', 'message_id', 'thread_id', 'route'}
ITEM_FIELDS = IDENTITY | {'state', 'worker_run_id', 'ack_id', 'result_id'}
EDGES = {
    'pending': {'in_progress', 'cancelled'},
    'in_progress': {'in_progress', 'approval_wait', 'unknown', 'delivered', 'failed', 'cancelled', 'pending'},
    'approval_wait': {'approval_wait', 'in_progress', 'unknown', 'failed', 'cancelled', 'pending'},
    'unknown': {'unknown', 'in_progress', 'failed', 'cancelled', 'delivered', 'pending'},
    'failed': {'failed', 'pending'},
    'delivered': {'delivered'},
    'cancelled': {'cancelled'},
}


class Invalid(Exception):
    pass


class SafeParser(argparse.ArgumentParser):
    def error(self, message):
        raise Invalid('Invalid command arguments; use --help')


def require(condition, message):
    if not condition:
        raise Invalid(message)


def schema(obj, allowed, required=None):
    require(type(obj) is dict, 'JSON object required')
    require(not (set(obj) - allowed), 'Unknown JSON key rejected')
    require((allowed if required is None else required) <= set(obj), 'Required JSON key missing')


def identifier(value, nullable=False):
    if nullable and value is None:
        return
    require(type(value) is str and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.:+-]{0,199}', value), 'Identifier must be an exact, nonempty ASCII string; URLs, paths and text are not accepted')


def member(value, choices, message):
    require(type(value) is str and value in choices, message)


def scope_validate(obj):
    schema(obj, {'sources', 'routes'})
    for values in obj.values():
        require(type(values) is list and 0 < len(values) <= 1000, 'Nonempty scope list required')
        for value in values:
            identifier(value)
        require(len(values) == len(set(values)), 'Duplicate scope entry')


def primary_validate(obj):
    if obj is None:
        return
    schema(obj, {'run_id', 'state', 'observed_at'})
    identifier(obj['run_id'])
    member(obj['state'], RUN_STATES, 'Invalid primary state')
    require(type(obj['observed_at']) is str, 'Invalid observation time')
    try:
        parsed = datetime.strptime(obj['observed_at'], '%Y-%m-%dT%H:%M:%S.%fZ')
        require(parsed.strftime('%Y-%m-%dT%H:%M:%S.%fZ') == obj['observed_at'], 'Invalid observation time')
    except ValueError:
        raise Invalid('Invalid observation time') from None


def item_validate(obj, scope):
    schema(obj, ITEM_FIELDS)
    for key in ITEM_FIELDS - {'state', 'thread_id', 'worker_run_id', 'ack_id', 'result_id'}:
        identifier(obj[key])
    for key in ('thread_id', 'worker_run_id', 'ack_id', 'result_id'):
        identifier(obj[key], nullable=True)
    require(obj['source_id'] in scope['sources'] and obj['route'] in scope['routes'], 'Request outside configured scope')
    member(obj['state'], ITEM_STATES, 'Invalid item state')
    require((obj['state'] == 'pending') == (obj['worker_run_id'] is None), 'Only pending items have no worker')
    require(obj['state'] != 'delivered' or obj['result_id'] is not None, 'Delivered requires a verified result identifier')


def validate(obj):
    schema(obj, {'schema_version', 'store_id', 'revision', 'scope', 'history', 'primary', 'items'})
    require(type(obj['schema_version']) is int and obj['schema_version'] == 1, 'Unsupported schema version')
    identifier(obj['store_id'])
    require(type(obj['revision']) is int and obj['revision'] >= 0, 'Invalid revision')
    scope_validate(obj['scope'])
    schema(obj['history'], {'confirmed', 'evidence_ref'})
    require(type(obj['history']['confirmed']) is bool, 'Invalid history status')
    identifier(obj['history']['evidence_ref'], nullable=True)
    require(obj['history']['confirmed'] == (obj['history']['evidence_ref'] is not None), 'History evidence mismatch')
    primary_validate(obj['primary'])
    require(type(obj['items']) is list, 'Invalid queue')
    events, messages = set(), set()
    for item in obj['items']:
        item_validate(item, obj['scope'])
        message = (item['source_id'], item['message_id'])
        require(item['event_id'] not in events and message not in messages, 'Duplicate stored request')
        events.add(item['event_id'])
        messages.add(message)


def reject_duplicates(pairs):
    obj = {}
    for key, value in pairs:
        require(key not in obj, 'Duplicate JSON key rejected')
        obj[key] = value
    return obj


def decode(text):
    require(len(text.encode('utf-8')) <= MAX_BYTES, 'JSON too large')
    try:
        return json.loads(text, object_pairs_hook=reject_duplicates, parse_constant=lambda _: (_ for _ in ()).throw(Invalid('Non-finite number rejected')))
    except (ValueError, UnicodeError):
        raise Invalid('Invalid JSON') from None


@contextmanager
def directory(path, create=False):
    """Resolve each directory with O_NOFOLLOW, including ancestors."""
    path = Path(os.path.abspath(path))
    package = Path(__file__).resolve().parents[3]
    require(path != package and package not in path.parents, 'State must be outside the plugin package')
    fd = os.open('/', os.O_RDONLY | os.O_DIRECTORY)
    try:
        parts = path.parts[1:]
        for index, component in enumerate(parts):
            try:
                nxt = os.open(component, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            except FileNotFoundError:
                if not create or index != len(parts) - 1:
                    yield None
                    return
                try:
                    os.mkdir(component, 0o700, dir_fd=fd)
                except FileExistsError:
                    pass
                nxt = os.open(component, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd)
            fd = nxt
        info = os.fstat(fd)
        require(info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == 0o700, 'State directory must be current-user owned and mode 0700')
        yield fd
    finally:
        os.close(fd)


def regular(fd):
    info = os.fstat(fd)
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid() and stat.S_IMODE(info.st_mode) == 0o600 and info.st_nlink == 1, 'State files must be owner-only, regular, single-link files')


@contextmanager
def lock(directory_fd, reading):
    # The directory inode is stable across atomic ledger replacements.
    mode = fcntl.LOCK_SH if reading else fcntl.LOCK_EX
    fcntl.flock(directory_fd, mode)
    try:
        fd = os.open('.lock', os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory_fd)
    except FileNotFoundError:
        yield
        return
    # Existing stores may also have callers using the previous file lock.
    try:
        regular(fd)
        fcntl.flock(fd, mode)
        yield
    finally:
        os.close(fd)


def read(fd):
    try:
        source = os.open('ledger.json', os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
    except FileNotFoundError:
        return None
    with os.fdopen(source, 'r', encoding='utf-8') as stream:
        regular(stream.fileno())
        obj = decode(stream.read(MAX_BYTES + 1))
    validate(obj)
    return obj


def write(fd, obj):
    validate(obj)
    encoded = json.dumps(obj, ensure_ascii=True, sort_keys=True) + '\n'
    require(len(encoded.encode('utf-8')) <= MAX_BYTES, 'Stored JSON would exceed size limit')
    try:
        target = os.stat('ledger.json', dir_fd=fd, follow_symlinks=False)
        require(stat.S_ISREG(target.st_mode) and target.st_nlink == 1 and target.st_uid == os.getuid() and stat.S_IMODE(target.st_mode) == 0o600, 'Unsafe existing state file')
    except FileNotFoundError:
        pass
    temp = '.tmp-' + secrets.token_hex(16)
    out = os.open(temp, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600, dir_fd=fd)
    try:
        with os.fdopen(out, 'w', encoding='utf-8') as stream:
            stream.write(encoded)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, 'ledger.json', src_dir_fd=fd, dst_dir_fd=fd)
        os.fsync(fd)
    finally:
        try:
            os.unlink(temp, dir_fd=fd)
        except FileNotFoundError:
            pass


def claim_block(obj):
    if not obj['history']['confirmed']:
        return 'history_unconfirmed'
    primary = obj['primary']
    if primary is None or primary['state'] == 'unknown':
        return 'primary_unconfirmed'
    if primary['state'] == 'running':
        return 'primary_running'
    return None


def summary(obj, include_items=False):
    if obj is None:
        return {'record_status': 'unconfirmed', 'store_id': None, 'revision': None, 'claim_block': 'state_missing', 'items': None}
    result = {key: obj[key] for key in ('store_id', 'revision', 'history', 'primary')}
    result['record_status'] = 'recorded'
    result['claim_block'] = claim_block(obj)
    if include_items:
        result['items'] = obj['items']
    return result


def operate(args, fd, payload):
    obj = read(fd)
    if args.command in {'status', 'list'}:
        return summary(obj, args.command == 'list')
    if args.command == 'init':
        require(obj is None, 'Store already exists; init never overwrites')
        require(set(os.listdir(fd)) <= {'.lock'}, 'Unexpected files require inspection before initializing')
        obj = {'schema_version': 1, 'store_id': secrets.token_hex(16), 'revision': 0, 'scope': payload,
               'history': {'confirmed': False, 'evidence_ref': None}, 'primary': None, 'items': []}
    else:
        require(obj is not None, 'State missing; no implicit initialization or replay')
        require(args.expect_store == obj['store_id'] and args.expect_revision == obj['revision'], 'State changed; reread and reconcile before retrying')
        if args.command == 'confirm-history':
            schema(payload, {'evidence_ref'})
            identifier(payload['evidence_ref'])
            obj['history'] = {'confirmed': True, 'evidence_ref': payload['evidence_ref']}
        elif args.command == 'set-primary':
            schema(payload, {'run_id', 'state'})
            identifier(payload['run_id'])
            member(payload['state'], RUN_STATES, 'Invalid primary state')
            old = obj['primary']
            if old and old['run_id'] != payload['run_id'] and old['state'] in {'running', 'waiting', 'unknown'}:
                require(args.replace_run == old['run_id'], 'Another primary run owns the slot; reconcile before explicit replacement')
            if args.replace_run is not None:
                require(old is not None and args.replace_run == old['run_id'], 'Replacement identifier mismatch')
            if payload['state'] == 'running':
                require(obj['history']['confirmed'], 'History unconfirmed; reconcile before primary starts')
                require(not any(i['state'] in {'in_progress', 'unknown'} for i in obj['items']), 'Queued work still active or uncertain; reconcile before primary starts')
            obj['primary'] = dict(payload, observed_at=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%fZ'))
        elif args.command == 'enqueue':
            schema(payload, IDENTITY)
            value = dict(payload, state='pending', worker_run_id=None, ack_id=None, result_id=None)
            item_validate(value, obj['scope'])
            for item in obj['items']:
                if item['event_id'] == value['event_id']:
                    require(all(item[key] == value[key] for key in IDENTITY), 'Event identifier collision')
                    return dict(summary(obj), item=item)
                require((item['source_id'], item['message_id']) != (value['source_id'], value['message_id']), 'Message registered under another event identifier')
            obj['items'].append(value)
        else:
            fields = {'event_id', 'ack_id'} if args.command == 'record-ack' else {'event_id', 'worker_run_id', 'state', 'result_id'}
            required = fields if args.command == 'record-ack' else fields - {'result_id'}
            schema(payload, fields, required)
            identifier(payload['event_id'])
            item = next((i for i in obj['items'] if i['event_id'] == payload['event_id']), None)
            require(item is not None, 'Unknown event; missing records are not restored')
            if args.command == 'record-ack':
                identifier(payload['ack_id'])
                require(item['ack_id'] in (None, payload['ack_id']), 'Existing acknowledgement cannot be replaced')
                item['ack_id'] = payload['ack_id']
            else:
                identifier(payload['worker_run_id'])
                member(payload['state'], ITEM_STATES, 'Invalid item state')
                require(item['worker_run_id'] in (None, payload['worker_run_id']), 'Another worker owns the claim; time does not release it')
                require(payload['state'] in EDGES[item['state']], 'Invalid transition')
                if payload['state'] == 'in_progress':
                    require(claim_block(obj) is None, 'Claim blocked: ' + str(claim_block(obj)))
                if 'result_id' in payload:
                    identifier(payload['result_id'])
                    require(item['result_id'] in (None, payload['result_id']), 'Existing result identifier cannot be replaced')
                    item['result_id'] = payload['result_id']
                item['state'] = payload['state']
                item['worker_run_id'] = None if payload['state'] == 'pending' else payload['worker_run_id']
                item_validate(item, obj['scope'])
        obj['revision'] += 1
    write(fd, obj)
    return summary(obj, True)


def main():
    os.umask(0o077)
    parser = SafeParser(description=__doc__)
    parser.add_argument('--state-dir', required=True, type=Path, help='Authorized private directory outside the plugin; parent must exist')
    subs = parser.add_subparsers(dest='command', required=True)
    for name in ('status', 'list', 'init', 'confirm-history', 'set-primary', 'enqueue', 'record-ack', 'transition'):
        sub = subs.add_parser(name)
        if name not in {'status', 'list'}:
            sub.add_argument('--json', required=True, help='JSON object, or - for standard input')
        if name not in {'status', 'list', 'init'}:
            sub.add_argument('--expect-store', required=True)
            sub.add_argument('--expect-revision', required=True, type=int)
        if name == 'init':
            sub.add_argument('--confirm-new-store', action='store_true')
        if name == 'set-primary':
            sub.add_argument('--replace-run', help='Exact previous run ID, only after reconciliation and required authorization')
    try:
        args = parser.parse_args()
        reading = args.command in {'status', 'list'}
        payload = None if reading else decode(sys.stdin.read(MAX_BYTES + 1) if args.json == '-' else args.json)
        if args.command == 'init':
            require(args.confirm_new_store, 'Explicit --confirm-new-store is required; missing state is not an empty queue')
            scope_validate(payload)
        with directory(args.state_dir, args.command == 'init') as fd:
            if fd is None:
                require(args.command in {'status', 'list'}, 'State directory missing; no implicit initialization')
                result = summary(None)
            else:
                with lock(fd, reading):
                    result = operate(args, fd, payload)
        print(json.dumps(result, ensure_ascii=False, sort_keys=True))
        return 0
    except (Invalid, OSError, UnicodeError, TypeError, RecursionError) as exc:
        # Never echo supplied data, paths, or OS error details.
        print('error: ' + (str(exc) if isinstance(exc, Invalid) else type(exc).__name__), file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
