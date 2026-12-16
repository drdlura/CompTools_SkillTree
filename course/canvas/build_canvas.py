# Builds the Canvas course package (.imscc) for EGN 1041C from the files in course/ and decks/.
# Usage (from the repository root):  python3 course/canvas/build_canvas.py
# Output: build/EGN1041C-Spring2027.imscc  (import it in Canvas: Settings > Import Course Content > Common Cartridge)
# Sources:  course/schedule.json (every date), course/meetings.json (week-page discussion text), decks/*.pptx.
# Lecture decks are NOT copied into the package: each week page embeds the deck from the course site, so
# pushing an edited deck to GitHub updates Canvas with no re-upload.
import json, os, shutil, hashlib, zipfile, datetime as dt, html, re, urllib.parse
from zoneinfo import ZoneInfo
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); OUT=ROOT+'/build/canvas-pkg'
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT+'/course_settings'); os.makedirs(OUT+'/wiki_content')
ms={m['code']:m for m in json.load(open(ROOT+'/course/meetings.json',encoding='utf-8'))}
rows=json.load(open(ROOT+'/course/schedule.json',encoding='utf-8'))
SITE='https://drdlura.github.io/CompTools_SkillTree/'
DISC='AI use: Drafted with help from Anthropic\'s Claude Opus 5.5, then reviewed and edited by the course instructors, who are responsible for the content.'
UPD=f'Last updated: {dt.date.today():%b} {dt.date.today().day}, {dt.date.today().year}.'
ET=ZoneInfo('America/New_York')
gid=lambda s:'g'+hashlib.md5(('egn1041c-s27|'+s).encode()).hexdigest()
e=html.escape
def due_utc(datestr, h=23, mi=59, s=59):
    d=dt.datetime.fromisoformat(datestr).replace(hour=h,minute=mi,second=s,tzinfo=ET)
    return d.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
fmt=lambda s: dt.date.fromisoformat(s).strftime('%a %b %-d')
foot=f'<hr/><p style="font-size: 0.85em; color: #5d6475;"><em>{e(DISC)}<br/>{UPD}</em></p>'
resources=[]; pages={}
def page(key,title,body):
    i=gid('page|'+key); slug=re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-')
    fn=f'wiki_content/{slug}.html'
    open(OUT+'/'+fn,'w').write(f'<html>\n<head>\n<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>\n<title>{e(title)}</title>\n<meta name="identifier" content="{i}"/>\n<meta name="editing_roles" content="teachers"/>\n<meta name="workflow_state" content="active"/>\n</head>\n<body>\n{body}\n{foot}\n</body>\n</html>\n')
    resources.append(f'    <resource identifier="{i}" type="webcontent" href="{fn}">\n      <file href="{fn}"/>\n    </resource>')
    pages[key]=(i,title); return i
files={}   # module code -> deck file name in decks/, e.g. 'C1' -> 'M01-C1.pptx'
for f in sorted(os.listdir(ROOT+'/decks')):
    if f.endswith('.pptx'): files[f.split('-',1)[1][:-5]]=f
def deck_url(f): return SITE+'decks/'+urllib.parse.quote(f)
def view_url(f):
    # The full Office web viewer has a Notes button, so students can read each slide's notes and slide record.
    return 'https://view.officeapps.live.com/op/view.aspx?src='+urllib.parse.quote(deck_url(f),safe='')
def deck_embed(f):
    # Microsoft's free Office web viewer renders a public .pptx in the page; the download link is the fallback.
    src='https://view.officeapps.live.com/op/embed.aspx?src='+urllib.parse.quote(deck_url(f),safe='')
    return (f'<p><iframe src="{src}" width="100%" height="480" frameborder="0" allowfullscreen="allowfullscreen" title="Slides: {e(f)}"></iframe></p>'
            f'<p><strong>Slides:</strong> <a href="{deck_url(f)}">Download {e(f)}</a> or '
            f'<a href="{view_url(f)}" target="_blank" rel="noopener">open with speaker notes</a> (always the current version)</p>')
# ---------- assignment groups ----------
G=[('Skill Tree: Learn and Mastery',20),('Skill Tree: Practice',20),('Midterm exam',20),('Final exam',20),('Project (capstone)',20),('Skill Tree due dates (not graded)',0)]
gids={n:gid('group|'+n) for n,_ in G}
open(OUT+'/course_settings/assignment_groups.xml','w').write('<?xml version="1.0" encoding="UTF-8"?>\n<assignmentGroups xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 https://canvas.instructure.com/xsd/cccv1p0.xsd">\n'+''.join(f'  <assignmentGroup identifier="{gids[n]}">\n    <title>{e(n)}</title>\n    <position>{k+1}</position>\n    <group_weight>{w}.0</group_weight>\n  </assignmentGroup>\n' for k,(n,w) in enumerate(G))+'</assignmentGroups>\n')
assigns={}
def assignment(key,title,group,pts,due,sub,body,omit=False,pos=1):
    i=gid('asg|'+key); slug=re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-')
    os.makedirs(f'{OUT}/{i}')
    open(f'{OUT}/{i}/{slug}.html','w').write(f'<html>\n<head>\n<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>\n<title>Assignment: {e(title)}</title>\n</head>\n<body>\n{body}\n{foot}\n</body>\n</html>\n')
    open(f'{OUT}/{i}/assignment_settings.xml','w').write(f'''<?xml version="1.0" encoding="UTF-8"?>
<assignment identifier="{i}" xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 https://canvas.instructure.com/xsd/cccv1p0.xsd">
  <title>{e(title)}</title>
  <time_zone_edited>Eastern Time (US &amp; Canada)</time_zone_edited>
  <due_at>{due or ''}</due_at>
  <lock_at/>
  <unlock_at/>
  <module_locked>false</module_locked>
  <assignment_group_identifierref>{gids[group]}</assignment_group_identifierref>
  <workflow_state>unpublished</workflow_state>
  <assignment_overrides>
  </assignment_overrides>
  <has_group_category>false</has_group_category>
  <points_possible>{pts}</points_possible>
  <grading_type>{"not_graded" if omit else "points"}</grading_type>
  <all_day>false</all_day>
  <submission_types>{sub}</submission_types>
  <position>{pos}</position>
  <peer_reviews>false</peer_reviews>
  <omit_from_final_grade>{"true" if omit else "false"}</omit_from_final_grade>
  <hide_in_gradebook>{"true" if omit else "false"}</hide_in_gradebook>
  <post_to_sis>false</post_to_sis>
  <moderated_grading>false</moderated_grading>
  <anonymous_grading>false</anonymous_grading>
</assignment>
''')
    resources.append(f'    <resource identifier="{i}" type="associatedcontent/imscc_xmlv1p1/learning-application-resource" href="{i}/{slug}.html">\n      <file href="{i}/{slug}.html"/>\n      <file href="{i}/assignment_settings.xml"/>\n    </resource>')
    assigns[key]=(i,title); return i
# ---------- start here pages ----------
sched_rows=''.join(f"<tr><td>{r['week']}</td><td>{fmt(r['date'])}</td><td>{r['meeting'] or ''}</td><td>{e(r['code']+' ' if r.get('practice_due') else '')}{e(r['title'])}</td><td>{fmt(r['practice_due']) if r.get('practice_due') else ''}</td></tr>" + ("<tr><td></td><td>Mar 1-6</td><td></td><td><em>Spring break</em></td><td></td></tr>" if r['code']=='P3' else '') for r in rows)
page('welcome','Start Here: Welcome to EGN 1041C',f'''<h2>Welcome</h2>
<p>This course teaches the computational tools engineers use every day: Excel, data science and MATLAB. You learn the mechanics outside class in the <a href="{SITE}" target="_blank" rel="noopener">EGN 1041C Skill Tree</a>, and class time is for discussion: why the tools matter, how engineers use them, and your questions.</p>
<h3>How a typical week works</h3>
<ol><li><strong>Before class:</strong> open the module in the Skill Tree, work through the Learn lessons and take the check, and start the Practice problem. This is strongly encouraged, not required.</li>
<li><strong>In class:</strong> a real engineering story, the two or three big ideas that matter, a short case discussion, and open Q&amp;A. Bring your questions from the practice.</li>
<li><strong>Sunday 11:59 pm:</strong> Learn and Practice are due for the modules discussed that week.</li>
<li><strong>After feedback:</strong> once a TA reviews your practice, the Mastery test opens.</li></ol>
<p>Start with <em>How the Skill Tree works</em>, then the <em>Syllabus and grading</em> page.</p>''')
page('skilltree','How the Skill Tree works',f'''<p>The <a href="{SITE}" target="_blank" rel="noopener">Skill Tree</a> has 24 modules: Excel on the left, data science in the center and MATLAB on the right. Branches meet where skills connect. Each module has three levels:</p>
<table border="1" cellpadding="6" style="border-collapse: collapse;"><thead><tr><th>Level</th><th>What you do</th><th>Points</th></tr></thead><tbody>
<tr><td>1 Learn</td><td>Lessons, then a 10-question check. Pass with 8 of 10; retake as often as you like.</td><td>1</td></tr>
<tr><td>2 Practice</td><td>A short engineering problem with your own data file. Submit a ~1-page PDF report. A TA gives feedback; redo it if it comes back.</td><td>2</td></tr>
<tr><td>3 Master</td><td>Opens after your practice gets feedback. A 10-question test, 9 of 10 to pass, retakes allowed after a short cooldown.</td><td>1</td></tr></tbody></table>
<h3>Deadlines</h3>
<ul><li>Each module opens a week before its class meeting.</li>
<li>Learn and Practice: due Sunday 11:59 pm of the week the module is discussed. Each week has one <em>Skill Tree check-in</em> in Canvas (on your calendar and To Do list) that lists, in Learn, Practice and Mastery columns, every module you should have finished by then.</li>
<li>Mastery: aim to pass within two weeks of the practice due date.</li>
<li><strong>Hard deadlines:</strong> Block 1 (X1-X6, C1-C5, P1-P3): all levels by <strong>Sun Mar 21</strong>. Block 2 (P4-P7, C6-C10, CAP): all levels by <strong>Sun Apr 25</strong>. Work done after a Sunday target but before the block deadline still earns full credit.</li></ul>
<h3>Grades</h3><p>Your Skill Tree points are copied into the Canvas gradebook about every other week, as two items: Learn and Mastery (20% of the course) and Practice (20%).</p>
<h3>Feedback</h3><p>Every module has a feedback box. Tell us what helped, what didn't and how long it took; we use it to improve the modules.</p>''')
page('ai','AI use policy',f'''<p>AI tools can help engineers work faster, and they can be confidently wrong. In this course:</p>
<ul><li>Each practice problem says whether AI is <strong>not allowed</strong> (you are building a skill you need to own), <strong>allowed with disclosure</strong>, or <strong>allowed in a limited way</strong>.</li>
<li>When you use AI, your report names the model, gives your prompt(s), and explains how you checked the result (a hand calculation, a second method, a plot, a units check).</li>
<li>You are responsible for every number and statement you submit, whoever or whatever drafted it.</li>
<li>Do not paste other students' work or personal data into AI tools.</li></ul>
<p>The course materials follow the same rule: each page and slide deck notes how AI was used to prepare it.</p>''')
page('syllabus','Syllabus and grading',f'''<h3>Grade weights</h3>
<table border="1" cellpadding="6" style="border-collapse: collapse;"><thead><tr><th>Category</th><th>Weight</th></tr></thead><tbody>
<tr><td>Skill Tree: Learn and Mastery</td><td>20%</td></tr><tr><td>Skill Tree: Practice</td><td>20%</td></tr>
<tr><td>Midterm exam (Thu Mar 11, in class)</td><td>20%</td></tr><tr><td>Final exam (Tue Apr 27 or Thu Apr 29, by section)</td><td>20%</td></tr>
<tr><td>Project: capstone report and talk</td><td>20%</td></tr></tbody></table>
<h3>Class meetings</h3><p>Tuesday and Thursday. Class is discussion and Q&amp;A, not lecture of button clicks, so come having started the module.</p>
<h3>Schedule</h3>
<table border="1" cellpadding="4" style="border-collapse: collapse;"><thead><tr><th>Wk</th><th>Date</th><th>Mtg</th><th>Topic</th><th>Learn + Practice due</th></tr></thead><tbody>{sched_rows}
<tr><td>15</td><td>Apr 27 / Apr 29</td><td></td><td><em>Final exam (by section)</em></td><td></td></tr></tbody></table>''')
# ---------- weekly structure ----------
wkname={1:'Data and spreadsheet foundations',2:'Data quality and Excel logic',3:'Tables, lookups and charts',4:'Visuals and summarizing data',5:'Matrices and what-if analysis',6:'Algorithms and MATLAB basics',7:'Control flow and functions',8:'Midterm',9:'Figures and data files',10:'Roots, optimization and ODEs',11:'Statistics and regression',12:'Fitting in code and probability',13:'Inference and the capstone',14:'AI and capstone talks'}
def sunday(w):
    return (dt.date(2027,1,17)+dt.timedelta(days=7*(w-1)+(7 if w>=8 else 0))).isoformat()
CAPD='2027-04-25'
mods_rows=[r for r in rows if r.get('practice_due')]
def mt(r): return min(r['mastery_target'],CAPD)
# ---------- weekly check-in assignments ----------
checkin={}
for w in range(1,15):
    sun=sunday(w)
    def col(key, test):
        items=[r for r in mods_rows if test(r)]
        if not items: return '<em>Nothing yet</em>'
        li=''.join(f'<li>{"<strong>" if new(r,key) else ""}<a href="{SITE}#{r["code"]}" target="_blank" rel="noopener">{r["code"]}</a> {e(ms[r["code"]]["title"])}{" (new)</strong>" if new(r,key) else ""}</li>' for r in items)
        return f'<ul style="margin: 0; padding-left: 1.2em;">{li}</ul>'
    prev=sunday(w-1) if w>1 else '2027-01-10'
    def new(r,key):
        d=r['practice_due'] if key!='m' else mt(r)
        return prev<d<=sun
    lp=lambda r: r['practice_due']<=sun
    learn=col('l',lp); prac=col('p',lp); mast=col('m',lambda r: mt(r)<=sun)
    notes=[]
    if sun=='2027-03-21': notes.append('<strong>Block 1 hard deadline today:</strong> every level of X1-X6, C1-C5 and P1-P3 must be complete.')
    if sun=='2027-04-25': notes.append('<strong>Block 2 hard deadline today:</strong> every level of every module must be complete.')
    if w==13: notes.append('The CAP practice is your capstone proposal.')
    body=f"""<p>Nothing to submit here. Use this as a checklist: by <strong>{fmt(sun)}, 11:59 pm</strong>, everything below should be complete in the <a href="{SITE}" target="_blank" rel="noopener">Skill Tree</a>. If something in a column isn't done yet, that is where to catch up. Items marked <strong>(new)</strong> were added this week.</p>
{''.join('<p>'+n+'</p>' for n in notes)}
<table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%; vertical-align: top;"><thead><tr><th style="width: 33%;">Learn (lessons + check)</th><th style="width: 33%;">Practice (report submitted)</th><th style="width: 33%;">Mastery (test passed)</th></tr></thead>
<tbody><tr><td style="vertical-align: top;">{learn}</td><td style="vertical-align: top;">{prac}</td><td style="vertical-align: top;">{mast}</td></tr></tbody></table>
<p style="font-size: 0.9em;">Mastery opens after a TA gives feedback on your practice, so it trails Learn and Practice by about two weeks. Work finished after a Sunday target but before the block deadline (Sun Mar 21 for block 1, Sun Apr 25 for block 2) still earns full credit.</p>"""
    checkin[w]=assignment(f'chk{w}',f'Week {w} Skill Tree check-in (due {fmt(sun)})','Skill Tree due dates (not graded)',0,due_utc(sun),'none',body,omit=True,pos=w)
# ---------- weekly pages ----------
wpage={}
for w in range(1,15):
    secs=[]
    for r in [x for x in rows if x['week']==w]:
        c=r['code']
        if c=='MID':
            secs.append(f'<h2>{fmt(r["date"])}: Midterm exam (in class)</h2><p>Covers modules X1-X6, C1-C5 and P1-P3. The mastery tests in the <a href="{SITE}" target="_blank" rel="noopener">Skill Tree</a> are written from the same objectives and are the best study guide.</p>'); continue
        m=ms[c]; fname=files[c]
        ideas=''.join(f'<li><strong>{e(h)}</strong>: {e(" ".join(p))}<br/><em>Discuss: {e(q)}</em></li>' for h,p,q in m['ideas'])
        before=''
        if m.get('module'):
            before=f"""<h3>Before class</h3><ul><li>Open <a href="{SITE}#{c}" target="_blank" rel="noopener">{c} in the Skill Tree</a>.</li>
<li><strong>Learn:</strong> {e("; ".join(m["lessons"]))}, then the 10-question check.</li>
<li><strong>Start the practice:</strong> {e(m["practice"]["title"])} (about {m["practice"]["mins"]} min). {e(m["practice"]["ai"])}.</li></ul>"""
        head=f'{c} {m["title"]}' if m.get('module') else m['title']
        secs.append(f"""<h2>{fmt(r["date"])} (meeting {m["meeting"]}): {e(head)}</h2>
<p>{e(m["hook_title"])}: {e(m["hook"][0])} <em>Question to think about: {e(m["open_q"])}</em></p>{before}
<h3>In class</h3><ol>{ideas}</ol>
<p><strong>Case: {e(m["case"]["title"])}.</strong> {e(m["case"]["text"])} <em>{e(m["case"]["prompt"])}</em></p>
{deck_embed(fname)}""")
    ds=[fmt(x['date']) for x in rows if x['week']==w]
    top=f'<p><strong>This week:</strong> {" and ".join(ds)}. Skill Tree check-in due <strong>{fmt(sunday(w))}, 11:59 pm</strong> (<a href="$CANVAS_OBJECT_REFERENCE$/assignments/{checkin[w]}">see the checklist</a>).</p>'
    if w==14: top+='<p>Capstone report due Sun Apr 25. Final exam in finals week: Tue Apr 27 or Thu Apr 29, by section.</p>'
    wpage[w]=page(f'wk{w}',f'Week {w}: {wkname[w]}',top+'\n'.join(secs))
page('final','Final exam: Tue Apr 27 or Thu Apr 29',f'<p>The final is cumulative and is held in finals week: one section on Tue Apr 27, the other on Thu Apr 29 (check your section). Mastery tests from both blocks are the best study guide.</p>')
# ---------- graded assignments ----------
assignment('st-lm','Skill Tree: Learn and Mastery points','Skill Tree: Learn and Mastery',100,due_utc('2027-04-25'),'none','<p>Your Learn and Mastery points from the Skill Tree, as a percentage. Updated about every other week from the Skill Tree export.</p>',pos=20)
assignment('st-p','Skill Tree: Practice points','Skill Tree: Practice',100,due_utc('2027-04-25'),'none','<p>Your Practice points from the Skill Tree, as a percentage. Updated about every other week from the Skill Tree export.</p>',pos=21)
assignment('mid','Midterm exam','Midterm exam',100,due_utc('2027-03-11',14,45,0),'on_paper','<p>In class, Thu Mar 11. Covers X1-X6, C1-C5, P1-P3.</p>')
assignment('fin','Final exam','Final exam',100,due_utc('2027-04-29',14,45,0),'on_paper','<p>Cumulative. Tue Apr 27 or Thu Apr 29, by section. Set the date per section with an assignment override after import.</p>')
assignment('cap-talk','Capstone talk','Project (capstone)',30,due_utc('2027-04-22',13,30,0),'on_paper','<p>A 4-minute recommendation talk in class on Thu Apr 22: the question, the answer, the one figure that proves it, and the limits.</p>')
assignment('cap-rep','Capstone report','Project (capstone)',70,due_utc('2027-04-25'),'online_upload','<p>One team report, about two pages plus figures, submitted as a PDF. Lead with the recommendation; give numbers with units and uncertainty; state limitations; include an AI-use disclosure.</p>')
# ---------- modules (by unit) ----------
def weblink(key,title,url):
    # A Common Cartridge web link resource; Canvas imports it as an "External URL" module item.
    i=gid('link|'+key); fn=f'{i}.xml'
    open(OUT+'/'+fn,'w').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<webLink xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imswl_v1p1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsccv1p1/imswl_v1p1 http://www.imsglobal.org/profile/cc/ccv1p1/ccv1p1_imswl_v1p1.xsd">\n  <title>{e(title)}</title>\n  <url href="{e(url)}" target="_blank"/>\n</webLink>\n')
    resources.append(f'    <resource identifier="{i}" type="imswl_xmlv1p1">\n      <file href="{fn}"/>\n    </resource>')
    return i
def item(key,ctype,ref,title,p,indent=0,url=None):
    if url: ref=weblink(key,title,url)
    refx=f'\n        <identifierref>{ref}</identifierref>' if ref else ''
    if url: refx+=f'\n        <url>{e(url)}</url>'
    return f"""      <item identifier="{gid("item|"+key)}">
        <content_type>{ctype}</content_type>
        <workflow_state>active</workflow_state>
        <title>{e(title)}</title>{refx}
        <position>{p}</position>
        <new_tab>{"true" if url else "false"}</new_tab>
        <indent>{indent}</indent>
        <link_settings_json>null</link_settings_json>
      </item>
"""
mods=[]
its=[item('w','WikiPage',pages['welcome'][0],pages['welcome'][1],1),item('s','WikiPage',pages['syllabus'][0],pages['syllabus'][1],2),item('st','WikiPage',pages['skilltree'][0],pages['skilltree'][1],3),item('ai','WikiPage',pages['ai'][0],pages['ai'][1],4)]
mods.append(('Start Here',its))
UNITS=[('Unit 1: Engineering data and spreadsheet foundations',[1,2,3]),('Unit 2: Visualizing, summarizing and modeling in Excel',[4,5]),('Unit 3: Algorithms and MATLAB programming',[6,7]),('Midterm',[8]),('Unit 4: MATLAB for engineering analysis',[9,10]),('Unit 5: Statistics, probability and inference',[11,12,13]),('Unit 6: AI tools and the capstone',[14])]
for ut,wks in UNITS:
    its=[];p=1
    for w in wks:
        ds=[x['date'] for x in rows if x['week']==w]
        its.append(item(f'sh{w}','ContextModuleSubHeader',None,f'Week {w}: {fmt(ds[0])} to {fmt(sunday(w))}',p)); p+=1
        its.append(item(f'wp{w}','WikiPage',wpage[w],pages[f'wk{w}'][1],p,1)); p+=1
        for r in [x for x in rows if x['week']==w]:
            if r['code'] in files:
                its.append(item('f'+r['code'],'ExternalUrl',None,f"Slides: {files[r['code']]}",p,1,url=deck_url(files[r['code']]))); p+=1
        if w==8:
            its.append(item('amid','Assignment',assigns['mid'][0],'Midterm exam',p,1)); p+=1
        its.append(item(f'chk{w}','Assignment',assigns[f'chk{w}'][0],assigns[f'chk{w}'][1],p,1)); p+=1
        if w==14:
            its.append(item('acapt','Assignment',assigns['cap-talk'][0],'Capstone talk',p,1)); p+=1
    if ut.startswith('Unit 6'):
        its.append(item('shfin','ContextModuleSubHeader',None,'Finals week: Apr 26 to Apr 30',p)); p+=1
        its+= [item('fin','WikiPage',pages['final'][0],pages['final'][1],p,1),item('acapr','Assignment',assigns['cap-rep'][0],'Capstone report',p+1,1),item('afin','Assignment',assigns['fin'][0],'Final exam',p+2,1)]
    mods.append((ut,its))
mm='<?xml version="1.0" encoding="UTF-8"?>\n<modules xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 https://canvas.instructure.com/xsd/cccv1p0.xsd">\n'
for k,(t,its) in enumerate(mods):
    mm+=f'  <module identifier="{gid("mod|"+t)}">\n    <title>{e(t)}</title>\n    <workflow_state>unpublished</workflow_state>\n    <position>{k+1}</position>\n    <require_sequential_progress>false</require_sequential_progress>\n    <locked>false</locked>\n    <items>\n{"".join(its)}    </items>\n  </module>\n'
open(OUT+'/course_settings/module_meta.xml','w').write(mm+'</modules>\n')
CS=gid('course')
open(OUT+'/course_settings/course_settings.xml','w').write(f'''<?xml version="1.0" encoding="UTF-8"?>
<course identifier="{CS}" xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 https://canvas.instructure.com/xsd/cccv1p0.xsd">
  <title>EGN 1041C Computational Tools &amp; Data Science (Spring 2027)</title>
  <course_code>EGN 1041C</course_code>
  <start_at>2027-01-11T05:00:00</start_at>
  <conclude_at>2027-05-01T03:59:59</conclude_at>
  <default_view>modules</default_view>
  <group_weighting_scheme>percent</group_weighting_scheme>
  <allow_student_wiki_edits>false</allow_student_wiki_edits>
</course>
''')
open(OUT+'/course_settings/canvas_export.txt','w').write('Spring 2027 course shell for EGN 1041C.\n')
open(OUT+'/course_settings/files_meta.xml','w').write('<?xml version="1.0" encoding="UTF-8"?>\n<fileMeta xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 https://canvas.instructure.com/xsd/cccv1p0.xsd">\n  <folders>\n  </folders>\n</fileMeta>\n')
# manifest
org=''
for t,its in mods:
    org+=f'        <item identifier="{gid("mod|"+t)}">\n          <title>{e(t)}</title>\n'
    for it in its:
        ident=re.search(r'identifier="([^"]+)"',it).group(1); rm=re.search(r'<identifierref>([^<]+)',it); tt=re.search(r'<title>([^<]*)',it).group(1)
        if not rm: continue
        ref=rm.group(1)
        org+=f'          <item identifier="{ident}" identifierref="{ref}">\n            <title>{tt}</title>\n          </item>\n'
    org+='        </item>\n'
man=f'''<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="{gid('manifest')}" xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imscp_v1p1" xmlns:lom="http://ltsc.ieee.org/xsd/imsccv1p1/LOM/resource" xmlns:lomimscc="http://ltsc.ieee.org/xsd/imsccv1p1/LOM/manifest" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsccv1p1/imscp_v1p1 http://www.imsglobal.org/profile/cc/ccv1p1/ccv1p1_imscp_v1p2_v1p0.xsd http://ltsc.ieee.org/xsd/imsccv1p1/LOM/resource http://www.imsglobal.org/profile/cc/ccv1p1/LOM/ccv1p1_lomresource_v1p0.xsd http://ltsc.ieee.org/xsd/imsccv1p1/LOM/manifest http://www.imsglobal.org/profile/cc/ccv1p1/LOM/ccv1p1_lommanifest_v1p0.xsd">
  <metadata>
    <schema>IMS Common Cartridge</schema>
    <schemaversion>1.1.0</schemaversion>
    <lomimscc:lom>
      <lomimscc:general>
        <lomimscc:title>
          <lomimscc:string>EGN 1041C Computational Tools &amp; Data Science (Spring 2027)</lomimscc:string>
        </lomimscc:title>
      </lomimscc:general>
    </lomimscc:lom>
  </metadata>
  <organizations>
    <organization identifier="org_1" structure="rooted-hierarchy">
      <item identifier="LearningModules">
{org}      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="{CS}" type="associatedcontent/imscc_xmlv1p1/learning-application-resource" href="course_settings/canvas_export.txt">
      <file href="course_settings/course_settings.xml"/>
      <file href="course_settings/module_meta.xml"/>
      <file href="course_settings/assignment_groups.xml"/>
      <file href="course_settings/files_meta.xml"/>
      <file href="course_settings/canvas_export.txt"/>
    </resource>
{chr(10).join(resources)}
  </resources>
</manifest>
'''
open(OUT+'/imsmanifest.xml','w').write(man)
dst=ROOT+'/build/EGN1041C-Spring2027.imscc'
if os.path.exists(dst): os.remove(dst)
with zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED) as z:
    for root,_,fs in os.walk(OUT):
        for f in fs:
            p=os.path.join(root,f); z.write(p,os.path.relpath(p,OUT))
print(dst, os.path.getsize(dst), len(resources), len(mods))
