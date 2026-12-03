import hashlib
import json
import os
import re
import sys

PINS = {
    'K5-01': (282028, 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855'),
    'K5-02': (366035, '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6'),
    'K5-03': (196844, '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e'),
    'K6-01': (277931, '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b'),
    'K6-02': (5801920, 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2'),
}
ARCHIVE_TIME = re.compile(r'^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\.(\d{1,6})Z$')
SQL_TIME = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def truncation_holds(archive, sql):
    match = ARCHIVE_TIME.fullmatch(archive or '')
    if not match or not SQL_TIME.fullmatch(sql or ''):
        return False
    return f'{match.group(1)}Z' == sql


def files_in(directory):
    found = []
    for name in os.listdir(directory):
        path = os.path.join(directory, name)
        if os.path.islink(path):
            continue
        if os.path.isdir(path):
            found.extend(files_in(path))
        elif os.path.isfile(path):
            found.append(path)
    return found


def bodies_for(candidate):
    bodies = {}
    synthetic = os.environ.get('OFFICIAL_TRUTH_BINDING_SYNTHETIC') == 'disposable'
    if synthetic:
        for evidence_id, hex_text in (candidate.get('bodiesHex') or {}).items():
            bodies[evidence_id] = bytes.fromhex(hex_text)
        for evidence_id, pattern in (candidate.get('bodyPattern') or {}).items():
            bodies[evidence_id] = bytes([pattern['octet']]) * pattern['length']
        return bodies
    by_pin = {}
    for path in files_in(os.environ['OFFICIAL_TRUTH_K4_K6_ARCHIVE']):
        data = open(path, 'rb').read()
        by_pin[f'{len(data)}:{sha256(data)}'] = data
    for evidence_id, (size, digest) in PINS.items():
        data = by_pin.get(f'{size}:{digest}')
        if data is not None:
            bodies[evidence_id] = data
    return bodies


def main():
    archive = os.environ.get('OFFICIAL_TRUTH_K4_K6_ARCHIVE')
    candidate_path = os.environ.get('OFFICIAL_TRUTH_BINDING_CANDIDATE')
    synthetic = os.environ.get('OFFICIAL_TRUTH_BINDING_SYNTHETIC') == 'disposable'
    if not candidate_path or (not archive and not synthetic):
        print('NOT_RUN binding_candidate_not_mounted')
        return 0
    candidate = json.loads(open(candidate_path, 'rb').read().decode('utf-8'))
    package = candidate.get('candidate') or {}
    bodies = bodies_for(candidate)
    originals = []
    total = 0
    for original in package.get('originals') or []:
        data = bodies.get(original.get('evidenceId'))
        digest = sha256(data) if data is not None else None
        pin = PINS.get(original.get('evidenceId'))
        originals.append({
            'evidenceId': original.get('evidenceId'),
            'bytes': len(data) if data is not None else None,
            'sha256': digest,
            'pinMatch': bool(pin and data is not None and len(data) == pin[0] and digest == pin[1]),
            'truncationMatch': truncation_holds(original.get('archiveRetrievedAt'), original.get('sqlRetrievedAt')),
        })
        total += len(data) if data is not None else 0
    parts = []
    for part in package.get('parts') or []:
        data = bodies.get(part.get('evidenceId'))
        slice_ = data[part['startOffset']:part['endOffset']] if data is not None and part.get('endOffset', 0) <= len(data) else None
        digest = sha256(slice_) if slice_ is not None else None
        parts.append({
            'partId': part.get('partId'),
            'startOffset': part.get('startOffset'),
            'endOffset': part.get('endOffset'),
            'bytes': len(slice_) if slice_ is not None else None,
            'sha256': digest,
            'digestMatch': digest == part.get('sha256') and slice_ is not None and len(slice_) == part.get('bytes'),
        })
    json.dump({
        'originals': originals,
        'parts': parts,
        'assignmentCount': len(package.get('assignments') or []),
        'ruleCount': len(package.get('rules') or []),
        'partCount': len(package.get('parts') or []),
        'originalBytesSum': total,
        'crlfConverted': False,
    }, sys.stdout, sort_keys=False)
    return 0


if __name__ == '__main__':
    sys.exit(main())
