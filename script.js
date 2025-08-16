// ===== script.js (planner + dashboard bootstrap) =====
(function(){
  const STORAGE_KEY = 'mgcp_projects_v3';
  const TEAMS_KEY = 'mgcp_teams_v3';

  // Default teams
  let teams = [
    { id:'gypsum', name:'Gypsum Team', color:getCSS('--team-gypsum') || '#1abc9c' },
    { id:'paint', name:'Gypsum Paint Team', color:getCSS('--team-paint') || '#f39c12' },
    { id:'wiring', name:'Wiring Team', color:getCSS('--team-wiring') || '#9b59b6' },
    { id:'ac', name:'AC Team', color:getCSS('--team-ac') || '#3498db' },
    { id:'plumbing', name:'Plumbing Team', color:getCSS('--team-plumbing') || '#e67e22' },
    { id:'other', name:'Other', color:getCSS('--team-other') || '#7f8c8d' },
  ];
  let projects = [];

  function getCSS(varName){
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  function loadAll(){
    try{
      const p = localStorage.getItem(STORAGE_KEY);
      projects = p ? JSON.parse(p) : [];
    }catch{ projects = []; }
    try{
      const t = localStorage.getItem(TEAMS_KEY);
      if(t){ const parsed = JSON.parse(t); if(Array.isArray(parsed)) teams = parsed; }
    }catch{}
  }
  function saveAll(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    localStorage.setItem(TEAMS_KEY, JSON.stringify(teams));
  }

  // ===== Page Router =====
  document.addEventListener('DOMContentLoaded', ()=>{
    loadAll();
    const page = document.body.dataset.page;
    if(page==='planner') initPlanner();
    if(page==='dashboard') initDashboard();
  });

  // ===== Planner =====
  function initPlanner(){
    if(projects.length===0){
      // seed default
      projects.push({
        id: generateUUID(),
        name: 'Default Project',
        areas: [{
          id: generateUUID(),
          name: 'Area A',
          tasks: [{
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(new Date()),
            endDate: formatDateDMY(new Date()),
            notes: '',
            completed: false
          }]
        }]
      });
      saveAll();
    }

    const projectSelect = document.getElementById('project-select');
    const btnNewProject = document.getElementById('btn-new-project');
    const btnDeleteProject = document.getElementById('btn-delete-project');
    const areasContainer = document.getElementById('areas-container');
    const btnAddArea = document.getElementById('btn-add-area');
    const btnDownload = document.getElementById('btn-download');
    const btnGanttView = document.getElementById('btn-gantt-view');
    const btnLegendView = document.getElementById('btn-legend-view');
    const legendContainer = document.getElementById('legend-container');
    const teamLegendList = document.getElementById('team-legend-list');
    const btnAddTeam = document.getElementById('btn-add-team');
    const ganttPlanner = document.getElementById('gantt-planner');

    let currentProjectId = projects[0].id;
    let saveDebounced = debounce(saveAll, 400);

    function renderProjectSelect(){
      projectSelect.innerHTML='';
      projects.forEach(p=>{
        const opt = document.createElement('option');
        opt.value = p.id; opt.textContent = p.name;
        if(p.id===currentProjectId) opt.selected = true;
        projectSelect.appendChild(opt);
      });
    }

    function renderAreas(){
      areasContainer.innerHTML='';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project) return;

      project.areas.forEach(area=>{
        const areaDiv = document.createElement('div');
        areaDiv.className='area card';
        areaDiv.dataset.areaId = area.id;

        const h = document.createElement('div');
        h.className='area-header';
        const name = document.createElement('input');
        name.className='area-name';
        name.value = area.name;
        name.placeholder='Area name';
        name.addEventListener('input', ()=>{ area.name = name.value; saveDebounced(); renderPlannerGantt(); });

        const delBtn = document.createElement('button');
        delBtn.className='btn btn-danger';
        delBtn.textContent='Delete Area';
        delBtn.onclick = ()=>{
          if(confirm('Delete this area?')){
            const project = projects.find(p=>p.id===currentProjectId);
            project.areas = project.areas.filter(a=>a.id!==area.id);
            saveAll(); renderAreas(); renderPlannerGantt();
          }
        };

        h.appendChild(name); h.appendChild(delBtn);
        areaDiv.appendChild(h);

        const table = document.createElement('table');
        table.className='task-list';
        table.innerHTML = `
          <thead><tr>
            <th>Team</th><th>Start Date</th><th>End Date</th><th>Notes</th><th>Completed</th><th>Delete</th>
          </tr></thead>
          <tbody></tbody>`;
        const tbody = table.querySelector('tbody');

        area.tasks.forEach(task=> tbody.appendChild(buildTaskRow(area, task)) );

        areaDiv.appendChild(table);

        const addTask = document.createElement('button');
        addTask.className='btn btn-secondary';
        addTask.textContent='Add New Task';
        addTask.onclick = ()=>{
          const t = {
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(new Date()),
            endDate: formatDateDMY(new Date()),
            notes:'',
            completed:false
          };
          area.tasks.push(t); saveAll(); renderAreas(); renderPlannerGantt();
        };
        areaDiv.appendChild(addTask);

        areasContainer.appendChild(areaDiv);
      });
    }

    function buildTaskRow(area, task){
      const tr = document.createElement('tr');

      // Team select + custom
      const tdTeam = document.createElement('td');
      const sel = document.createElement('select');
      teams.forEach(tm=>{
        const o = document.createElement('option');
        o.value = tm.id; o.textContent = tm.name;
        if(task.team===tm.id) o.selected=true;
        sel.appendChild(o);
      });
      const custom = document.createElement('input');
      custom.type='text'; custom.placeholder='Enter custom team name'; custom.className='input';
      custom.style.display = (task.team==='other') ? 'block' : 'none';
      if(task.teamNameCustom) custom.value = task.teamNameCustom;

      sel.onchange = ()=>{
        task.team = sel.value;
        if(sel.value==='other'){ custom.style.display='block'; }
        else { custom.style.display='none'; task.teamNameCustom=''; }
        saveAll(); renderPlannerGantt();
      };
      custom.oninput = ()=>{ task.teamNameCustom = custom.value; saveDebounced(); renderPlannerGantt(); };

      tdTeam.appendChild(sel); tdTeam.appendChild(custom);
      tr.appendChild(tdTeam);

      // Dates
      const tdS = document.createElement('td');
      const iS = document.createElement('input'); iS.type='date'; iS.value = toISODate(task.startDate);
      iS.onchange = ()=>{ task.startDate = fromISODate(iS.value); saveDebounced(); renderPlannerGantt(); };
      tdS.appendChild(iS); tr.appendChild(tdS);

      const tdE = document.createElement('td');
      const iE = document.createElement('input'); iE.type='date'; iE.value = toISODate(task.endDate);
      iE.onchange = ()=>{ task.endDate = fromISODate(iE.value); saveDebounced(); renderPlannerGantt(); };
      tdE.appendChild(iE); tr.appendChild(tdE);

      // Notes
      const tdN = document.createElement('td');
      const iN = document.createElement('input'); iN.type='text'; iN.value = task.notes || ''; iN.placeholder='Optional notes';
      iN.oninput = ()=>{ task.notes = iN.value; saveDebounced(); };
      tdN.appendChild(iN); tr.appendChild(tdN);

      // Completed
      const tdC = document.createElement('td');
      const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = !!task.completed;
      chk.onchange = ()=>{ task.completed = chk.checked; saveDebounced(); };
      tdC.appendChild(chk); tr.appendChild(tdC);

      // Delete
      const tdD = document.createElement('td');
      const del = document.createElement('button'); del.className='btn btn-danger delete-task'; del.textContent='Delete';
      del.onclick = ()=>{
        if(confirm('Delete this task?')){
          area.tasks = area.tasks.filter(t=>t.id!==task.id);
          saveAll(); renderAreas(); renderPlannerGantt();
        }
      };
      tdD.appendChild(del); tr.appendChild(tdD);

      return tr;
    }

    function renderLegend(){
      teamLegendList.innerHTML='';
      teams.forEach(tm=>{
        const li = document.createElement('li');
        const color = document.createElement('input'); color.type='color'; color.value = tm.color;
        color.oninput = ()=>{ tm.color = color.value; saveAll(); renderPlannerGantt(); };
        const name = document.createElement('input'); name.type='text'; name.value = tm.name;
        name.oninput = ()=>{ tm.name = name.value; saveDebounced(); };
        const del = document.createElement('button'); del.className='btn btn-danger'; del.textContent='Delete';
        del.disabled = (tm.id==='gypsum' || tm.id==='paint' || tm.id==='other');
        del.title = del.disabled ? 'Default team cannot be deleted' : 'Delete team';
        del.onclick = ()=>{
          if(confirm('Delete this team? Tasks using it will switch to Other.')){
            teams = teams.filter(t=>t.id!==tm.id);
            projects.forEach(p=>p.areas.forEach(a=>a.tasks.forEach(t=>{ if(t.team===tm.id) t.team='other'; })));
            saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
          }
        };
        li.appendChild(color); li.appendChild(name); li.appendChild(del);
        teamLegendList.appendChild(li);
      });
    }

    function renderPlannerGantt(){
      ganttPlanner.innerHTML = '<h2 class="gantt-section-title">Project Timeline (by Team)</h2>';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project){ return; }

      const allTasks = [];
      project.areas.forEach(a=> a.tasks.forEach(t=> allTasks.push({...t, areaName:a.name})) );
      if(allTasks.length===0){ ganttPlanner.appendChild(document.createTextNode('No tasks yet.')); return; }

      // Determine time window: earliest start to latest end
      const starts = allTasks.map(t=>parseDateDMY(t.startDate)).filter(Boolean);
      const ends = allTasks.map(t=>parseDateDMY(t.endDate)).filter(Boolean);
      const minDate = new Date(Math.min(...starts));
      const maxDate = new Date(Math.max(...ends));
      const totalDays = diffDays(minDate, maxDate) + 1;

      // Root viewport + grid
      const viewport = document.createElement('div'); viewport.className='gantt-viewport';
      const monthsRow = document.createElement('div'); monthsRow.className='gantt-months gantt-grid';
      monthsRow.style.setProperty('--total-days', totalDays);
      const labelSpacer = document.createElement('div'); labelSpacer.className='label-cell'; labelSpacer.textContent='Team';
      monthsRow.appendChild(labelSpacer);
      buildMonthSegments(minDate, totalDays).forEach(seg=>{
        const cell = document.createElement('div');
        cell.className='month-cell';
        const startLine = 2 + seg.start;
        cell.style.gridColumn = `${startLine} / span ${seg.len}`;
        cell.textContent = seg.label;
        monthsRow.appendChild(cell);
      });

      const daysRow = document.createElement('div'); daysRow.className='gantt-days gantt-grid';
      daysRow.style.setProperty('--total-days', totalDays);
      const label2 = document.createElement('div'); label2.className='label-cell'; label2.textContent='';
      daysRow.appendChild(label2);
      for(let i=0;i<totalDays;i++){
        const d = addDays(minDate, i);
        const day = document.createElement('div'); day.className='day-cell'; day.textContent = d.getDate();
        day.style.gridColumn = `${2+i} / span 1`;
        // Click to open modal for this date (current project scope)
        day.onclick = ()=>{
          const rows = [];
          project.areas.forEach(a=> a.tasks.forEach(t=>{
            const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate);
            if(s && e && s<=d && d<=e){
              rows.push({
                project: project.name,
                area: a.name,
                team: resolveTeamName(t),
                notes: t.notes || '',
                start: t.startDate,
                end: t.endDate
              });
            }
          }));
          openTaskModal('Tasks on', d, rows);
        };
        daysRow.appendChild(day);
      }

      // Group by team id/custom (normalized)
      const byTeam = new Map();
      allTasks.forEach(t=>{
        const key = (t.team==='other' && t.teamNameCustom) ? 'other:' + t.teamNameCustom.toLowerCase() : t.team;
        if(!byTeam.has(key)) byTeam.set(key, []);
        byTeam.get(key).push(t);
      });

      const rowsFrag = document.createDocumentFragment();
      byTeam.forEach((tasks, key)=>{
        const row = document.createElement('div'); row.className='gantt-row';
        row.style.setProperty('--total-days', totalDays);

        const label = document.createElement('div'); label.className='label-cell';
        label.textContent = getTeamNameFromKey(key);
        row.appendChild(label);

        const canvas = document.createElement('div'); canvas.className='day-canvas';
        for(let i=0;i<totalDays;i++){
          const d = addDays(minDate, i);
          const covering = tasks.filter(t=>{
            const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate);
            return s && e && s<=d && d<=e;
          });
          const bg = document.createElement('div'); bg.className='day-bg';
          // same-team overlaps use same color; add tiny highlighted separators
          const base = getTeamColorFromKey(key);
          if(covering.length>0){
            const cols = Array(covering.length).fill(base);
            bg.style.background = splitGradient(cols);
          }
          canvas.appendChild(bg);
        }

        // Task labels displaying initials only (no month)
        tasks.forEach(t=>{
          const s = parseDateDMY(t.startDate), e = parseDateDMY(t.endDate);
          if(!s || !e) return;
          const left = diffDays(minDate, s);
          const dur = diffDays(s, e) + 1;
          const labelEl = document.createElement('div'); labelEl.className='task-label';
          labelEl.style.left = `calc(${left} * var(--day-width))`;
          labelEl.style.width = `calc(${dur} * var(--day-width))`;
          const initials = (t.areaName||'').split(/\s+/).map(w=>w[0]).join('').toUpperCase() || 'A';
          labelEl.textContent = initials;
          labelEl.title = `${getTeamNameFromKey(key)} • ${t.areaName}\n${t.startDate} - ${t.endDate}` + (t.notes? `\n${t.notes}`:'');
          canvas.appendChild(labelEl);
        });

        row.appendChild(canvas);
        rowsFrag.appendChild(row);
      });

      viewport.appendChild(monthsRow);
      viewport.appendChild(daysRow);
      viewport.appendChild(rowsFrag);

      ganttPlanner.appendChild(viewport);
    }

    function resolveTeamName(t){
      if(t.team==='other' && t.teamNameCustom) return t.teamNameCustom;
      const f = teams.find(x=>x.id===t.team);
      return f ? f.name : t.team;
    }
    function getTeamNameFromKey(key){
      if(key.startsWith('other:')) return key.replace('other:','');
      const t = teams.find(x=>x.id===key);
      return t ? t.name : key;
    }
    function getTeamColorFromKey(key){
      if(key.startsWith('other:')) return teams.find(x=>x.id==='other')?.color || '#777';
      const t = teams.find(x=>x.id===key);
      return t ? t.color : '#777';
    }

    // Events
    btnNewProject.onclick = ()=>{
      const name = prompt('New project name?'); if(!name) return;
      const p = { id:generateUUID(), name:name.trim(), areas:[] };
      projects.push(p); currentProjectId = p.id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
    };
    btnDeleteProject.onclick = ()=>{
      if(!confirm('Delete current project?')) return;
      projects = projects.filter(p=>p.id!==currentProjectId);
      if(projects.length===0){
        projects.push({ id:generateUUID(), name:'Default Project', areas:[] });
      }
      currentProjectId = projects[0].id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
    };
    projectSelect.onchange = (e)=>{ currentProjectId = e.target.value; renderAreas(); renderPlannerGantt(); };
    btnAddArea.onclick = ()=>{
      const p = projects.find(x=>x.id===currentProjectId); if(!p) return;
      const nm = prompt('Area name?'); if(!nm) return;
      p.areas.push({ id:generateUUID(), name:nm.trim(), tasks:[] }); saveAll(); renderAreas(); renderPlannerGantt();
    };
    btnDownload.onclick = ()=> downloadPageAsImage('Planner.png');
    btnGanttView.onclick = ()=>{ document.getElementById('legend-container').classList.add('hidden'); btnLegendView.classList.remove('active'); btnGanttView.classList.add('active'); document.getElementById('areas-container').style.display='block'; document.getElementById('btn-add-area').style.display='inline-block'; document.getElementById('gantt-planner').style.display='block'; };
    btnLegendView.onclick = ()=>{ document.getElementById('legend-container').classList.remove('hidden'); btnGanttView.classList.remove('active'); btnLegendView.classList.add('active'); document.getElementById('areas-container').style.display='none'; document.getElementById('btn-add-area').style.display='none'; document.getElementById('gantt-planner').style.display='none'; };

    btnAddTeam.onclick = ()=>{
      const nm = prompt('New team name?'); if(!nm) return;
      const id = nm.toLowerCase().replace(/\s+/g,'-');
      if(teams.some(t=>t.id===id)){ alert('Team id already exists'); return; }
      const color = randomColor();
      teams.push({id, name:nm.trim(), color}); saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
    };

    function randomColor(){
      const letters='0123456789ABCDEF'; let c='#'; for(let i=0;i<6;i++){ c+=letters[Math.floor(Math.random()*16)]; } return c;
    }

    // initial render
    renderProjectSelect(); renderAreas(); renderLegend(); renderPlannerGantt();
  }

  // ===== Dashboard (per-team gypsum/paint charts) =====
  function initDashboard(){
    const container = document.getElementById('dashboard-container');
    const btnDownload = document.getElementById('btn-download-dashboard');
    if(!container) return;

    btnDownload.onclick = ()=> downloadPageAsImage('Dashboard.png');

    // group tasks for any team whose name (or custom name) includes gypsum or paint
    const perTeam = new Map(); // key -> {title, tasks:[]}
    projects.forEach(p=>{
      p.areas?.forEach(a=>{
        a.tasks?.forEach(t=>{
          const teamText = (t.team==='other' && t.teamNameCustom) ? t.teamNameCustom : (getTeamName(t.team) || '');
          const nameNorm = (teamText||'').toLowerCase();
          if(nameNorm.includes('gypsum') || nameNorm.includes('paint')){
            const key = nameNorm; // group by team text (case-insensitive)
            if(!perTeam.has(key)) perTeam.set(key, { title: teamText, tasks: [] });
            perTeam.get(key).tasks.push({...t, areaName:a.name, projectName:p.name, projectId:p.id});
          }
        });
      });
    });

    // palette per project (distinct across dashboard)
    const palette = ['#11b883','#2aa0ff','#a36bff','#f39c12','#e74c3c','#27ae60','#16a085','#8e44ad','#c0392b','#2c3e50'];
    const projectPalette = {};
    projects.forEach((p,i)=> projectPalette[p.id] = palette[i%palette.length]);

    const groups = Array.from(perTeam.values());
    groups.forEach(group=>{
      if(group.tasks.length===0) return;

      // compute window
      const dates = [];
      group.tasks.forEach(t=>{ const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate); if(s) dates.push(s); if(e) dates.push(e); });
      const min = new Date(Math.min.apply(null, dates));
      const max = new Date(Math.max.apply(null, dates));
      const totalDays = diffDays(min, max) + 1;
      if(!isFinite(totalDays) || totalDays<=0) return;

      const section = document.createElement('section'); section.className='team-calendar';
      const h2 = document.createElement('h2'); h2.textContent = group.title; section.appendChild(h2);

      const viewport = document.createElement('div'); viewport.className='timeline-viewport';
      const monthsRow = document.createElement('div'); monthsRow.className='timeline-months timeline-grid';
      monthsRow.style.setProperty('--total-days', totalDays);
      const labelSpacer = document.createElement('div'); labelSpacer.className='label-cell'; labelSpacer.textContent='Date';
      monthsRow.appendChild(labelSpacer);
      buildMonthSegments(min, totalDays).forEach(seg=>{
        const cell = document.createElement('div'); cell.className='month-cell'; cell.textContent = seg.label;
        const startLine = 2 + seg.start;
        cell.style.gridColumn = `${startLine} / span ${seg.len}`;
        monthsRow.appendChild(cell);
      });

      const daysRow = document.createElement('div'); daysRow.className='timeline-days timeline-grid';
      daysRow.style.setProperty('--total-days', totalDays);
      const label2 = document.createElement('div'); label2.className='label-cell'; label2.textContent='';
      daysRow.appendChild(label2);
      for(let i=0;i<totalDays;i++){
        const d = addDays(min, i);
        const day = document.createElement('div'); day.className='day-cell'; day.textContent = d.getDate();
        day.style.gridColumn = `${2+i} / span 1`;
        day.onclick = ()=>{
          const rows = [];
          group.tasks.forEach(t=>{
            const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate);
            if(s && e && s<=d && d<=e){
              rows.push({
                project: t.projectName,
                area: t.areaName,
                team: group.title,
                notes: t.notes || '',
                start: t.startDate,
                end: t.endDate
              });
            }
          });
          openTaskModal(group.title + ' — Tasks on', d, rows);
        };
        daysRow.appendChild(day);
      }

      const row = document.createElement('div'); row.className='timeline-row';
      row.style.setProperty('--total-days', totalDays);
      const label = document.createElement('div'); label.className='label-cell'; label.textContent = group.title;
      row.appendChild(label);

      const canvas = document.createElement('div'); canvas.className='day-canvas';
      // For each day, split by project colors
      for(let i=0;i<totalDays;i++){
        const d = addDays(min, i);
        const covering = group.tasks.filter(t=>{
          const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate);
          return s && e && s<=d && d<=e;
        });
        const bg = document.createElement('div'); bg.className='day-bg';
        if(covering.length>0){
          const cols = covering.map(t=> projectPalette[t.projectId] || '#666');
          bg.style.background = splitGradient(cols);
        }
        canvas.appendChild(bg);
      }
      // Optional labels per task (initials only)
      group.tasks.forEach(t=>{
        const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate); if(!s||!e) return;
        const left = diffDays(min, s);
        const dur = diffDays(s, e) + 1;
        const labelEl = document.createElement('div'); labelEl.className='task-label';
        labelEl.style.left = `calc(${left} * var(--day-width))`;
        labelEl.style.width = `calc(${dur} * var(--day-width))`;
        const initials = (t.areaName||'').split(/\s+/).map(w=>w[0]).join('').toUpperCase() || 'A';
        labelEl.textContent = initials;
        labelEl.title = `${t.projectName} • ${t.areaName}\n${t.startDate} - ${t.endDate}` + (t.notes? `\n${t.notes}`:'');
        canvas.appendChild(labelEl);
      });

      row.appendChild(canvas);
      viewport.appendChild(monthsRow);
      viewport.appendChild(daysRow);
      viewport.appendChild(row);
      section.appendChild(viewport);
      container.appendChild(section);
    });

    if(container.children.length===0){
      const empty = document.createElement('p'); empty.textContent='No gypsum or paint tasks found.'; container.appendChild(empty);
    }

    function getTeamName(id){
      const t = teams.find(x=>x.id===id);
      return t ? t.name : id;
    }
  }

})();