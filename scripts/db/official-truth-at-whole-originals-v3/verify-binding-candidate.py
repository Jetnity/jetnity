import hashlib
import json
import os
import re
import sys

PINS = {
    'K5-01': {
        'bytes': 282028,
        'sha256': 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855',
        'sourceUrl': 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799',
        'editorialEdition': '2026-11-28',
        'sqlRetrievedAt': '2026-11-28T22:51:46Z',
    },
    'K5-02': {
        'bytes': 366035,
        'sha256': '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6',
        'sourceUrl': 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200',
        'editorialEdition': '2026-01-13',
        'sqlRetrievedAt': '2026-11-28T22:51:47Z',
    },
    'K5-03': {
        'bytes': 196844,
        'sha256': '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e',
        'sourceUrl': 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407',
        'editorialEdition': '2026-01-15',
        'sqlRetrievedAt': '2026-11-28T22:51:47Z',
    },
    'K6-01': {
        'bytes': 277931,
        'sha256': '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b',
        'sourceUrl': 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001',
        'editorialEdition': '2025-04-02',
        'sqlRetrievedAt': '2026-11-28T22:51:48Z',
    },
    'K6-02': {
        'bytes': 5801920,
        'sha256': 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2',
        'sourceUrl': 'https://eur-lex.europa.eu/eli/reg/2016/399',
        'editorialEdition': '2025-10-12',
        'sqlRetrievedAt': '2026-11-28T22:51:50Z',
    },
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
    for evidence_id, pin in PINS.items():
        data = by_pin.get(f"{pin['bytes']}:{pin['sha256']}")
        if data is not None:
            bodies[evidence_id] = data
    return bodies


SYNTHETIC_CANDIDATE_SHA256 = '5b96806705564ea51c7275bf36f0dd000b8a67233a8634af6f0399f871db5b0a'
SYNTHETIC_WORK_PACKAGE_SHA256 = 'c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319'
WORK_CANDIDATE_PACKAGE_SHA256 = None


def compare_candidate_pin(candidate, expected):
    if not isinstance(expected, str) or len(expected) != 64:
        return 'candidate_identity_unbound'
    actual = hashlib.sha256(canonical_json(candidate).encode('utf-8')).hexdigest()
    return None if actual == expected else 'candidate_identity_mismatch'
PACKAGE_KEYS = ['approvalPin', 'assignments', 'contractVersion', 'decisionRef', 'inventory', 'originals', 'packageKind', 'parts', 'proofMode', 'reviewStatus', 'rules']
ORIGINAL_KEYS = ['archiveRetrievedAt', 'bytes', 'editorialEdition', 'evidenceId', 'legalState', 'sha256', 'sourceUrl', 'sqlRetrievedAt']
PART_KEYS = ['bytes', 'endOffset', 'evidenceId', 'paragraph', 'partId', 'point', 'sectionId', 'sha256', 'startOffset']
RULE_KEYS = ['completeness', 'conditions', 'deadlines', 'decisionRef', 'evidenceId', 'exceptions', 'modality', 'requiredContexts', 'requiredParts', 'reviewStatus', 'ruleId', 'scope', 'sectionId']
ASSIGNMENT_KEYS = ['contextId', 'partId', 'ruleId']
CANONICAL_PARTIAL = {
    'k5_03_ortstaxe_sentence': ('wien-local', 'duty', 'HOLD', 'PARTIAL_HOLD'),
    'k6_01_minor_consent_passage': ('header-einreise-sktv4d', 'recommendation', 'HOLD', 'PARTIAL_HOLD'),
}
CANONICAL_RULES = {
    'k5_01_s2_three_day_exception': ('§ 2', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s3_registration_deadline': ('§ 3', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s4_deregistration_deadline': ('§ 4', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s5_lodging_24_hours': ('§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s5_over_two_months': ('§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s5_family': ('§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s5_group': ('§ 5', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_01_s10_operator_register': ('§ 10', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_02_fee_free_registration_sentence': ('Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_03_guest_register_duty': ('div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_03_registration_24_hours': ('div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_03_departure': ('div#content', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k5_03_ortstaxe_sentence': ('wien-local', 'duty', 'HOLD', 'PARTIAL_HOLD'),
    'k6_01_minor_consent_passage': ('header-einreise-sktv4d', 'recommendation', 'HOLD', 'PARTIAL_HOLD'),
    'k6_02_annex_vii_points_6_1_to_6_3': ('Annex VII', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
    'k6_02_article_32_internal_borders': ('Article 32', 'duty', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'),
}
CONTEXTS = {'scope', 'duty', 'recommendation', 'deadline', 'condition', 'exception'}


def partial_alias(rule_id):
    lowered = str(rule_id).lower()
    if lowered in CANONICAL_PARTIAL:
        return None
    if lowered in {'r13', 'r14'} or lowered.startswith(('r13-', 'r13_', 'r14-', 'r14_')) or 'ortstaxe' in lowered or 'minor_consent' in lowered or 'passherkunft' in lowered:
        return True
    return None


def canonical_json(value):
    if value is None:
        return 'null'
    if isinstance(value, bool):
        return 'true' if value else 'false'
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    if isinstance(value, int):
        return str(value)
    if isinstance(value, list):
        return '[' + ','.join(canonical_json(item) for item in value) + ']'
    keys = sorted(value)
    return '{' + ','.join(json.dumps(key, ensure_ascii=False) + ':' + canonical_json(value[key]) for key in keys) + '}'


def exact_keys(value, keys):
    return isinstance(value, dict) and set(value) == set(keys)


def is_sha256(value):
    return isinstance(value, str) and len(value) == 64 and all(char in '0123456789abcdef' for char in value)


def schema_gap(candidate):
    if not exact_keys(candidate, PACKAGE_KEYS):
        return 'contract_field_mismatch'
    if not isinstance(candidate.get('originals'), list) or not isinstance(candidate.get('parts'), list) or not isinstance(candidate.get('rules'), list) or not isinstance(candidate.get('assignments'), list):
        return 'contract_field_mismatch'
    for original in candidate['originals']:
        if not exact_keys(original, ORIGINAL_KEYS) or not all(isinstance(original.get(key), str) for key in ('archiveRetrievedAt', 'editorialEdition', 'evidenceId', 'legalState', 'sourceUrl', 'sqlRetrievedAt')) or type(original.get('bytes')) is not int or not is_sha256(original.get('sha256')):
            return 'contract_field_mismatch'
    for part in candidate['parts']:
        if not exact_keys(part, PART_KEYS) or type(part.get('startOffset')) is not int or type(part.get('endOffset')) is not int or type(part.get('bytes')) is not int or not is_sha256(part.get('sha256')):
            return 'contract_field_mismatch'
        if not all(isinstance(part.get(key), str) for key in ('partId', 'evidenceId', 'sectionId')):
            return 'contract_field_mismatch'
        if (part.get('paragraph') is not None and not isinstance(part.get('paragraph'), str)) or (part.get('point') is not None and not isinstance(part.get('point'), str)):
            return 'contract_field_mismatch'
    for rule in candidate['rules']:
        if not exact_keys(rule, RULE_KEYS):
            return 'contract_field_mismatch'
        if not all(isinstance(rule.get(key), str) for key in ('ruleId', 'evidenceId', 'sectionId', 'scope', 'modality', 'completeness', 'reviewStatus')):
            return 'contract_field_mismatch'
        if rule.get('decisionRef') is not None and not isinstance(rule.get('decisionRef'), str):
            return 'contract_field_mismatch'
        if not all(isinstance(rule.get(key), list) and all(isinstance(item, str) for item in rule[key]) for key in ('conditions', 'deadlines', 'exceptions', 'requiredContexts', 'requiredParts')):
            return 'contract_field_mismatch'
    for assignment in candidate['assignments']:
        if not exact_keys(assignment, ASSIGNMENT_KEYS) or not all(isinstance(assignment.get(key), str) for key in ASSIGNMENT_KEYS):
            return 'contract_field_mismatch'
    return None


def duplicate_json_keys(text):
    index = 0
    stack = []
    while index < len(text):
        while index < len(text) and text[index] in ' \n\r\t':
            index += 1
        if index >= len(text):
            break
        mark = text[index]
        if mark == '{':
            stack.append(set())
            index += 1
        elif mark == '[':
            stack.append(None)
            index += 1
        elif mark in '}]':
            if stack:
                stack.pop()
            index += 1
        elif mark == ',':
            index += 1
        elif mark == '"':
            start = index
            index += 1
            while index < len(text):
                if text[index] == '\\':
                    index += 2
                    continue
                if text[index] == '"':
                    index += 1
                    break
                index += 1
            while index < len(text) and text[index] in ' \n\r\t':
                index += 1
            parent = stack[-1] if stack else None
            if index < len(text) and text[index] == ':' and isinstance(parent, set):
                key = json.loads(text[start:index])
                if key in parent:
                    return True
                parent.add(key)
                index += 1
        else:
            index += 1
    return False


def candidate_gap(candidate, bodies):
    if not isinstance(candidate, dict) or 'contractVersion' not in candidate:
        return 'contract_not_authorized'
    if candidate.get('contractVersion') != 'passage-binding-v1':
        return 'contract_version_stale'
    if candidate.get('packageKind') != 'candidate':
        return 'contract_not_authorized'
    if candidate.get('decisionRef') is not None:
        return 'decision_ref_mismatch'
    if candidate.get('approvalPin') is not None:
        return 'partial_rule_upgrade_refused'
    if candidate.get('reviewStatus') in {'AUTHORIZED', 'PASS'}:
        return 'partial_rule_upgrade_refused'
    if candidate.get('reviewStatus') != 'CANDIDATE_NOT_AUTHORIZED':
        return 'contract_not_authorized'
    if candidate.get('proofMode') not in {'synthetic', 'work'}:
        return 'contract_not_authorized'
    if candidate.get('inventory') is not None:
        return 'contract_not_authorized'
    originals = candidate.get('originals')
    parts = candidate.get('parts')
    rules = candidate.get('rules')
    assignments = candidate.get('assignments')
    if not all(isinstance(value, list) for value in (originals, parts, rules, assignments)):
        return 'contract_not_authorized'
    if schema_gap(candidate):
        return 'contract_field_mismatch'
    if not originals or not parts or not rules or not assignments:
        return 'contract_not_authorized'
    original_ids = []
    for original in originals:
        evidence_id = original.get('evidenceId')
        if evidence_id in original_ids:
            return 'passage_binding_ambiguous'
        original_ids.append(evidence_id)
        if original.get('legalState') != 'NOT_RUN':
            return 'partial_rule_upgrade_refused'
        if not truncation_holds(original.get('archiveRetrievedAt'), original.get('sqlRetrievedAt')):
            return 'retrieved_at_truncation_mismatch'
        pin = PINS.get(evidence_id)
        if pin:
            if original.get('sourceUrl') != pin['sourceUrl']:
                return 'source_changed'
            if original.get('sqlRetrievedAt') != pin['sqlRetrievedAt']:
                return 'sql_retrieved_at_mismatch'
            if original.get('editorialEdition') != pin['editorialEdition'] or original.get('bytes') != pin['bytes'] or original.get('sha256') != pin['sha256']:
                return 'contract_field_mismatch'
    part_ids = []
    section_keys = []
    claimed = {item.get('evidenceId'): item for item in originals}
    for part in parts:
        if part.get('evidenceId') not in original_ids:
            return 'missing_part'
        if part.get('partId') in part_ids:
            return 'passage_binding_ambiguous'
        part_ids.append(part.get('partId'))
        start, end, size = part.get('startOffset'), part.get('endOffset'), part.get('bytes')
        original = claimed.get(part.get('evidenceId'))
        if start < 0 or end <= start or size != end - start or original is None or end > original.get('bytes', -1):
            return 'passage_range_mismatch'
        section_key = (part.get('evidenceId'), part.get('sectionId'), part.get('paragraph') or '', part.get('point') or '')
        if section_key in section_keys:
            return 'passage_binding_ambiguous'
        section_keys.append(section_key)
        data = bodies.get(part.get('evidenceId'))
        if data is None or end > len(data):
            return 'missing_part'
        if hashlib.sha256(data[start:end]).hexdigest() != part.get('sha256'):
            return 'passage_digest_mismatch'
    grouped = {evidence_id: [] for evidence_id in original_ids}
    for part in parts:
        grouped[part.get('evidenceId')].append(part)
    for group in grouped.values():
        for index in range(1, len(group)):
            if group[index].get('startOffset') < group[index - 1].get('startOffset') or group[index].get('startOffset') < group[index - 1].get('endOffset'):
                return 'passage_order_mismatch'
    rule_ids = []
    for rule in rules:
        if rule.get('ruleId') in rule_ids:
            return 'passage_binding_ambiguous'
        rule_ids.append(rule.get('ruleId'))
        if rule.get('decisionRef') is not None:
            return 'decision_ref_mismatch'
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
        if candidate.get('proofMode') == 'synthetic' and (rule.get('modality'), rule.get('completeness'), rule.get('reviewStatus')) != ('recommendation', 'COMPLETE', 'CANDIDATE_NOT_AUTHORIZED'):
            return 'partial_rule_upgrade_refused'
        if candidate.get('proofMode') == 'synthetic' and required != ['A', 'B']:
            return 'missing_part'
        if candidate.get('proofMode') == 'synthetic' and (rule.get('requiredContexts') or []) != ['scope']:
            return 'missing_assignment'
        expected = CANONICAL_RULES.get(rule.get('ruleId')) if candidate.get('proofMode') == 'work' else None
        if candidate.get('proofMode') == 'work' and expected is None:
            return 'contract_not_authorized'
        if expected and rule.get('scope') != expected[0]:
            return 'scope_mismatch'
        if expected and (rule.get('modality'), rule.get('completeness'), rule.get('reviewStatus')) != expected[1:]:
            return 'partial_rule_upgrade_refused'
        if any(part_id not in part_ids for part_id in required):
            return 'missing_part'
    seen = set()
    for assignment in assignments:
        if assignment.get('ruleId') not in rule_ids or assignment.get('partId') not in part_ids:
            return 'missing_assignment'
        if assignment.get('contextId') not in CONTEXTS:
            return 'contract_field_mismatch'
        key = (assignment.get('ruleId'), assignment.get('partId'), assignment.get('contextId'))
        if key in seen:
            return 'passage_binding_ambiguous'
        seen.add(key)
    for rule in rules:
        linked = [item for item in assignments if item.get('ruleId') == rule.get('ruleId')]
        linked_parts = [item.get('partId') for item in linked]
        if any(part_id not in linked_parts for part_id in (rule.get('requiredParts') or [])):
            return 'missing_assignment'
        contexts = {item.get('contextId') for item in linked}
        if any(context_id not in contexts for context_id in (rule.get('requiredContexts') or [])):
            return 'missing_assignment'
    for original in originals:
        data = bodies.get(original.get('evidenceId'))
        if data is None:
            return 'missing_part'
        if len(data) != original.get('bytes') or hashlib.sha256(data).hexdigest() != original.get('sha256'):
            return 'original_changed'
        pin = PINS.get(original.get('evidenceId'))
        if pin and (len(data) != pin['bytes'] or hashlib.sha256(data).hexdigest() != pin['sha256']):
            return 'original_changed'
    if candidate.get('proofMode') == 'synthetic':
        gap = compare_candidate_pin(candidate, SYNTHETIC_CANDIDATE_SHA256)
        return 'technical_candidate_not_authorized' if gap is None else gap
    if WORK_CANDIDATE_PACKAGE_SHA256 is not None:
        gap = compare_candidate_pin(candidate, WORK_CANDIDATE_PACKAGE_SHA256)
        return 'technical_candidate_not_authorized' if gap is None else gap
    gap = compare_candidate_pin(candidate, SYNTHETIC_WORK_PACKAGE_SHA256)
    if gap is not None:
        return 'candidate_identity_unbound'
    return 'technical_candidate_not_authorized'


def main():
    archive = os.environ.get('OFFICIAL_TRUTH_K4_K6_ARCHIVE')
    candidate_path = os.environ.get('OFFICIAL_TRUTH_BINDING_CANDIDATE')
    synthetic = os.environ.get('OFFICIAL_TRUTH_BINDING_SYNTHETIC') == 'disposable'
    if not candidate_path or (not archive and not synthetic):
        print('NOT_RUN binding_candidate_not_mounted')
        return 3
    raw_candidate = open(candidate_path, 'rb').read().decode('utf-8')
    duplicate_keys = duplicate_json_keys(raw_candidate)
    candidate = json.loads(raw_candidate)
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
            'pinMatch': bool(pin and data is not None and len(data) == pin['bytes'] and digest == pin['sha256']),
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
        'gap': 'contract_field_mismatch' if duplicate_keys else candidate_gap(package, bodies),
    }, sys.stdout, sort_keys=False)
    return 0


if __name__ == '__main__':
    sys.exit(main())
