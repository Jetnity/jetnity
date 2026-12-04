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


SYNTHETIC_CANDIDATE_SHA256 = '44e7d17ae95a3f4840912872a47828c9798610b617bcf07d15ee7380986df1db'
CANONICAL_PARTIAL = {
    'k5_03_ortstaxe_sentence': ('wien-local', 'duty', 'HOLD', 'PARTIAL_HOLD'),
    'k6_01_minor_consent_passage': ('header-einreise-sktv4d', 'recommendation', 'HOLD', 'PARTIAL_HOLD'),
}


def partial_alias(rule_id):
    lowered = str(rule_id).lower()
    if lowered in CANONICAL_PARTIAL:
        return None
    if lowered in {'r13', 'r14'} or lowered.startswith(('r13-', 'r13_', 'r14-', 'r14_')) or 'ortstaxe' in lowered or 'minor_consent' in lowered or 'passherkunft' in lowered:
        return True
    return None


def projection(candidate):
    lines = [str(candidate.get('proofMode')), str(candidate.get('packageKind')), str(candidate.get('reviewStatus'))]
    for item in candidate.get('originals') or []:
        lines.append(':'.join(str(item.get(key)) for key in ('evidenceId', 'bytes', 'sha256', 'sourceUrl', 'sqlRetrievedAt')))
    for item in candidate.get('parts') or []:
        point = item.get('point') or ''
        lines.append(':'.join([str(item.get('partId')), str(item.get('evidenceId')), str(item.get('startOffset')), str(item.get('endOffset')), str(item.get('bytes')), str(item.get('sha256')), str(item.get('sectionId')), str(point)]))
    for item in candidate.get('rules') or []:
        lines.append(':'.join([
            str(item.get('ruleId')), str(item.get('scope')), str(item.get('modality')), str(item.get('completeness')), str(item.get('reviewStatus')),
            ','.join(item.get('requiredParts') or []), ','.join(item.get('requiredContexts') or []),
        ]))
    for item in candidate.get('assignments') or []:
        lines.append(':'.join(str(item.get(key)) for key in ('ruleId', 'partId', 'contextId')))
    return '\n'.join(lines)


def candidate_gap(candidate, bodies):
    if not isinstance(candidate, dict) or candidate.get('proofMode') not in {'synthetic', 'work'} or candidate.get('inventory') is not None:
        return 'contract_not_authorized'
    originals = candidate.get('originals')
    parts = candidate.get('parts')
    rules = candidate.get('rules')
    assignments = candidate.get('assignments')
    if not all(isinstance(value, list) for value in (originals, parts, rules, assignments)) or not originals or not parts or not rules or not assignments:
        return 'contract_not_authorized'
    claimed = {item.get('evidenceId'): item for item in originals}
    for part in parts:
        start, end, size = part.get('startOffset'), part.get('endOffset'), part.get('bytes')
        original = claimed.get(part.get('evidenceId'))
        if type(start) is not int or type(end) is not int or type(size) is not int:
            return 'contract_field_mismatch'
        if start < 0 or end <= start or size != end - start or original is None or end > original.get('bytes', -1):
            return 'passage_range_mismatch'
        data = bodies.get(part.get('evidenceId'))
        if data is None or end > len(data):
            return 'missing_part'
        if hashlib.sha256(data[start:end]).hexdigest() != part.get('sha256'):
            return 'passage_digest_mismatch'
    for rule in rules:
        required = rule.get('requiredParts') or []
        if len(required) != len(set(required)):
            return 'passage_binding_ambiguous'
        if partial_alias(rule.get('ruleId')):
            return 'partial_rule_upgrade_refused'
        partial = CANONICAL_PARTIAL.get(rule.get('ruleId'))
        if partial:
            if rule.get('scope') != partial[0]:
                return 'scope_mismatch'
            if (rule.get('modality'), rule.get('completeness'), rule.get('reviewStatus')) != partial[1:]:
                return 'partial_rule_upgrade_refused'
        if candidate.get('proofMode') == 'synthetic' and rule.get('ruleId') != 'R1':
            return 'contract_not_authorized'
        if candidate.get('proofMode') == 'synthetic' and rule.get('scope') != 'synthetic-local':
            return 'scope_mismatch'
        if candidate.get('proofMode') == 'synthetic' and required != ['A', 'B']:
            return 'missing_part'
        if candidate.get('proofMode') == 'synthetic' and (rule.get('requiredContexts') or []) != ['scope']:
            return 'missing_assignment'
        linked = [item.get('partId') for item in assignments if item.get('ruleId') == rule.get('ruleId')]
        if any(part_id not in linked for part_id in required):
            return 'missing_assignment'
    if candidate.get('proofMode') == 'work':
        return 'candidate_identity_unbound'
    if hashlib.sha256(projection(candidate).encode('utf-8')).hexdigest() != SYNTHETIC_CANDIDATE_SHA256:
        return 'candidate_identity_mismatch'
    return 'technical_candidate_not_authorized'


def main():
    archive = os.environ.get('OFFICIAL_TRUTH_K4_K6_ARCHIVE')
    candidate_path = os.environ.get('OFFICIAL_TRUTH_BINDING_CANDIDATE')
    synthetic = os.environ.get('OFFICIAL_TRUTH_BINDING_SYNTHETIC') == 'disposable'
    if not candidate_path or (not archive and not synthetic):
        print('NOT_RUN binding_candidate_not_mounted')
        return 3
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
        start = part.get('startOffset')
        end = part.get('endOffset')
        slice_ = data[start:end] if data is not None and type(start) is int and type(end) is int and 0 <= start < end <= len(data) else None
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
        'gap': candidate_gap(package, bodies),
    }, sys.stdout, sort_keys=False)
    return 0


if __name__ == '__main__':
    sys.exit(main())
