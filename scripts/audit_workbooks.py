"""Offline, read-only workbook audit; never posts to the ledger. Requires openpyxl."""
import argparse, collections, datetime, json, pathlib, re, hashlib
import openpyxl
MONTHS = {'NOVEMBER':11,'NOWEMBER':11,'DECEMBER':12,'JANUARY':1,'FEBRUARY':2,'MARCH':3}
def present(r,i): return len(r)>i and r[i] is not None and str(r[i]).strip()!=''
def audit(folder):
    files=[]
    for p in sorted(pathlib.Path(folder).glob('*.xlsx')):
        w=openpyxl.load_workbook(p,read_only=True,data_only=True)
        formulas=openpyxl.load_workbook(p,read_only=True,data_only=False)
        sheets=[]
        for s in w:
            template=s.title=='Fuel Purchase Order'
            order=p.name.startswith('Approved')
            master=p.name.startswith('Master')
            month=MONTHS.get(s.title)
            rows=0; candidates=0; conflicts=0; text_dates=0; formula_count=0; mixed_qty=0; unresolved=0
            for idx,r in enumerate(s.iter_rows(values_only=True),1):
                if not any(x is not None and str(x).strip() for x in r): continue
                rows+=1
                if template: continue
                if order:
                    qcol=1 if 'Maintain' in p.name else 2
                    if idx>6 and present(r,0) and present(r,qcol):
                        candidates+=1
                        price_col=5 if 'Maintain' in p.name else 6
                        if not present(r,price_col): unresolved+=1
                        if isinstance(r[qcol],str):mixed_qty+=1
                elif idx>5:
                    for dc in (0,7 if master else 5):
                        if not present(r,dc):continue
                        v=r[dc]
                        if isinstance(v,(datetime.date,datetime.datetime)) and month and v.month!=month:conflicts+=1
                        elif isinstance(v,str): text_dates+=1
                    if master:
                        if (present(r,1) and present(r,3)) or (present(r,8) and present(r,9)): candidates+=1
                    elif present(r,6) and present(r,8):
                        candidates+=1
                        if present(r,7) and isinstance(r[7],str): mixed_qty+=1
            formula_count=sum(c.data_type=='f' for r in formulas[s.title].iter_rows() for c in r)
            sheets.append(dict(name=s.title,kind='legacy template' if template else 'purchase order' if order else 'master account' if master else 'department account',nonemptyRows=rows,candidateRows=candidates,dateMonthConflicts=conflicts,textDateCells=text_dates,mixedQuantityCells=mixed_qty,missingOrderTotals=unresolved,formulaCells=formula_count))
        files.append(dict(name=p.name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),sheets=sheets))
    return {'files':files,'summary':{'workbooks':len(files),'worksheets':sum(len(f['sheets']) for f in files),'legacyTemplates':sum(s['kind']=='legacy template' for f in files for s in f['sheets']),**{k:sum(s[k] for f in files for s in f['sheets']) for k in ('nonemptyRows','candidateRows','dateMonthConflicts','textDateCells','mixedQuantityCells','missingOrderTotals','formulaCells')}}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('folder');p.add_argument('--output',default='docs/workbook-audit.json');a=p.parse_args()
    out=audit(a.folder);pathlib.Path(a.output).write_text(json.dumps(out,indent=2));print(json.dumps(out['summary'],indent=2))
