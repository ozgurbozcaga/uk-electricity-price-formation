"""Inline the processed data and model into the dashboard template -> docs/index.html. Run from repo root."""
t=open('model/template.html').read()
t=t.replace("const D=/*DATA*/null;","const D="+open('data/processed/hourly_2026-12-01_07.json').read()+";").replace("/*MODEL*/",open('model/model.js').read())
open('docs/index.html','w').write(t)
print('wrote docs/index.html')
