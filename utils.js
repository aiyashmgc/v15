// ===== utils.js (shared) =====

// UUID v4 generator
function generateUUID(){
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c=>{
    const r = Math.random()*16|0, v = c==='x'? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

// Debounce
function debounce(fn, wait){
  let t; return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}

// Date helpers (dd/mm/yyyy)
function parseDateDMY(str){
  if(!str) return null;
  const [dd,mm,yyyy] = str.split('/').map(n=>parseInt(n,10));
  if(!dd||!mm||!yyyy) return null;
  return new Date(yyyy, mm-1, dd);
}
function formatDateDMY(date){
  if(!(date instanceof Date)) return '';
  const dd = String(date.getDate()).padStart(2,'0');
  const mm = String(date.getMonth()+1).padStart(2,'0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function toISODate(dmy){
  const d = parseDateDMY(dmy);
  if(!d) return '';
  const tzless = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  return tzless.toISOString().slice(0,10);
}
function fromISODate(iso){
  if(!iso) return '';
  const d = new Date(iso);
  return formatDateDMY(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
}
function monthLabel(date){
  return date.toLocaleString(undefined, { month:'long', year:'numeric' });
}

// diff days inclusive
function diffDays(a,b){
  const A = Date.UTC(a.getFullYear(),a.getMonth(),a.getDate());
  const B = Date.UTC(b.getFullYear(),b.getMonth(),b.getDate());
  return Math.floor((B-A)/(1000*60*60*24));
}

function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }

// Download page as image
function downloadPageAsImage(filename='download.png'){
  html2canvas(document.body, { scrollY: -window.scrollY }).then(canvas=>{
    canvas.toBlob(blob=>{
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}

// Build month span segments across a range (minDate, totalDays)
function buildMonthSegments(minDate, totalDays){
  const segments = [];
  let startIdx = 0;
  let startMonth = addDays(minDate, 0);
  for(let i=0; i<totalDays; i++){
    const d = addDays(minDate, i);
    if(i===0){ startMonth = d; }
    const next = addDays(minDate, i+1);
    const changed = next.getMonth() !== d.getMonth() || i===totalDays-1;
    if(changed){
      const endIdx = (i===totalDays-1) ? i : i; // inclusive end for current month
      const len = endIdx - startIdx + 1;
      const label = monthLabel(startMonth);
      segments.push({ start:startIdx, len, label });
      startIdx = i+1;
      startMonth = next;
    }
  }
  return segments;
}

// Compute a CSS linear-gradient that splits a cell evenly by the given colors
function splitGradient(colors){
  if(!colors || colors.length===0) return 'transparent';
  if(colors.length===1) return colors[0];
  const step = 100 / colors.length;
  const separators = [];
  // add tiny separator lines for visibility
  for(let i=1; i<colors.length; i++){
    const pos = (step*i);
    separators.push(`#ffffff22 ${pos-0.3}%, #ffffff22 ${pos+0.3}%`);
  }
  const stops = colors.map((c, i)=>{
    const a = (step*i).toFixed(2);
    const b = (step*(i+1)).toFixed(2);
    return `${c} ${a}%, ${c} ${b}%`;
  }).join(', ');
  const sep = separators.join(', ');
  return `linear-gradient(to right, ${stops}${sep ? ', ' + sep : ''})`;
}

// ===== Modal helpers =====
function ensureTaskModal(){
  let root = document.getElementById('task-modal-root');
  if(!root){
    root = document.createElement('div');
    root.id = 'task-modal-root';
    document.body.appendChild(root);
  }
  return root;
}

function openTaskModal(title, dateObj, rows){
  const root = ensureTaskModal();
  root.innerHTML = '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = 'modal';

  const h = document.createElement('header');
  const h3 = document.createElement('h3');
  const fmt = dateObj.toLocaleDateString(undefined,{weekday:'short', day:'2-digit', month:'short', year:'numeric'});
  h3.textContent = `${title} — ${fmt}`;
  const x = document.createElement('button'); x.className='close-btn'; x.innerHTML='&times;';
  x.onclick = ()=> root.innerHTML='';
  h.appendChild(h3); h.appendChild(x);

  const content = document.createElement('div'); content.className='content';
  if(!rows || rows.length===0){
    const p = document.createElement('p'); p.textContent = 'No tasks on this date.'; content.appendChild(p);
  }else{
    const table = document.createElement('table');
    table.innerHTML = '<thead><tr><th>Project</th><th>Area</th><th>Team</th><th>Notes</th><th>Start</th><th>End</th></tr></thead><tbody></tbody>';
    const tb = table.querySelector('tbody');
    rows.forEach(r=>{
      const tr = document.createElement('tr');
      const tdP = document.createElement('td'); tdP.textContent = r.project || '';
      const tdA = document.createElement('td'); tdA.textContent = r.area || '';
      const tdT = document.createElement('td'); tdT.textContent = r.team || '';
      const tdN = document.createElement('td'); tdN.textContent = r.notes || '';
      const tdS = document.createElement('td'); tdS.textContent = r.start || '';
      const tdE = document.createElement('td'); tdE.textContent = r.end || '';
      tr.appendChild(tdP); tr.appendChild(tdA); tr.appendChild(tdT); tr.appendChild(tdN); tr.appendChild(tdS); tr.appendChild(tdE);
      tb.appendChild(tr);
    });
    content.appendChild(table);
  }

  modal.appendChild(h); modal.appendChild(content);
  backdrop.appendChild(modal);
  root.appendChild(backdrop);

  const close = ()=>{ root.innerHTML=''; document.removeEventListener('keydown', onKey); };
  backdrop.addEventListener('click', (e)=>{ if(e.target===backdrop) close(); });
  function onKey(e){ if(e.key==='Escape') close(); }
  document.addEventListener('keydown', onKey);
}
