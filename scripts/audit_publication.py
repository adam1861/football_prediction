"""Read-only, redacted pattern scan of worktree and reachable Git blobs.

Not an exhaustive secret detector. Reports paths/object IDs, never matched values.
"""
import json
from pathlib import Path
import re
import subprocess


def git(*args):
    return subprocess.check_output(['git', *args])


PATTERNS = {
    'private_key': rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
    'github_token': rb'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',
    'aws_access_key': rb'(?:AKIA|ASIA)[A-Z0-9]{16}',
    'google_api_key': rb'AIza[A-Za-z0-9_-]{30,}',
    'stripe_secret': rb'sk_(?:live|test)_[A-Za-z0-9]{16,}',
    'credential_url': rb'https?://[^\s/:]+:[^\s/@]+@',
    'assigned_secret': rb'''(?i)(?:api[_-]?key|access[_-]?token|password|client[_-]?secret)\s*[=:]\s*["'][A-Za-z0-9_./+=-]{16,}["']''',
}
findings = []
assets = set()
count = 0
for line in git('rev-list', '--objects', '--all').decode().splitlines():
    oid, _, name = line.partition(' ')
    if not name or git('cat-file', '-t', oid).strip() != b'blob':
        continue
    count += 1
    content = git('cat-file', 'blob', oid)
    for rule, pattern in PATTERNS.items():
        if re.search(pattern, content):
            findings.append(dict(scope='history', object=oid, path=name, rule=rule))
    if name.startswith('public/'):
        assets.add(name)
paths = set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').decode().split('\0'))
worktree_count = 0
for name in sorted(paths):
    path = Path(name)
    if not path.is_file():
        continue
    worktree_count += 1
    for rule, pattern in PATTERNS.items():
        if re.search(pattern, path.read_bytes()):
            findings.append(dict(scope='worktree', path=name, rule=rule))
identities = set(git('log', '--all', '--format=%ae%n%ce').decode().splitlines())
print(json.dumps(dict(reachable_commits=int(git('rev-list', '--all', '--count')),
                      scanned_history_blobs=count, scanned_worktree_files=worktree_count,
                      credential_pattern_findings=findings,
                      historical_public_assets_without_recorded_rights=sorted(assets),
                      git_author_committer_email_count=len(identities),
                      scope='All reachable refs and tracked/nonignored worktree files; heuristic patterns only. Raw ignored data and dependencies excluded.'), indent=2))
raise SystemExit(bool(findings))
