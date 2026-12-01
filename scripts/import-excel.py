"""One-time developer import. Runtime remains plain JS with local static data."""
import argparse, calendar, collections, datetime as dt, hashlib, json, pathlib, re, sys

parser = argparse.ArgumentParser()
parser.add_argument('workbook', type=pathlib.Path)
parser.add_argument('--xlrd-path')
args = parser.parse_args()
if args.xlrd_path:
    sys.path.insert(0, args.xlrd_path)
import xlrd

book = xlrd.open_workbook(str(args.workbook), formatting_info=True)
MONTHS = {'ene':1,'feb':2,'mar':3,'abr':4,'may':5,'jun':6,'jul':7,'ago':8,'sep':9,'set':9,'oct':10,'nov':11,'dic':12}
def address(r,c): return xlrd.formula.colname(c)+str(r+1)
def style(cell):
    xf = book.xf_list[cell.xf_index]
    return xf.background.fill_pattern, xf.background.pattern_colour_index, book.font_list[xf.font_index].colour_index
def appearance(cell):
    pattern, fill, font = style(cell)
    rgb = book.colour_map.get(fill) if pattern else book.colour_map.get(font)
    rgb = rgb or (100,100,100)
    return {'color':'#'+''.join(f'{v:02x}' for v in rgb),'pattern':'diagonal' if pattern==18 else 'solid','fillPattern':pattern}
def category(label):
    label = label.lower()
    if 'feriado' in label: return 'feriado'
    if 'modificatoria' in label: return 'modificatoria'
    if 'pago' in label or 'vencimiento' in label: return 'pago'
    if 'bienvenida' in label: return 'bienvenida'
    if 'dictado' in label: return 'clases'
    if 'registro' in label: return 'registro'
    if 'consolidado' in label or 'entrega' in label: return 'cierre'
    if 'charla' in label: return 'informativa'
    if 'inicio' in label: return 'inicio'
    if 'admisión' in label: return 'admision'
    if 'examen' in label or 'exámenes' in label or 'evaluación' in label: return 'evaluacion'
    if 'matrícula' in label or 'matrículas' in label: return 'matricula'
    return 'sin_clasificar'

calendars, reports = [], []
for index, sheet in enumerate(s for s in book.sheets() if s.visibility == 0):
    notes, legends, legend_rows = [], {}, []
    section = ''
    for r in range(sheet.nrows):
        if sheet.cell_value(r,36) and not sheet.cell_value(r,37): section=str(sheet.cell_value(r,36))
        label = sheet.cell_value(r,37)
        if not label: continue
        st = style(sheet.cell(r,36))
        label = str(label)
        legend_rows.append({'id':address(r,36),'label':label,'category':category(label),'section':section,'appearance':appearance(sheet.cell(r,36))})
        if st[0] == 18 or ('Exámenes' == label and index in [1,2,3,4]):
            label += ' de recuperación'
        legends.setdefault(st[:2], []).append((label, category(label)))

    def legend_for(label, kind):
        if kind=='sin_clasificar': return None
        return next((item for item in legend_rows if item['label']==label),None) or next((item for item in legend_rows if item['category']==kind and ('recuperación' not in label or item['section'].lower().find('recuperaci')>=0)),None)

    # Payment schedules provide dates and concepts independent of calendar color.
    payments = collections.defaultdict(list)
    period = '2026'
    for r in range(sheet.nrows):
        if sheet.ncols < 41: break
        concept = sheet.cell_value(r,39)
        value = sheet.cell_value(r,40)
        if isinstance(concept,str) and re.fullmatch(r'20\d{2}-[IV]+',concept): period=concept
        if not value or concept in ['Fecha','Concepto',''] or not isinstance(concept,str): continue
        days=[]
        if sheet.cell_type(r,40)==xlrd.XL_CELL_DATE:
            days=[xlrd.xldate_as_datetime(value,book.datemode).date()]
        elif isinstance(value,str):
            year=int(re.search(r'20\d{2}',value).group()) if re.search(r'20\d{2}',value) else int(period[:4])
            for day,month in re.findall(r'(\d{1,2})\s*[-/]\s*([A-Za-z]{3})',value):
                if month.lower() in MONTHS: days.append(dt.date(year,MONTHS[month.lower()],int(day)))
        if not days: continue
        title = ('Pago ESP' if concept=='ESP' else 'Pago de matrícula' if concept=='Matrícula' else concept) + ' · ' + period
        for day in days:
            payments[day.isoformat()].append({'title':title,'category':'pago','cells':[address(r,39),address(r,40)],'label':str(value),'method':'payment-table'})

    cells_by_date, week_labels = {}, {}
    for hr in [4,12,20,28]:
        if hr >= sheet.nrows: continue
        for sc in [1,10,19,28]:
            header=sheet.cell_value(hr,sc)
            if not isinstance(header,(int,float)) or header<40000: continue
            month=xlrd.xldate_as_datetime(header,book.datemode)
            for r in range(hr+2,min(hr+7,sheet.nrows)):
                row_dates=[]
                for c in range(sc,sc+7):
                    cell=sheet.cell(r,c)
                    if cell.ctype not in [xlrd.XL_CELL_NUMBER,xlrd.XL_CELL_DATE] or not 1<=cell.value<=calendar.monthrange(month.year,month.month)[1]: continue
                    # In this template, late-month days may wrap into the top row.
                    day=dt.date(month.year,month.month,int(cell.value));row_dates.append(day)
                    cells_by_date[day.isoformat()]={'cell':cell,'address':address(r,c)}
                marker=sheet.cell_value(r,sc-1)
                if isinstance(marker,(int,float)) and 1<=marker<=52 and row_dates:
                    anchor=min((d for d in row_dates if d.day<=7),default=min(row_dates))
                    monday=anchor-dt.timedelta(days=anchor.weekday())
                    for offset in range(7): week_labels[(monday+dt.timedelta(days=offset)).isoformat()]=int(marker)

    daily=[]; unknown=collections.defaultdict(list)
    for day, source in sorted(cells_by_date.items()):
        st=style(source['cell']); label=None; kind=None
        if st[0] and st[1] not in [9,64,65]:
            matches=legends.get(st[:2],[])
            if st[1]==36 and len(matches)>1:
                label,kind=('Vencimiento de cuotas','pago') if st[2]==9 else ('Registro de permanentes','registro')
            elif matches: label,kind=matches[0]
            else:
                label,kind='Actividad sin etiqueta en la leyenda','sin_clasificar'
                unknown[st[:2]].append(source['address'])
        elif st[2]==10 and book.font_list[book.xf_list[source['cell'].xf_index].font_index].bold and any('Examen de Admisión' in item[0] for values in legends.values() for item in values):
            label,kind='Examen de Admisión','admision'
        legend = legend_for(label,kind) if label else None
        visual = {'legendId':legend['id'] if legend else None,'appearance':appearance(source['cell'])}
        if label:
            # Preserve holidays even when a payment table specifies the same day.
            if not (kind=='pago' and day in payments):
                daily.append({'day':day,'title':label,'category':kind,'cells':[source['address']],'method':'calendar-style',**visual})
        for payment in payments.pop(day,[]):
            fallback = next((item for item in legend_rows if item['category']=='pago' and ('cuota' in item['label'].lower() or 'vencimiento' in item['label'].lower())),None)
            payment_visual = visual if label else {'legendId':fallback['id'] if fallback else None,'appearance':fallback['appearance'] if fallback else {'color':'#ffcc00','pattern':'solid'}}
            daily.append({'day':day,**payment,**payment_visual})
    for day, items in payments.items():
        for item in items:
            fallback=next((legend for legend in legend_rows if legend['category']=='pago'),None)
            daily.append({'day':day,**item,'legendId':fallback['id'] if fallback else None,'appearance':fallback['appearance'] if fallback else {'color':'#ffcc00','pattern':'solid'}})

    # Merge only genuinely consecutive dates of the same activity. No bridging Sundays or holidays.
    groups=collections.defaultdict(list)
    for item in daily: groups[(item['title'],item['category'],item['method'],item.get('label',''))].append(item)
    activities=[]
    for (title,kind,method,label),items in groups.items():
        segments=[]
        for item in sorted(items,key=lambda x:x['day']):
            if segments and dt.date.fromisoformat(item['day'])==dt.date.fromisoformat(segments[-1]['end'])+dt.timedelta(days=1):
                segments[-1]['end']=item['day'];segments[-1]['cells']+=item['cells']
            else: segments.append({'start':item['day'],'end':item['day'],'cells':item['cells'][:],'legendId':item.get('legendId'),'appearance':item.get('appearance')})
        for segment in segments:
            key=f'{index}|{title}|{segment["start"]}|{segment["end"]}|{method}'
            activities.append({'id':'xls-'+hashlib.sha256(key.encode()).hexdigest()[:16],'title':title,'category':kind,'start':segment['start'],'end':segment['end'],'source':{'sheet':sheet.name,'cells':segment['cells'],'method':method,'legendId':segment['legendId'],'appearance':segment['appearance'],**({'originalText':label} if label else {})}})
    activities.sort(key=lambda a:(a['start'],a['title']))
    if unknown: notes.append(f'{sum(len(v) for v in unknown.values())} celdas tienen un color sin correspondencia en la leyenda; se muestran como actividades sin clasificar.')
    if '2025' in sheet.name: notes.append('La pestaña dice 2025, pero su encabezado y sus fechas corresponden a 2026. Se conserva el nombre de origen.')
    if sheet.name=='PES 2025 GOT': notes.append('El subtítulo dice «Todas las carreras menos GOT», aunque la pestaña se llama GOT. Requiere confirmación.')
    if sheet.name=='2026-I ING MARZO': notes.append('El 11 de noviembre está coloreado como feriado, aunque la tabla de pagos indica cuota 4. Se conservan ambas indicaciones.')
    if sheet.name=='2026-II ING AGOSTO': notes.append('La hoja conserva números de semanas de marzo a julio, incluida una semana 17. Se muestran tal como están en el origen.')
    if index==0: start,weeks='2026-01-01',52
    elif index in [1,2]: start,weeks='2026-03-23',16
    elif index==3: start,weeks='2026-04-20',16
    elif index==4: start,weeks='2026-08-31',16
    else: start,weeks='2026-04-20',10 if 'GOT'==sheet.name.split()[-1] else 16
    result={'id':f'excel-2026-v1-{index}','title':sheet.name,'group':'Admisión' if index==0 else str(sheet.cell_value(1,0)) if index>=5 else 'Pregrado · '+sheet.name,'year':2026,'start':start,'weeks':weeks,'calendarType':'admission' if index==0 else 'academic','weekLabels':week_labels,'activities':activities,'source':{'file':args.workbook.name,'sheet':sheet.name,'notes':notes,'coverage':{'start':min(cells_by_date),'end':max(cells_by_date)},'importVersion':1}}
    result['source']['legend']=legend_rows
    result['source']['visualVersion']=2
    calendars.append(result);reports.append({'sheet':sheet.name,'activities':len(activities),'dates':len(cells_by_date),'unknownCells':dict((str(k),v) for k,v in unknown.items()),'payments':sum(a['category']=='pago' and a['source']['method']=='payment-table' for a in activities)})

output=pathlib.Path(__file__).resolve().parents[1]/'src/data/excelCalendars.js'
calendars.sort(key=lambda c: c['id']!='excel-2026-v1-1')
dataset={'file':args.workbook.name,'sha256':hashlib.sha256(args.workbook.read_bytes()).hexdigest(),'calendars':calendars}
output.write_text('// Generated from the source workbook by scripts/import-excel.py.\nconst dataset = '+json.dumps(dataset,ensure_ascii=False,indent=2)+';\n\nexport const excelSource = Object.freeze({ file: dataset.file, sha256: dataset.sha256 });\nexport function createExcelCalendars() { return structuredClone(dataset.calendars); }\n',encoding='utf-8')
print(json.dumps(reports,ensure_ascii=True,indent=2))
