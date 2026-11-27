#!/usr/bin/env python3
"""Verify all published task representations against the release fingerprints."""
import collections
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'assets/data'


def read(path):
    return json.loads(path.read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


catalog = read(DATA / 'tasks/index.json')
release = read(DATA / 'task-release.json')
assert catalog == read(DATA / 'source/tasks.json')
assert len(catalog) == release['task_count'] == 120
assert len({row['task_id'] for row in catalog}) == 120
fingerprints = {row['website_task_id']: row for row in release['tasks']}
criteria_count = input_count = 0
for row in catalog:
    ident = row['task_id']
    bundle_path = DATA / f'tasks/{ident}.json'
    bundle = read(bundle_path)
    fp = fingerprints[ident]
    assert not re.search('[\u3400-\u9fff]', bundle_path.read_text()), ident
    assert row == bundle['record'], ident
    paths = {key: DATA / 'source' / value for key, value in row['paths'].items()}
    assert paths['instructions'].read_bytes() == bundle['instructions'].encode(), ident
    for key in ['rubric', 'task_card', 'input_manifest']:
        assert read(paths[key]) == bundle[key], (ident, key)
    for key, fp_key in [('instructions', 'instruction_sha256'), ('rubric', 'rubric_sha256'),
                        ('input_sources', 'input_sources_sha256'), ('input_manifest', 'input_manifest_sha256')]:
        assert sha(paths[key]) == fp[fp_key], (ident, key)
    rubric, card, inputs = (bundle[k] for k in ['rubric', 'task_card', 'input_manifest'])
    assert rubric['task_sha256'] == fp['instruction_sha256']
    assert card['commission'] == bundle['instructions']
    assert card['deliverables'] == row['deliverables']
    assert card['assessed_artifacts'] == rubric['artifacts']
    assert card['excluded_artifacts'] == rubric.get('excluded_artifacts', [])
    deliverables = [d['path'] for d in row['deliverables']]
    assert deliverables == fp['deliverables']
    assert all(path in bundle['instructions'] for path in deliverables), ident
    assert set(rubric['artifacts']) <= set(deliverables)
    assert set(d['path'] for d in rubric.get('excluded_artifacts', [])) <= set(deliverables)
    summary = row['rubric_summary']
    assert summary['items'] == fp['criteria'] == len(rubric['criteria'])
    assert summary['polarities'] == dict(collections.Counter(c['polarity'] for c in rubric['criteria']))
    assert row['input_summary']['files'] == fp['inputs'] == len(inputs)
    assert len(inputs) == len({entry['path'] for entry in inputs})
    assert row['input_summary']['bytes'] == sum(entry['size_bytes'] for entry in inputs)
    criteria_count += len(rubric['criteria'])
    input_count += len(inputs)
assert criteria_count == release['criteria_count'] == 1749
assert not (DATA / 'translations.json').exists()
assert not list((DATA / 'translations').glob('*.json'))
for script in (ROOT / 'assets/scripts').rglob('*.js'):
    assert 'translations.json' not in script.read_text()
allowed = {'TASK.md', 'rubric.json', 'task-card.json', 'input-manifest.json', 'input-sources.csv'}
for path in (DATA / 'source/tasks').rglob('*'):
    if path.is_file():
        assert path.name in allowed, f'Unexpected task payload: {path}'
print(json.dumps({'tasks': len(catalog), 'criteria': criteria_count, 'input_records': input_count,
                  'all_representations_match': True, 'chinese_task_bundles': 0,
                  'translation_dictionaries': 0, 'input_payloads': 0}, indent=2))
