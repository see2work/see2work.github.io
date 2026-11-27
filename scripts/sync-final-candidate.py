#!/usr/bin/env python3
"""Import release metadata only; never copy input payloads or reference images."""
import argparse
import collections
import csv
import hashlib
import json
import re
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
DATA = SITE / 'assets/data'
DOMAINS = dict(zip(
    ['媒体与传播', '医疗与照护', '软件与交互', '建筑与基础设施', '商业与运营',
     '法律与公共安全', '教育与教练', '科学、环境与地理', '产品与制造'],
    ['Media & communication', 'Healthcare & care', 'Software & interaction',
     'Architecture & infrastructure', 'Business & operations', 'Law & public safety',
     'Education & coaching', 'Science, environment & geography', 'Product & manufacturing']))
VIDEO = {'.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'}


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--candidate', required=True, type=Path)
    parser.add_argument('--id-map', required=True, type=Path)
    parser.add_argument('--retained-inventory', required=True, type=Path)
    parser.add_argument('--source-hashes', required=True, type=Path)
    args = parser.parse_args()
    mapping = dict(list(csv.reader(args.id_map.open()))[1:])
    retained, hashes = read(args.retained_inventory), read(args.source_hashes)
    catalog = read(DATA / 'tasks/index.json')
    assert len(catalog) == 120
    manifest = []
    for row in catalog:
        ident = row['task_id']  # Stable public URL; release IDs may differ.
        release_id = mapping.get(ident, ident)
        source = args.candidate / 'tasks' / release_id
        for name, expected in hashes[release_id].items():
            assert digest((source / name).read_bytes()) == expected, (release_id, name)
        instruction_bytes = (source / 'instruction.md').read_bytes()
        instruction = instruction_bytes.decode()
        rubric_bytes = (source / f'tests/data/tasks/{release_id}/rubric.json').read_bytes()
        rubric = json.loads(rubric_bytes)
        assert rubric['task_sha256'] == digest(instruction_bytes)
        assert not re.search('[\u3400-\u9fff]', json.dumps(rubric, ensure_ascii=False))
        handoff = re.findall(r'^Write the following deliverables under outputs/: (.+)$', instruction, re.M)
        assert len(handoff) == 1, release_id
        paths = re.findall(r'`([^`]+)`', handoff[0])
        assert paths and len(paths) == len(set(paths)), release_id
        excluded = {item['path']: item['reason'] for item in rubric.get('excluded_artifacts', [])}
        # Some files are specified in the body (e.g. course/teacher-guide.html).
        for path in [*rubric['artifacts'], *excluded]:
            if path not in paths:
                assert path in instruction, (release_id, path)
                paths.append(path)
        deliverables = []
        for path in paths:
            item = {'path': path, 'format': Path(path).suffix.lstrip('.'),
                    'assessment': 'Assessed' if path in rubric['artifacts'] else 'Required handoff'}
            if path in excluded:
                item.update(assessment='Required handoff; excluded from assessment', reason=excluded[path])
            deliverables.append(item)
        inputs = []
        for entry in csv.DictReader((source / 'input-sources.csv').open()):
            inputs.append({**entry, 'size_bytes': int(entry['size_bytes']),
                           'distribution': 'external_source_record'})
        inputs.extend(retained[release_id])
        assert len(inputs) == len({x['path'] for x in inputs}), release_id
        inputs.sort(key=lambda item: item['path'])
        for entry in inputs:
            entry['kind'] = 'video' if Path(entry['path']).suffix.lower() in VIDEO else 'nonvideo'
        objective = instruction.split('\n\n')[0]
        recipient = next((line.removeprefix('Your work is for ').removesuffix('.')
                          for line in instruction.splitlines() if line.startswith('Your work is for ')), '')
        # Only catalog labels survive; requirements come entirely from the release.
        record = {key: row[key] for key in ['task_id', 'scenario_id', 'scenario_en',
                                          'occupation', 'workflow', 'difficulty']}
        record.update(
            release_task_id=release_id, a800_task_slug=release_id,
            domain=DOMAINS.get(row['domain'], row['domain']),
            objective=objective, recipient=recipient, deliverables=deliverables,
            input_summary={'files': len(inputs), 'videos': sum(x['kind'] == 'video' for x in inputs),
                           'bytes': sum(x['size_bytes'] for x in inputs)},
            rubric_summary={'items': len(rubric['criteria']),
                            'polarities': dict(collections.Counter(x['polarity'] for x in rubric['criteria'])),
                            'protocol_version': rubric['protocol_version'],
                            'rubric_complete': rubric['rubric_complete']},
            versions={'release': 'see2work-links-hf-candidate', 'task_sha256': digest(instruction_bytes),
                      'rubric_sha256': digest(rubric_bytes)},
            paths={'task_card': f'tasks/{ident}/construction/task-card.json',
                   'instructions': f'tasks/{ident}/TASK.md', 'rubric': f'tasks/{ident}/rubric.json',
                   'input_manifest': f'tasks/{ident}/construction/input-manifest.json',
                   'input_sources': f'tasks/{ident}/input-sources.csv'})
        card = {'schema': 'see2work.final-candidate-display-card.v1',
                'task_id': release_id, 'website_task_id': ident,
                'display_metadata': {key: record[key] for key in ['workflow', 'occupation', 'domain',
                                                                 'scenario_en', 'difficulty']},
                'display_metadata_source': 'Existing website catalog labels',
                'commission': instruction, 'recipient': recipient, 'deliverables': deliverables,
                'assessed_artifacts': rubric['artifacts'],
                'excluded_artifacts': rubric.get('excluded_artifacts', []),
                'task_sha256': digest(instruction_bytes),
                'requirements_source': 'Final release candidate instruction.md and rubric.json'}
        dest = DATA / 'source/tasks' / ident
        dest.mkdir(parents=True, exist_ok=True)
        (dest / 'TASK.md').write_bytes(instruction_bytes)
        (dest / 'rubric.json').write_bytes(rubric_bytes)
        (dest / 'input-sources.csv').write_bytes((source / 'input-sources.csv').read_bytes())
        write(dest / 'construction/task-card.json', card)
        write(dest / 'construction/input-manifest.json', inputs)
        write(DATA / f'tasks/{ident}.json', {'schema': 'see2work.task-bundle.v1', 'record': record,
              'task_card': card, 'instructions': instruction, 'rubric': rubric, 'input_manifest': inputs})
        row.clear()
        row.update(record)
        manifest.append({'website_task_id': ident, 'release_task_id': release_id,
                         'instruction_sha256': digest(instruction_bytes),
                         'rubric_sha256': digest(rubric_bytes),
                         'input_sources_sha256': digest((source / 'input-sources.csv').read_bytes()),
                         'input_manifest_sha256': digest((dest / 'construction/input-manifest.json').read_bytes()),
                         'criteria': len(rubric['criteria']), 'inputs': len(inputs), 'deliverables': paths})
    write(DATA / 'tasks/index.json', catalog)
    write(DATA / 'source/tasks.json', catalog)
    write(DATA / 'task-release.json', {'release': 'see2work-links-hf-candidate',
          'task_count': len(catalog), 'criteria_count': sum(x['criteria'] for x in manifest),
          'input_payloads_hosted': False, 'reference_images_hosted': False, 'tasks': manifest})
    print(f'Synchronized {len(catalog)} tasks / {sum(x["criteria"] for x in manifest)} criteria.')


if __name__ == '__main__':
    main()
