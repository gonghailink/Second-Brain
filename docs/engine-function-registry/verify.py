import json,pathlib
b=pathlib.Path(__file__).parent
d=json.loads((b/'registry.json').read_text())
assert d['counts']=={'total':20,'A_bus':17,'B_isolated_execution':3,'basic':8,'advanced':2,'team_only':9,'platform_off':1},d['counts']
assert len({e['id'] for e in d['engines']})==20
assert all(e['name_zh'] and e['function_zh'] and e['route'].startswith('/engines/') and '__' in e['mcp_tool'] for e in d['engines'])
md=(b/'README.md').read_text()
assert all(e['id'] in md and e['name_zh'] in md for e in d['engines'])
print('PASS 20 engines registry')
