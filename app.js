(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORAGE_KEY = 'cloud-study-room-v1';
  const DAY_NAMES = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  const EXAM_DEFAULTS = ['2027-01-18','2027-01-19'];
  const subjectSeed = [
    {id:'english',name:'英文',topics:['第 7 課','第 8 課','第 9 課','R3','雜誌 12 月 W1','雜誌 12 月 W2','雜誌 12 月 W3','雜誌 12 月 W4']},
    {id:'chinese',name:'國文',topics:['第 9 課（自學）','第 10 課（自學）','第 11 課（自學）','論語選讀']},
    {id:'math',name:'數學',topics:['3-1 多項式運算','3-2 多項式函數圖形','3-3 多項式不等式']},
    {id:'earth',name:'地科',topics:['2-1 宇宙','2-2 天文觀測','2-3 天體運行','5-4 潮汐','5-5 大氣海洋交互作用']},
    {id:'physics',name:'物理',topics:['5-1 能量的形式','5-2 微觀尺度的能量','5-3 能量守恆','5-4 質能互換','6-1 量子論的誕生','6-2 光的粒子性','6-3 物質波動性','6-4 波粒二象性','6-5 原子光譜','1-1 物理學簡介']},
    {id:'history',name:'歷史',topics:['6-2','第 7 課','第 8 課','第 9 課']},
    {id:'geography',name:'地理',topics:['氣候概說','氣候類型','地理景觀帶']}
  ];

  const localDate = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth()+1).padStart(2,'0');
    const d = String(date.getDate()).padStart(2,'0');
    return `${y}-${m}-${d}`;
  };
  const parseDate = value => {
    const [y,m,d] = value.split('-').map(Number);
    return new Date(y,m-1,d,12,0,0);
  };
  const dateLabel = value => {
    const d = parseDate(value);
    return `${d.getFullYear()} 年 ${d.getMonth()+1} 月 ${d.getDate()} 日 ${DAY_NAMES[d.getDay()]}`;
  };
  const shortDate = value => `${parseDate(value).getMonth()+1}/${parseDate(value).getDate()}`;
  const addDays = (value, amount) => { const d = parseDate(value); d.setDate(d.getDate()+amount); return localDate(d); };
  const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2,7)}`;
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const formatMinutes = seconds => {
    const mins = Math.floor(Math.max(0,seconds)/60);
    const hours = Math.floor(mins/60);
    const remain = mins%60;
    if (hours) return `${hours} 小時${remain ? ` ${remain} 分` : ''}`;
    if (mins) return `${mins} 分鐘`;
    return seconds > 0 ? `${Math.floor(seconds)} 秒` : '0 分鐘';
  };
  const formatClock = seconds => `${String(Math.floor(Math.max(0,seconds)/60)).padStart(2,'0')}:${String(Math.max(0,seconds)%60).padStart(2,'0')}`;
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function starterTasks(date) {
    return [
      {id:makeId(),title:'英文第 7 課｜單字與課文重點',subject:'english',kind:'study',start:'19:00',end:'19:35',minutes:35,note:'整理單字、句型與課文重點',optional:false,done:false,skipped:false,rewarded:false,seconds:0},
      {id:makeId(),title:'數學 3-1｜多項式運算例題',subject:'math',kind:'quiz',start:'19:45',end:'20:25',minutes:40,note:'完成例題並標記卡住的步驟',optional:false,done:false,skipped:false,rewarded:false,seconds:0},
      {id:makeId(),title:'物理 5-1｜能量的形式',subject:'physics',kind:'review',start:'20:35',end:'21:05',minutes:30,note:'概念整理＋口頭複述',optional:false,done:false,skipped:false,rewarded:false,seconds:0},
      {id:makeId(),title:'歷史 6-2｜重點快速閱讀',subject:'history',kind:'review',start:'21:10',end:'21:30',minutes:20,note:'選做，依精神狀態決定',optional:true,done:false,skipped:false,rewarded:false,seconds:0},
      {id:makeId(),title:'自由休閒時間',subject:'',kind:'leisure',start:'21:30',end:'22:00',minutes:30,note:'追劇、畫畫、聽音樂或放空',optional:true,done:false,skipped:false,rewarded:false,seconds:0}
    ];
  }

  function freshState() {
    const today = localDate();
    return {
      version:1,
      settings:{nickname:'學習旅人',examDates:EXAM_DEFAULTS.slice()},
      subjects:subjectSeed.map(s=>({...s,completedTopics:[],records:[]})),
      tasks:{[today]:starterTasks(today)},
      modes:{[today]:'normal'},
      stars:0,
      examChecks:{},
      timer:{taskId:null,date:null,targetSeconds:1500,remainingSeconds:1500,running:false,lastTickAt:null},
      selectedSubject:'english',
      createdAt:new Date().toISOString()
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshState();
      const parsed = JSON.parse(raw);
      const base = freshState();
      return {
        ...base,
        ...parsed,
        settings:{...base.settings,...(parsed.settings||{})},
        subjects:Array.isArray(parsed.subjects) ? parsed.subjects : base.subjects,
        tasks:parsed.tasks && typeof parsed.tasks==='object' ? parsed.tasks : base.tasks,
        modes:parsed.modes || {},
        timer:{...base.timer,...(parsed.timer||{})}
      };
    } catch (err) {
      console.warn('Unable to load local study data', err);
      return freshState();
    }
  }

  let state = loadState();
  let currentPage = 'today';
  let selectedDate = localDate();
  let calendarCursor = parseDate(selectedDate);
  let calendarView = 'month';
  let selectedSubjectId = state.selectedSubject || state.subjects[0]?.id;
  let deferredInstallPrompt = null;
  let toastTimeout = null;
  let lastRenderSecond = -1;

  const save = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (err) { showToast('儲存空間不足，請先匯出備份'); }
  };
  const getTasks = date => {
    if (!state.tasks[date]) state.tasks[date] = [];
    return state.tasks[date];
  };
  const getSubject = id => state.subjects.find(s=>s.id===id);
  const isStudyTask = task => !['break','leisure'].includes(task.kind);
  const actualSeconds = date => getTasks(date).filter(isStudyTask).reduce((sum,t)=>sum+(t.seconds||0),0);
  const plannedSeconds = date => getTasks(date).filter(isStudyTask).reduce((sum,t)=>sum+(Number(t.minutes)||0)*60,0);
  const requiredTasks = date => getTasks(date).filter(t=>!t.optional && isStudyTask(t) && !t.skipped);
  const completionRate = date => {
    const req = requiredTasks(date);
    return req.length ? Math.round(req.filter(t=>t.done).length/req.length*100) : 0;
  };
  const allRecords = () => state.subjects.flatMap(s=>(s.records||[]).map(r=>({...r,subjectId:s.id,subjectName:s.name})));
  const allStudySeconds = () => Object.keys(state.tasks).reduce((sum,d)=>sum+actualSeconds(d),0);
  const allStudyMinutes = () => Math.round(allStudySeconds()/60);
  const examPrep = subject => {
    const topics = subject.topics || [];
    const completed = subject.completedTopics || [];
    return topics.length ? Math.round(completed.length/topics.length*100) : 0;
  };
  const examDate = index => state.settings.examDates?.[index] || EXAM_DEFAULTS[index];

  function showToast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(()=>node.classList.remove('show'),2300);
  }

  function updateClockText() {
    const today = localDate();
    const d = parseDate(today);
    $('#todayDate').textContent = dateLabel(today);
    $('#progressDate').textContent = `${d.getMonth()+1} / ${d.getDate()}`;
    const firstExam = parseDate(examDate(0));
    const days = Math.ceil((new Date(firstExam.getFullYear(),firstExam.getMonth(),firstExam.getDate()) - new Date(d.getFullYear(),d.getMonth(),d.getDate()))/86400000);
    $('#countdownDays').textContent = Math.max(0,days);
    $('#secondExamText').textContent = `第二天考試：${parseDate(examDate(1)).getMonth()+1} 月 ${parseDate(examDate(1)).getDate()} 日`;
    $('#sideNickname').textContent = state.settings.nickname || '學習旅人';
    $('#greeting').textContent = state.settings.nickname ? `${state.settings.nickname}，今天也一起努力吧` : '今天也一起努力吧';
  }

  function getTaskKindLabel(kind) {
    return ({study:'學習',review:'複習',quiz:'練習',mock:'模擬考',break:'休息',leisure:'休閒'})[kind] || '學習';
  }
  function getTaskSubject(task) { return task.subject ? getSubject(task.subject)?.name || task.subject : (task.kind==='leisure'?'自由時間':'未指定科目'); }

  function renderDashboard() {
    const date = localDate();
    updateClockText();
    const allDayTasks = getTasks(date).slice();
    const tasks = allDayTasks.filter(t=>t.kind!=='leisure');
    const req = requiredTasks(date);
    const rate = completionRate(date);
    const planned = plannedSeconds(date);
    const actual = actualSeconds(date);
    $('#progressPercent').textContent = `${rate}%`;
    $('#progressRing').style.setProperty('--progress',`${rate}%`);
    $('#progressCount').textContent = `${req.filter(t=>t.done).length} / ${req.length} 項必做任務`;
    $('#progressHint').textContent = req.length ? (rate===100?'今天的必做任務全部完成了，做得很好！':`還有 ${req.filter(t=>!t.done).length} 項必做任務，慢慢來就好`) : '今天沒有必做任務，替自己安排一點休息吧';
    $('#progressBar').style.width = `${rate}%`;
    $('#plannedTime').textContent = formatMinutes(planned);
    $('#actualTime').textContent = formatMinutes(actual);
    $('#starTotal').textContent = state.stars;
    $('#petStars').textContent = state.stars;
    $('#petPageStars').textContent = state.stars;
    $('#petCollectionStars').textContent = state.stars;
    const leisure = allDayTasks.filter(t=>t.kind==='leisure');
    $('#leisureTime').textContent = leisure.length ? leisure.map(t=>`${t.start}–${t.end}`).join('、') : '尚未安排';
    $('#leisureList').innerHTML = leisure.map(t=>`<div class="leisure-item"><span>${escapeHTML(t.title)} · ${escapeHTML(t.start)}–${escapeHTML(t.end)}</span><span><button data-leisure-edit="${t.id}">編輯</button><button data-leisure-delete="${t.id}">刪除</button></span></div>`).join('');
    const list = $('#todayTaskList');
    if (!tasks.length) list.innerHTML = '<div class="task-empty">今天還沒有任務，先放進一件最重要的小事吧</div>';
    else list.innerHTML = tasks.map(task=>{
      const done = task.done;
      const active = state.timer.running && state.timer.taskId===task.id && state.timer.date===date;
      const optional = task.optional;
      return `<div class="task-row ${done?'done':''} ${active?'active-task':''}" data-task-row="${task.id}">
        <button class="task-check" data-task-done="${task.id}" aria-label="${done?'取消完成':'完成任務'}">${done?'✓':''}</button>
        <div class="task-copy"><div class="task-title"><span>${escapeHTML(task.title)}</span>${optional?'<span class="optional-tag">選做</span>':''}</div><div class="task-meta"><span>${escapeHTML(task.start||'--:--')}–${escapeHTML(task.end||'--:--')}</span><span class="subject-tag">${escapeHTML(getTaskSubject(task))} · ${getTaskKindLabel(task.kind)}</span>${task.seconds?`<span>已學 ${formatMinutes(task.seconds)}</span>`:''}${task.skipped?'<span>已跳過</span>':''}</div></div>
        <div class="task-actions"><span class="task-time">${task.minutes||0} 分</span><button class="task-action-btn" data-task-start="${task.id}" title="開始／繼續">${active?'Ⅱ':'▶'}</button>${optional?`<button class="task-action-btn" data-task-skip="${task.id}" title="${task.skipped?'恢復任務':'跳過任務'}">${task.skipped?'↶':'↷'}</button>`:''}<button class="task-action-btn" data-task-move="${task.id}" data-direction="-1" title="往上移">↑</button><button class="task-action-btn" data-task-move="${task.id}" data-direction="1" title="往下移">↓</button><button class="task-action-btn" data-task-edit="${task.id}" title="編輯">✎</button><button class="task-action-btn" data-task-delete="${task.id}" title="刪除">×</button></div>
      </div>`;
    }).join('');
    $('#taskFooterText').textContent = `${req.filter(t=>t.done).length} 項必做完成 · ${tasks.filter(t=>t.optional).length} 項選做安排`;
    const mode = state.modes[date] || 'normal';
    $$('.mode-button').forEach(btn=>btn.classList.toggle('selected',btn.dataset.mode===mode));
    if (mode==='rest') $('#petQuote').textContent = '「今天先休息也很好，我會陪著你」';
    else if (mode==='light') $('#petQuote').textContent = '「今天走小小步也可以，慢慢來喔！」';
    else $('#petQuote').textContent = '「今天也要一起慢慢來喔！」';
    renderTimer();
  }

  function renderTimer() {
    const timer = state.timer;
    const task = timer.taskId ? getTasks(timer.date||localDate()).find(t=>t.id===timer.taskId) : null;
    $('#timerTaskName').textContent = task ? task.title : '選擇一項任務開始專注';
    $('#timerDisplay').textContent = formatClock(timer.remainingSeconds ?? timer.targetSeconds ?? 1500);
    $('#timerStatus').textContent = timer.running ? '專注中' : (task ? '已暫停' : '準備開始');
    $('#timerStart').textContent = timer.running ? '暫停計時' : (timer.remainingSeconds < timer.targetSeconds ? '繼續專注' : '開始專注');
    const resting=(state.modes[localDate()]||'normal')==='rest';
    $('#timerStart').disabled=resting;
    $('#timerStart').title=resting?'休息模式下先不啟動專注計時':'';
    if(resting){$('#timerDisplay').textContent='REST';$('#timerStatus').textContent='休息模式';$('#timerSub').textContent='今天的任務是好好照顧自己';}
    $('#timerSub').textContent = timer.running ? '正在為自己的目標累積時間' : '每一段專注，都是送給自己的禮物';
  }

  function renderCalendar() {
    $('#calendarMonth').textContent = `${calendarCursor.getFullYear()} 年 ${calendarCursor.getMonth()+1} 月`;
    $$('.view-switch button').forEach(b=>b.classList.toggle('selected',b.dataset.calendarView===calendarView));
    const container = $('#calendarContent');
    if (calendarView==='month') {
      const year=calendarCursor.getFullYear(), month=calendarCursor.getMonth();
      const first = new Date(year,month,1,12);
      const startDay = (first.getDay()+6)%7;
      const gridStart = new Date(year,month,1-startDay,12);
      let html='<div class="month-grid">'+['一','二','三','四','五','六','日'].map(n=>`<div class="weekday">${n}</div>`).join('');
      for(let i=0;i<42;i++){
        const d=new Date(gridStart); d.setDate(gridStart.getDate()+i);
        const key=localDate(d); const tasks=getTasks(key); const inMonth=d.getMonth()===month;
        const isExam=state.settings.examDates.includes(key);
        const dots=tasks.slice(0,4).map(t=>`<i class="${t.done?'completed':''}"></i>`).join('')+(isExam?'<i class="exam"></i>':'');
        html+=`<button class="calendar-day ${inMonth?'':'muted'} ${selectedDate===key?'selected':''} ${key===localDate()?'today':''}" data-select-date="${key}"><span class="day-number">${d.getDate()}</span><div class="day-dots">${dots}</div>${tasks.length?`<span class="day-task-count">${tasks.length}</span>`:''}</button>`;
      }
      container.innerHTML=html+'</div>';
    } else if (calendarView==='week') {
      const base=parseDate(selectedDate); const monday=new Date(base); monday.setDate(base.getDate()-(base.getDay()+6)%7);
      let html='<div class="week-view">';
      for(let i=0;i<7;i++){
        const d=new Date(monday); d.setDate(monday.getDate()+i); const key=localDate(d); const tasks=getTasks(key).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
        html+=`<div class="week-column ${selectedDate===key?'selected':''}" data-select-date="${key}"><h4>${['一','二','三','四','五','六','日'][i]}</h4><small>${d.getMonth()+1}/${d.getDate()}</small>${tasks.slice(0,5).map(t=>`<div class="week-event ${t.done?'done':''}">${escapeHTML(t.title)}</div>`).join('')}${tasks.length>5?`<small>＋${tasks.length-5} 項</small>`:''}</div>`;
      }
      container.innerHTML=html+'</div>';
    } else {
      const tasks=getTasks(selectedDate).slice().sort((a,b)=>(a.start||'').localeCompare(b.start||''));
      container.innerHTML=tasks.length?`<div class="day-view-list">${tasks.map(t=>`<div class="day-view-item"><time>${escapeHTML(t.start||'--:--')}–${escapeHTML(t.end||'--:--')}</time><div><b>${escapeHTML(t.title)}</b><small>${escapeHTML(getTaskSubject(t))} · ${getTaskKindLabel(t.kind)} · ${t.done?'已完成':'待完成'}</small></div></div>`).join('')}</div>`:'<div class="empty-timeline">這一天還沒有安排任務</div>';
    }
    $('#selectedDateTitle').textContent = dateLabel(selectedDate);
    const tasks = getTasks(selectedDate).slice().sort((a,b)=>(a.start||'').localeCompare(b.start||''));
    const examLabel = state.settings.examDates.includes(selectedDate) ? ' · 期末考日期' : '';
    $('#selectedDateSub').textContent = `${tasks.length} 項安排${examLabel}`;
    $('#dayTimeline').innerHTML = tasks.length ? tasks.map(t=>`<div class="timeline-item ${t.done?'is-done':''}"><div class="timeline-time">${escapeHTML(t.start||'--:--')}</div><div class="timeline-line"></div><div class="timeline-card"><b>${escapeHTML(t.title)}</b><span>${escapeHTML(getTaskSubject(t))} · ${t.minutes||0} 分鐘 · ${t.done?'已完成':'待完成'}</span><div class="timeline-actions"><button data-calendar-edit="${t.id}" data-date="${selectedDate}">編輯</button><button data-calendar-delete="${t.id}" data-date="${selectedDate}">刪除</button></div></div></div>`).join('') : '<div class="empty-timeline">今天留白也很好<br>安排一件小事開始吧</div>';
  }

  function renderSubjects() {
    const subjects=state.subjects;
    const completed=subjects.reduce((n,s)=>n+(s.completedTopics||[]).length,0);
    const all=subjects.reduce((n,s)=>n+(s.topics||[]).length,0);
    $('#subjectSummary').innerHTML=`<div class="summary-tile"><small>科目數量</small><b>${subjects.length}</b></div><div class="summary-tile"><small>已完成範圍</small><b>${completed} / ${all}</b></div><div class="summary-tile"><small>學習紀錄</small><b>${allRecords().length}</b></div>`;
    $('#subjectList').innerHTML=subjects.map(s=>`<button class="subject-card ${s.id===selectedSubjectId?'selected':''}" data-subject="${s.id}"><div class="subject-card-top"><b>${escapeHTML(s.name)}</b><small>${(s.completedTopics||[]).length}/${(s.topics||[]).length}</small></div><div class="subject-progress"><i style="width:${examPrep(s)}%"></i></div></button>`).join('');
    renderSubjectDetail();
    populateSubjectSelect();
  }

  function renderSubjectDetail() {
    const s=getSubject(selectedSubjectId);
    if(!s){$('#subjectDetail').innerHTML='<div class="empty-state"><h3>選擇一個科目</h3></div>';return;}
    const records=(s.records||[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const seconds=Object.keys(state.tasks).reduce((sum,date)=>sum+getTasks(date).filter(t=>t.subject===s.id && isStudyTask(t)).reduce((n,t)=>n+(t.seconds||0),0),0);
    $('#subjectDetail').innerHTML=`<div class="subject-detail-head"><div><span class="section-kicker">SUBJECT PROFILE</span><h2>${escapeHTML(s.name)}</h2><p>依照期末考範圍逐步整理，完成一項就勾選一項</p></div><button class="btn btn-primary btn-small" id="addRecordBtn">＋ 新增紀錄</button></div>
      <div class="subject-kpis"><div><small>範圍完成</small><b>${examPrep(s)}%</b></div><div><small>實際學習</small><b>${formatMinutes(seconds)}</b></div><div><small>紀錄筆數</small><b>${records.length}</b></div></div>
      <div class="section-kicker">EXAM SYLLABUS</div><div class="syllabus-list">${(s.topics||[]).map((topic,i)=>`<label class="syllabus-chip"><input type="checkbox" data-topic-index="${i}" ${s.completedTopics?.includes(i)?'checked':''}> ${escapeHTML(topic)}</label>`).join('')}</div>
      <div class="panel-heading" style="margin:19px 0 10px"><div><span class="section-kicker">STUDY HISTORY</span><h3>歷史學習紀錄</h3></div><span class="date-chip">${records.length} 筆</span></div>
      <div class="record-list">${records.length?records.map(r=>`<article class="record-item"><div class="record-item-top"><b>${escapeHTML(r.title)}</b><time>${escapeHTML(r.date||'')}</time></div>${r.content?`<p>${escapeHTML(r.content)}</p>`:''}${r.mistakes?`<p><b>錯題／待加強：</b>${escapeHTML(r.mistakes)}</p>`:''}<div class="record-meta">${r.type==='mock'?'模擬考':'練習'} · 學習 ${Number(r.minutes)||0} 分鐘${r.accuracy!==''&&r.accuracy!=null?` · 正確率 ${r.accuracy}%`:''}</div><div style="text-align:right;margin-top:5px"><button class="text-button" data-record-edit="${r.id}">編輯</button><button class="text-button" data-record-delete="${r.id}">刪除</button></div></article>`).join(''):'<div class="empty-record">還沒有學習紀錄<br>把今天讀過的內容留在這裡吧</div>'}</div>`;
  }

  function renderPet() {
    $('#petPageStars').textContent=state.stars;
    $('#petCollectionStars').textContent=state.stars;
    $('#petStars').textContent=state.stars;
    const gifts=[
      {at:10,icon:'♡',name:'雲朵抱枕',desc:'送給認真生活的你'},
      {at:25,icon:'☆',name:'星星髮夾',desc:'一起閃閃發亮'},
      {at:50,icon:'☁',name:'午後雲朵茶會',desc:'一段悠閒的陪伴時間'},
      {at:100,icon:'✿',name:'夢幻小花園',desc:'解鎖專屬的溫柔角落'},
      {at:200,icon:'✧',name:'銀河旅行票',desc:'帶著努力去看更遠的地方'}
    ];
    const next=gifts.find(g=>state.stars<g.at);
    const prev=next?gifts[gifts.indexOf(next)-1]?.at||0:gifts[gifts.length-1].at;
    $('#giftProgress').style.width=`${next?clamp((state.stars-prev)/(next.at-prev)*100,0,100):100}%`;
    $('#giftNextText').textContent=next?`下一份「${next.name}」還差 ${Math.max(0,next.at-state.stars)} 顆星星`:'所有互動禮物都解鎖了，太棒了！';
    $('#giftList').innerHTML=gifts.map(g=>`<div class="gift-item ${state.stars>=g.at?'unlocked':''}"><div class="gift-icon">${g.icon}</div><div class="gift-copy"><b>${g.name}</b><small>${g.desc} · ${g.at} 顆星星</small></div><span class="gift-lock">${state.stars>=g.at?'已解鎖':`${g.at} ✦`}</span></div>`).join('');
  }

  function renderStats() {
    const today=localDate();
    const dates=Array.from({length:7},(_,i)=>addDays(today,i-6));
    const totalDone=Object.keys(state.tasks).reduce((n,d)=>n+getTasks(d).filter(t=>t.done && !t.optional && isStudyTask(t)).length,0);
    const totalRequired=Object.keys(state.tasks).reduce((n,d)=>n+getTasks(d).filter(t=>!t.optional && isStudyTask(t) && !t.skipped).length,0);
    const totalOptionalDone=Object.keys(state.tasks).reduce((n,d)=>n+getTasks(d).filter(t=>t.done && t.optional && isStudyTask(t)).length,0);
    const records=allRecords().filter(r=>r.accuracy!==''&&r.accuracy!=null&&Number.isFinite(Number(r.accuracy)));
    const avg=records.length?Math.round(records.reduce((n,r)=>n+Number(r.accuracy),0)/records.length):null;
    $('#statsCards').innerHTML=[
      {label:'累積學習時長',value:formatMinutes(allStudySeconds()),sub:'跨日期累計'},
      {label:'必做任務完成',value:`${totalDone} / ${totalRequired}`,sub:`選做完成 ${totalOptionalDone} 項`},
      {label:'練習平均正確率',value:avg===null?'—':`${avg}%`,sub:`共 ${records.length} 筆有效紀錄`},
      {label:'陪伴星星',value:`${state.stars} ✦`,sub:'每完成一項任務 +5'}
    ].map(x=>`<div class="stat-tile"><small>${x.label}</small><b>${x.value}</b><span>${x.sub}</span></div>`).join('');
    const seconds=dates.map(d=>actualSeconds(d)); const max=Math.max(60,...seconds);
    $('#dailyChart').innerHTML=dates.map((d,i)=>`<div class="bar-column"><span class="bar-value">${seconds[i]?Math.round(seconds[i]/60)+'分':' '}</span><div class="bar-shape" style="height:${Math.max(seconds[i]?4:1,seconds[i]/max*112)}px"></div><small>${parseDate(d).getMonth()+1}/${parseDate(d).getDate()}</small></div>`).join('');
    const subSecs=state.subjects.map(s=>({name:s.name,sec:Object.keys(state.tasks).reduce((sum,d)=>sum+getTasks(d).filter(t=>t.subject===s.id&&isStudyTask(t)).reduce((a,t)=>a+(t.seconds||0),0),0)}));
    const maxSub=Math.max(60,...subSecs.map(s=>s.sec));
    $('#subjectChart').innerHTML=subSecs.map(s=>`<div class="subject-bar-row"><span>${escapeHTML(s.name)}</span><div class="subject-bar-track"><i style="width:${s.sec/maxSub*100}%"></i></div><b>${s.sec?formatMinutes(s.sec):'—'}</b></div>`).join('');
    const recent=records.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(-8);
    $('#accuracyChart').innerHTML=recent.length?`<div class="accuracy-bars">${recent.map(r=>`<div class="accuracy-item"><b>${Number(r.accuracy)}%</b><i style="height:${Math.max(4,Number(r.accuracy)*1.05)}px"></i><small>${escapeHTML(r.subjectName)} ${escapeHTML(r.date?.slice(5)||'')}</small></div>`).join('')}</div>`:'<div class="accuracy-empty">還沒有正確率紀錄<br>在科目學習紀錄中輸入練習或模考結果後，就會顯示趨勢</div>';
    $('#examPrepList').innerHTML=state.subjects.map(s=>`<div class="exam-subject-line"><span>${escapeHTML(s.name)}</span><div class="progress-track"><span style="width:${examPrep(s)}%"></span></div><small>${examPrep(s)}%</small></div>`).join('') + state.settings.examDates.map((date,i)=>`<div class="exam-status-row"><span>${shortDate(date)} · 第 ${i+1} 天期末考</span><button data-exam-done="${date}" class="${state.examChecks?.[date]?'done':''}">${state.examChecks?.[date]?'已完成 ✓':'標記考試完成'}</button></div>`).join('');
  }

  function renderSettings() {
    $('#nicknameInput').value=state.settings.nickname||'';
    $('#examDate1').value=examDate(0);
    $('#examDate2').value=examDate(1);
  }

  function renderAll() {
    updateClockText();
    renderDashboard();
    renderCalendar();
    renderSubjects();
    renderPet();
    renderStats();
    renderSettings();
  }

  function showPage(page) {
    currentPage=page;
    $$('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${page}`));
    $$('.nav-link[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
    const labels={today:'今日首頁',calendar:'學習日曆',subjects:'學習中心',pet:'大耳狗陪伴',stats:'數據統計',settings:'個人設定'};
    $('#pageCrumb').textContent=labels[page]||'我的空間';
    if(page==='calendar')renderCalendar();
    if(page==='subjects')renderSubjects();
    if(page==='pet')renderPet();
    if(page==='stats')renderStats();
    if(page==='settings')renderSettings();
    window.scrollTo({top:0,behavior:'smooth'});
  }

  function populateSubjectSelect() {
    const select=$('#taskSubject');
    if(!select)return;
    const current=select.value;
    select.innerHTML='<option value="">不指定科目</option>'+state.subjects.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('');
    if([...select.options].some(o=>o.value===current))select.value=current;
  }

  function openTaskDialog(task = null, date = selectedDate) {
    const form=$('#taskForm'); form.reset();
    populateSubjectSelect();
    $('#taskId').value=task?.id||'';
    $('#taskDialogTitle').textContent=task?'編輯學習任務':'新增學習任務';
    $('#taskTitle').value=task?.title||'';
    $('#taskSubject').value=task?.subject||'';
    $('#taskKind').value=task?.kind||'study';
    $('#taskStart').value=task?.start||'19:00';
    $('#taskEnd').value=task?.end||'19:40';
    $('#taskMinutes').value=task?.minutes||40;
    $('#taskNote').value=task?.note||'';
    $('#taskOptional').checked=!!task?.optional;
    form.dataset.date=date;
    $('#taskDialog').showModal();
  }

  function taskFromForm() {
    const id=$('#taskId').value || makeId();
    const date=$('#taskForm').dataset.date || selectedDate;
    const existing=getTasks(date).find(t=>t.id===id);
    const task={
      id,title:$('#taskTitle').value.trim(),subject:$('#taskSubject').value,kind:$('#taskKind').value,
      start:$('#taskStart').value,end:$('#taskEnd').value,minutes:clamp(Number($('#taskMinutes').value)||1,1,600),note:$('#taskNote').value.trim(),optional:$('#taskOptional').checked,
      done:existing?.done||false,skipped:existing?.skipped||false,rewarded:existing?.rewarded||false,seconds:existing?.seconds||0
    };
    return {task,date};
  }

  function startTask(task,date=localDate()) {
    if(state.timer.running) pauseTimer();
    state.timer={taskId:task.id,date,targetSeconds:state.timer.targetSeconds||1500,remainingSeconds:state.timer.remainingSeconds??(state.timer.targetSeconds||1500),running:true,lastTickAt:Date.now()};
    if(state.timer.remainingSeconds<=0)state.timer.remainingSeconds=state.timer.targetSeconds;
    save(); renderAll();
    showToast(`開始專注：${task.title}`);
  }

  function pauseTimer() {
    if(!state.timer.running)return;
    const now=Date.now();
    const delta=Math.max(0,Math.floor((now-(state.timer.lastTickAt||now))/1000));
    const t=getTasks(state.timer.date||localDate()).find(t=>t.id===state.timer.taskId);
    if(t && isStudyTask(t))t.seconds=(t.seconds||0)+delta;
    state.timer.remainingSeconds=Math.max(0,(state.timer.remainingSeconds||0)-delta);
    state.timer.running=false;state.timer.lastTickAt=null;
    save();
  }

  function tickTimer() {
    if(!state.timer.running)return;
    const now=Date.now();
    const delta=Math.max(0,Math.floor((now-(state.timer.lastTickAt||now))/1000));
    if(delta<=0)return;
    state.timer.lastTickAt=now;
    const t=getTasks(state.timer.date||localDate()).find(t=>t.id===state.timer.taskId);
    if(t && isStudyTask(t))t.seconds=(t.seconds||0)+delta;
    state.timer.remainingSeconds=Math.max(0,(state.timer.remainingSeconds||0)-delta);
    if(state.timer.remainingSeconds<=0){
      state.timer.running=false;state.timer.lastTickAt=null;
      showToast('這一段專注完成了，起來伸展一下吧');
    }
    const sec=Math.floor(now/1000);
    if(sec!==lastRenderSecond){
      lastRenderSecond=sec;
      $('#timerDisplay').textContent=formatClock(state.timer.remainingSeconds);
      $('#timerStatus').textContent=state.timer.running?'專注中':'已暫停';
      $('#timerStart').textContent=state.timer.running?'暫停計時':'繼續專注';
      if(currentPage==='today'){
        $('#actualTime').textContent=formatMinutes(actualSeconds(localDate()));
        const row=$(`[data-task-row="${state.timer.taskId}"]`);
        if(row){const meta=$('.task-meta',row);if(meta&&!meta.textContent.includes('已學'))meta.innerHTML+=`<span>已學 ${formatMinutes(t?.seconds||0)}</span>`;else if(meta&&t){const span=[...meta.querySelectorAll('span')].find(x=>x.textContent.startsWith('已學 '));if(span)span.textContent=`已學 ${formatMinutes(t.seconds||0)}`;}}
      }
    }
    if(now%10000<1100)save();
  }

  function completeTask(id,date=localDate()) {
    const task=getTasks(date).find(t=>t.id===id);if(!task)return;
    if(task.done){task.done=false;showToast('已取消完成標記');}
    else{
      task.done=true;task.skipped=false;
      if(!task.rewarded){state.stars+=5;task.rewarded=true;showToast('任務完成！獲得 5 顆星星');}
      else showToast('任務完成，繼續累積自己的進度');
      if(state.timer.taskId===id && state.timer.date===date){pauseTimer();}
    }
    save();renderAll();
  }

  function deleteTask(id,date) {
    const task=getTasks(date).find(t=>t.id===id);if(!task)return;
    if(!confirm(`要刪除「${task.title}」嗎？`))return;
    if(state.timer.taskId===id && state.timer.running)pauseTimer();
    state.tasks[date]=getTasks(date).filter(t=>t.id!==id);save();renderAll();showToast('任務已刪除');
  }

  function moveTask(id,date,direction) {
    const arr=getTasks(date);const index=arr.findIndex(t=>t.id===id);const next=index+direction;
    if(index<0||next<0||next>=arr.length)return;
    [arr[index],arr[next]]=[arr[next],arr[index]];save();renderAll();
  }

  function copyDay(source,target) {
    if(source===target)return;
    const copies=getTasks(source).map(t=>({...t,id:makeId(),done:false,skipped:false,rewarded:false,seconds:0}));
    state.tasks[target]=copies;save();renderAll();showToast(`已複製 ${shortDate(source)} 的任務到 ${shortDate(target)}`);
  }

  function restoreDay(date) {
    if(!confirm(`要將 ${dateLabel(date)} 恢復成範例預設安排嗎？這會覆蓋當日目前的任務`))return;
    state.tasks[date]=starterTasks(date);save();renderAll();showToast('已恢復範例安排');
  }

  function openRecordDialog(subjectId,record=null) {
    const form=$('#recordForm');form.reset();
    $('#recordSubject').value=subjectId;$('#recordId').value=record?.id||'';
    $('#recordTitle').value=record?.title||'';$('#recordType').value=record?.type||'quiz';$('#recordDate').value=record?.date||localDate();
    $('#recordMinutes').value=record?.minutes??30;$('#recordContent').value=record?.content||'';
    $('#recordMistakes').value=record?.mistakes||'';$('#recordAccuracy').value=record?.accuracy??'';
    $('#recordDialog').showModal();
  }

  function renderExamPrep() { renderSubjects();renderStats(); }

  function exportData() {
    const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`雲朵自習室備份-${localDate()}.json`;a.click();URL.revokeObjectURL(url);showToast('資料備份已下載');
  }

  function bindEvents() {
    document.addEventListener('click',event=>{
      const leisureEdit=event.target.closest('[data-leisure-edit]');if(leisureEdit){const task=getTasks(localDate()).find(t=>t.id===leisureEdit.dataset.leisureEdit);if(task)openTaskDialog(task,localDate());return;}
      const leisureDelete=event.target.closest('[data-leisure-delete]');if(leisureDelete){deleteTask(leisureDelete.dataset.leisureDelete,localDate());return;}
      const calendarEdit=event.target.closest('[data-calendar-edit]');if(calendarEdit){const task=getTasks(calendarEdit.dataset.date).find(t=>t.id===calendarEdit.dataset.calendarEdit);if(task)openTaskDialog(task,calendarEdit.dataset.date);return;}
      const calendarDelete=event.target.closest('[data-calendar-delete]');if(calendarDelete){deleteTask(calendarDelete.dataset.calendarDelete,calendarDelete.dataset.date);return;}
      const examDone=event.target.closest('[data-exam-done]');if(examDone){state.examChecks=state.examChecks||{};const key=examDone.dataset.examDone;state.examChecks[key]=!state.examChecks[key];save();renderStats();showToast(state.examChecks[key]?'已記錄考試完成':'已取消考試完成標記');return;}
      const pageBtn=event.target.closest('[data-page],[data-go]');
      if(pageBtn){showPage(pageBtn.dataset.page||pageBtn.dataset.go);return;}
      const close=event.target.closest('[data-close-dialog]');if(close){document.getElementById(close.dataset.closeDialog).close();return;}
      const selectDay=event.target.closest('[data-select-date]');if(selectDay){selectedDate=selectDay.dataset.selectDate;renderCalendar();return;}
      const view=event.target.closest('[data-calendar-view]');if(view){calendarView=view.dataset.calendarView;renderCalendar();return;}
      const done=event.target.closest('[data-task-done]');if(done){completeTask(done.dataset.taskDone);return;}
      const start=event.target.closest('[data-task-start]');if(start){const id=start.dataset.taskStart;const task=getTasks(localDate()).find(t=>t.id===id);if(task){if(state.timer.running&&state.timer.taskId===id)pauseTimer();else startTask(task,localDate());renderAll();}return;}
      const skip=event.target.closest('[data-task-skip]');if(skip){const task=getTasks(localDate()).find(t=>t.id===skip.dataset.taskSkip);if(task){task.skipped=!task.skipped;task.done=false;save();renderAll();showToast(task.skipped?'選做任務已跳過':'已恢復這項任務');}return;}
      const move=event.target.closest('[data-task-move]');if(move){moveTask(move.dataset.taskMove,localDate(),Number(move.dataset.direction));return;}
      const remove=event.target.closest('[data-task-delete]');if(remove){deleteTask(remove.dataset.taskDelete,localDate());return;}
      const edit=event.target.closest('[data-task-edit]');if(edit){const task=getTasks(localDate()).find(t=>t.id===edit.dataset.taskEdit);if(task)openTaskDialog(task,localDate());return;}
      const subject=event.target.closest('[data-subject]');if(subject){selectedSubjectId=subject.dataset.subject;state.selectedSubject=selectedSubjectId;save();renderSubjects();return;}
      const editRecord=event.target.closest('[data-record-edit]');if(editRecord){const s=getSubject(selectedSubjectId);const r=s?.records.find(x=>x.id===editRecord.dataset.recordEdit);if(r)openRecordDialog(s.id,r);return;}
      const deleteRecord=event.target.closest('[data-record-delete]');if(deleteRecord){const s=getSubject(selectedSubjectId);if(s&&confirm('確定刪除這筆學習紀錄嗎？')){s.records=s.records.filter(r=>r.id!==deleteRecord.dataset.recordDelete);save();renderAll();showToast('紀錄已刪除');}return;}
      const mode=event.target.closest('[data-mode]');if(mode){state.modes[localDate()]=mode.dataset.mode;if(mode.dataset.mode==='rest'&&state.timer.running)pauseTimer();if(!state.timer.running){const minutes=mode.dataset.mode==='light'?15:25;state.timer.targetSeconds=minutes*60;state.timer.remainingSeconds=minutes*60;}save();renderAll();return;}
      const pet=event.target.closest('[data-pet-action]');if(pet){const replies={pat:'大耳狗開心地瞇起眼睛，還想再摸摸頭',talk:'大耳狗：今天有什麼想分享的事嗎？我會好好聽著',hug:'大耳狗張開手手，給你一個軟綿綿的抱抱',cheer:'大耳狗：我們一起加油！一步一步就會抵達的！'};$('#interactionReply').textContent=replies[pet.dataset.petAction];$('#petMainMessage').textContent=`「${replies[pet.dataset.petAction]}」`;return;}
    });

    $('#addTaskBtn').addEventListener('click',()=>openTaskDialog(null,localDate()));
    $('#calendarAddBtn').addEventListener('click',()=>openTaskDialog(null,selectedDate));
    $('#addSelectedDayTask').addEventListener('click',()=>openTaskDialog(null,selectedDate));
    $('#taskStart').addEventListener('change',()=>{
      const [h,m]=$('#taskStart').value.split(':').map(Number);const mins=clamp(h*60+m+(Number($('#taskMinutes').value)||40),0,1439);
      $('#taskEnd').value=`${String(Math.floor(mins/60)).padStart(2,'0')}:${String(mins%60).padStart(2,'0')}`;
    });
    $('#taskMinutes').addEventListener('change',()=>{
      const [h,m]=$('#taskStart').value.split(':').map(Number);const mins=clamp(h*60+m+(Number($('#taskMinutes').value)||40),0,1439);
      $('#taskEnd').value=`${String(Math.floor(mins/60)).padStart(2,'0')}:${String(mins%60).padStart(2,'0')}`;
    });
    $('#taskForm').addEventListener('submit',event=>{
      event.preventDefault();const {task,date}=taskFromForm();if(!task.title){showToast('請先輸入任務名稱');return;}
      const arr=getTasks(date);const index=arr.findIndex(t=>t.id===task.id);if(index>=0)arr[index]=task;else arr.push(task);
      save();$('#taskDialog').close();renderAll();if(date!==localDate()){selectedDate=date;calendarCursor=parseDate(date);renderCalendar();showPage('calendar');}showToast(index>=0?'任務已更新':'任務已新增');
    });
    $('#timerStart').addEventListener('click',()=>{
      if(state.timer.running){pauseTimer();showToast('計時已暫停');}
      else{
        const date=state.timer.date||localDate();let task=getTasks(date).find(t=>t.id===state.timer.taskId);
        if(!task){task=getTasks(localDate()).find(t=>!t.done&&!t.skipped&&isStudyTask(t));if(!task){showToast('先新增一項學習任務吧');return;}state.timer.taskId=task.id;state.timer.date=localDate();}
        if(state.timer.remainingSeconds<=0)state.timer.remainingSeconds=state.timer.targetSeconds;
        state.timer.running=true;state.timer.lastTickAt=Date.now();showToast('專注開始，慢慢進入狀態');
      }
      save();renderAll();
    });
    $('#timerReset').addEventListener('click',()=>{if(state.timer.running)pauseTimer();state.timer.remainingSeconds=state.timer.targetSeconds;state.timer.running=false;state.timer.lastTickAt=null;save();renderTimer();showToast('計時器已重設');});
    $$('.timer-presets button').forEach(btn=>btn.addEventListener('click',()=>{if(state.timer.running)pauseTimer();state.timer.targetSeconds=Number(btn.dataset.minutes)*60;state.timer.remainingSeconds=state.timer.targetSeconds;state.timer.running=false;state.timer.lastTickAt=null;save();renderTimer();}));
    $('#copyYesterday').addEventListener('click',()=>copyDay(addDays(localDate(),-1),localDate()));
    $('#copySelectedDay').addEventListener('click',()=>{
      const target=prompt('要複製到哪一天？請輸入 YYYY-MM-DD',addDays(selectedDate,1));
      if(target&&/^\d{4}-\d{2}-\d{2}$/.test(target)&&!Number.isNaN(parseDate(target).getTime()))copyDay(selectedDate,target);
      else if(target)showToast('日期格式請使用 YYYY-MM-DD');
    });
    $('#restoreDay').addEventListener('click',()=>restoreDay(selectedDate));
    $('#addLeisureBtn').addEventListener('click',()=>openTaskDialog({title:'自由休閒時間',kind:'leisure',start:'21:30',end:'22:00',minutes:30,optional:true,subject:''},localDate()));
    $('#prevMonth').addEventListener('click',()=>{calendarCursor.setMonth(calendarCursor.getMonth()-1);renderCalendar();});
    $('#nextMonth').addEventListener('click',()=>{calendarCursor.setMonth(calendarCursor.getMonth()+1);renderCalendar();});
    $('#addSubjectBtn').addEventListener('click',()=>{$('#subjectForm').reset();$('#subjectDialog').showModal();});
    $('#subjectForm').addEventListener('submit',event=>{
      event.preventDefault();const name=$('#newSubjectName').value.trim();if(!name)return;
      if(state.subjects.some(s=>s.name.toLowerCase()===name.toLowerCase())){showToast('這個科目已經存在了');return;}
      const s={id:makeId(),name,topics:$('#newSubjectSyllabus').value.split(/[\n,，、]/).map(x=>x.trim()).filter(Boolean),completedTopics:[],records:[]};state.subjects.push(s);selectedSubjectId=s.id;save();$('#subjectDialog').close();renderAll();showPage('subjects');showToast('新科目建立完成');
    });
    $('#subjectDetail').addEventListener('click',event=>{if(event.target.closest('#addRecordBtn'))openRecordDialog(selectedSubjectId);});
    $('#subjectDetail').addEventListener('change',event=>{
      const input=event.target.closest('[data-topic-index]');if(!input)return;const s=getSubject(selectedSubjectId);if(!s)return;
      s.completedTopics=s.completedTopics||[];const index=Number(input.dataset.topicIndex);
      s.completedTopics=input.checked?[...new Set([...s.completedTopics,index])]:s.completedTopics.filter(i=>i!==index);save();renderAll();
    });
    $('#recordForm').addEventListener('submit',event=>{
      event.preventDefault();const s=getSubject($('#recordSubject').value);if(!s)return;
      const record={id:$('#recordId').value||makeId(),title:$('#recordTitle').value.trim(),type:$('#recordType').value,date:$('#recordDate').value,minutes:clamp(Number($('#recordMinutes').value)||0,0,1440),content:$('#recordContent').value.trim(),mistakes:$('#recordMistakes').value.trim(),accuracy:$('#recordAccuracy').value===''?'':clamp(Number($('#recordAccuracy').value),0,100)};
      s.records=s.records||[];const idx=s.records.findIndex(r=>r.id===record.id);if(idx>=0)s.records[idx]=record;else s.records.push(record);save();$('#recordDialog').close();renderAll();showToast(idx>=0?'學習紀錄已更新':'學習紀錄已新增');
    });
    $('#petEncourage').addEventListener('click',()=>{
      const words=['你已經走到這裡了，今天的努力不會白費','累了就休息一下，我會在這裡等你','不用一次做到全部，先完成眼前這件事就好','把今天的自己照顧好，也是很重要的進度','慢慢累積的星星，也會照亮很遠的路'];
      const word=words[Math.floor(Math.random()*words.length)];$('#petMainMessage').textContent=`「${word}」`;showToast('大耳狗送來一份鼓勵');
    });
    $('#saveSettings').addEventListener('click',()=>{
      state.settings.nickname=$('#nicknameInput').value.trim()||'學習旅人';
      const one=$('#examDate1').value,two=$('#examDate2').value;
      if(!one||!two||two<one){showToast('請確認兩個考試日期，第二天需晚於第一天');return;}
      state.settings.examDates=[one,two];save();renderAll();showToast('個人設定已儲存');
    });
    $('#exportData').addEventListener('click',exportData);
    $('#exportStatsBtn').addEventListener('click',exportData);
    $('#importData').addEventListener('change',async event=>{
      const file=event.target.files?.[0];if(!file)return;
      try{
        const imported=JSON.parse(await file.text());
        if(!imported||!Array.isArray(imported.subjects)||!imported.tasks||!imported.settings)throw new Error('invalid');
        if(!confirm('匯入會以備份內容覆蓋目前資料，確定繼續嗎？'))return;
        state={...freshState(),...imported,timer:{...freshState().timer,...(imported.timer||{}),running:false,lastTickAt:null}};selectedSubjectId=state.subjects[0]?.id;selectedDate=localDate();calendarCursor=parseDate(selectedDate);save();renderAll();showToast('資料匯入完成');
      }catch(err){showToast('檔案格式不正確，無法匯入');}
      finally{event.target.value='';}
    });
    $('#clearAllData').addEventListener('click',()=>{
      if(!confirm('確定清除這個瀏覽器中的所有學習任務、紀錄與星星嗎？此操作無法復原，建議先匯出備份'))return;
      localStorage.removeItem(STORAGE_KEY);state=freshState();selectedDate=localDate();calendarCursor=parseDate(selectedDate);selectedSubjectId=state.subjects[0].id;save();renderAll();showToast('本機資料已清除');
    });
  }

  function initPWA() {
    if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){
      navigator.serviceWorker.register('./sw.js').then(()=>{
        $('#offlineSetting').textContent='已啟用離線快取';
        $('#connectionStatus').innerHTML='<i></i> 已啟用本機儲存';
      }).catch(()=>{$('#offlineSetting').textContent='註冊失敗，請重新部署';});
    }
    window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;$('#installBtn').hidden=false;});
    $('#installBtn').addEventListener('click',async()=>{
      if(!deferredInstallPrompt){showToast('可使用瀏覽器選單中的「加入主畫面」安裝');return;}
      deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$('#installBtn').hidden=true;
    });
    window.addEventListener('appinstalled',()=>showToast('雲朵自習室已安裝完成'));
    window.addEventListener('online',()=>{$('#connectionStatus').innerHTML='<i></i> 已連線 · 資料保存在本機';});
    window.addEventListener('offline',()=>{$('#connectionStatus').innerHTML='<i style="background:#e7b4bf"></i> 離線使用中';});
  }

  function init() {
    bindEvents();renderAll();initPWA();
    setInterval(tickTimer,1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){
      if(state.timer.running){const now=Date.now();const delta=Math.max(0,Math.floor((now-(state.timer.lastTickAt||now))/1000));const t=getTasks(state.timer.date||localDate()).find(t=>t.id===state.timer.taskId);if(t&&isStudyTask(t))t.seconds=(t.seconds||0)+delta;state.timer.remainingSeconds=Math.max(0,state.timer.remainingSeconds-delta);state.timer.lastTickAt=now;if(state.timer.remainingSeconds===0)state.timer.running=false;save();}
      renderAll();
    }});
    window.addEventListener('beforeunload',()=>{if(state.timer.running)pauseTimer();});
  }

  init();
})();
