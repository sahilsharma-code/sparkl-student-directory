/* SparkL Student Directory — standalone simulated-data prototype. */
'use strict';

const app = document.getElementById('app');
const sessionArea = document.getElementById('session-area');
let students = [];
const filterState = { query: '', centre: '', view: 'cards' };
let signedIn = sessionStorage.getItem('sparklDemoSignedIn') === 'true';

/* ---------- helpers ---------- */
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function route() { return location.hash || '#/'; }
function highlight(text, query) {
  const t = String(text ?? ''); if (!query) return escapeHtml(t);
  const i = t.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  if (i < 0) return escapeHtml(t);
  return escapeHtml(t.slice(0, i)) + '<mark>' + escapeHtml(t.slice(i, i + query.length)) + '</mark>' + escapeHtml(t.slice(i + query.length));
}
function initials(name) { const m = name.match(/Student\s+(\w)/i); return (m ? m[1] : name[0]).toUpperCase(); }
function gradientFor(uid) {
  let h = 0; for (const c of uid) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg,hsl(${h},80%,55%),hsl(${(h + 60) % 360},85%,60%))`;
}
function countUp(el, to) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
  const start = performance.now(), from = Number(el.textContent) || 0;
  (function tick(now) { const p = Math.min((now - start) / 700, 1); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); })(start);
}
function latestYear(student) { return student.academic_records.map(r => r.academic_year).sort().at(-1) || 'NOT ENTERED'; }

/* ---------- added students (kept in this browser session only) ---------- */
function loadExtras() { try { return JSON.parse(sessionStorage.getItem('sparklExtraStudents') || '[]'); } catch (e) { return []; } }
function saveExtras() { try { sessionStorage.setItem('sparklExtraStudents', JSON.stringify(students.filter(s => s.added))); } catch (e) {} }
function nextUid() { const n = students.map(s => Number((s.student_uid.match(/(\d+)$/) || [0, 0])[1])).reduce((a, b) => Math.max(a, b), 0) + 1; return 'SPK-SIM-' + String(n).padStart(3, '0'); }
function nextCentreId() { const n = students.map(s => Number((s.centre_id.match(/(\d+)$/) || [0, 0])[1])).reduce((a, b) => Math.max(a, b), 0) + 1; return 'CTR-SIM-' + String(n).padStart(2, '0'); }
function openAddForm() {
  const centres = [...centreMap().entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  const dlg = document.createElement('div'); dlg.className = 'modal';
  dlg.innerHTML = `<form class="modal-card" id="add-form"><h2>Add <span class="grad">student</span></h2><p class="status" style="margin:-8px 0 16px">Simulated record. Stays in this browser session only.</p>
    <div class="field"><label for="f-name">Student name *</label><input id="f-name" required maxlength="60" placeholder="e.g. Student E (Simulated)" autocomplete="off"></div>
    <div class="field" style="margin-top:12px"><label for="f-centre">Centre *</label><select id="f-centre">${centres.map(([id, c]) => `<option value="${escapeHtml(id)}">${escapeHtml(c.name)}</option>`).join('')}<option value="__new">+ New centre…</option></select></div>
    <div class="field" id="f-newwrap" style="margin-top:12px;display:none"><label for="f-newcentre">New centre name *</label><input id="f-newcentre" maxlength="60" placeholder="e.g. Centre D (Fictional)" autocomplete="off"></div>
    <div class="field" style="margin-top:12px"><label for="f-grade">School grade (optional)</label><input id="f-grade" maxlength="30" placeholder="e.g. Std 5 (Simulated)" autocomplete="off"></div>
    <p class="status" id="f-err" style="color:#fda4af;min-height:18px;margin:12px 0 0"></p>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px"><button type="button" class="button secondary" id="f-cancel">Cancel</button><button class="button" type="submit">Add student</button></div></form>`;
  document.body.appendChild(dlg);
  const close = () => dlg.remove();
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.querySelector('#f-cancel').addEventListener('click', close);
  const sel = dlg.querySelector('#f-centre');
  sel.addEventListener('change', () => { dlg.querySelector('#f-newwrap').style.display = sel.value === '__new' ? '' : 'none'; });
  dlg.querySelector('#f-name').focus();
  dlg.querySelector('#add-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = dlg.querySelector('#f-name').value.trim(), err = dlg.querySelector('#f-err');
    let centreId = sel.value, centreName;
    if (!name) { err.textContent = 'Please enter a name.'; return; }
    if (centreId === '__new') {
      centreName = dlg.querySelector('#f-newcentre').value.trim();
      if (!centreName) { err.textContent = 'Please enter the new centre name.'; return; }
      const existing = [...centreMap().entries()].find(([, c]) => c.name.toLocaleLowerCase() === centreName.toLocaleLowerCase());
      centreId = existing ? existing[0] : nextCentreId(); if (existing) centreName = existing[1].name;
    } else centreName = centreMap().get(centreId).name;
    students.push({ student_uid: nextUid(), student_name: name, centre_id: centreId, centre_name: centreName, school_grade: dlg.querySelector('#f-grade').value.trim() || null, academic_records: [], added: true });
    saveExtras(); close(); filterState.query = ''; filterState.centre = ''; renderDirectory();
  });
}

/* ---------- data ---------- */
async function loadStudents() {
  try {
    const response = await fetch('data/students.json');
    if (!response.ok) throw new Error('Could not load sample records.');
    const data = await response.json();
    if (!Array.isArray(data.students)) throw new Error('Sample records have an invalid format.');
    students = data.students.concat(loadExtras());
    renderRoute();
  } catch (error) {
    app.innerHTML = `<section class="empty"><span class="ico">⚠️</span><h2>Records could not be loaded</h2><p>${escapeHtml(error.message)} If you opened this file directly, start the local server using the README instructions.</p></section>`;
  }
}

/* ---------- session / routing ---------- */
function renderSession() {
  sessionArea.innerHTML = signedIn ? '<span class="status">● Signed in: demo staff</span> <button class="button secondary" id="signout">Sign out</button>' : '';
  const signout = document.getElementById('signout');
  if (signout) signout.addEventListener('click', () => { signedIn = false; sessionStorage.removeItem('sparklDemoSignedIn'); location.hash = '#/'; renderRoute(); });
}
function renderRoute() {
  renderSession();
  if (!signedIn) { renderSignIn(); return; }
  const match = route().match(/^#\/student\/([^/]+)$/);
  if (match) renderProfile(decodeURIComponent(match[1])); else renderDirectory();
  window.scrollTo({ top: 0 });
}
function renderSignIn() {
  app.innerHTML = `<section class="signin"><p class="pill">DEMO ACCESS</p><h1 style="margin-top:18px">Student <span class="grad">directory</span></h1><h2 style="margin-top:14px">Sign in required</h2><p>Student records are visible to authorised SparkL staff only.<br>Demo only: no real login or password is used. Choose the simulated staff role.</p><button class="button" id="demo-signin">Sign in as demo staff member →</button></section>`;
  document.getElementById('demo-signin').addEventListener('click', () => { signedIn = true; sessionStorage.setItem('sparklDemoSignedIn', 'true'); location.hash = '#/'; renderRoute(); });
}

/* ---------- directory ---------- */
function centreMap() {
  const centres = new Map();
  students.forEach(s => { const c = centres.get(s.centre_id) || { name: s.centre_name, count: 0 }; c.count++; centres.set(s.centre_id, c); });
  return centres;
}
function renderDirectory() {
  const centres = centreMap();
  if (!centres.has(filterState.centre)) filterState.centre = '';
  const sorted = [...centres.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  app.innerHTML = `<span class="eyebrow">SPARKL · LEARNER DIRECTORY</span>
    <h1>Find any learner,<br><span class="grad">instantly.</span></h1>
    <p class="subtitle">Find a simulated learner by name or UID, or narrow the list by centre.</p>
    <section class="stats"><div class="stat"><b id="st-total">0</b><span>Students</span></div><div class="stat"><b id="st-centres">0</b><span>Centres</span></div><div class="stat"><b id="st-shown">0</b><span>Showing now</span></div></section>
    <section class="panel toolbar" aria-label="Directory search and filters">
      <div class="field"><label for="search">Search name or UID</label><input id="search" type="search" placeholder="e.g. Student A or SPK-SIM-001" autocomplete="off"><kbd>/</kbd></div>
      <div class="field"><label for="centre">Centre</label><select id="centre"><option value="">All centres</option>${sorted.map(([id, c]) => `<option value="${escapeHtml(id)}">${escapeHtml(c.name)} (${c.count})</option>`).join('')}</select></div>
      <button class="button secondary" id="clear-centre" type="button">Clear centre</button>
      <button class="button secondary" id="clear" type="button">Clear all</button>
      <button class="button" id="add-student" type="button">＋ Add student</button>
    </section>
    <div class="chips" id="chips"><button class="chip" data-centre="">All centres <i>${students.length}</i></button>${sorted.map(([id, c]) => `<button class="chip" data-centre="${escapeHtml(id)}">${escapeHtml(c.name)} <i>${c.count}</i></button>`).join('')}
      <div class="viewtoggle"><button data-view="cards">▦ Cards</button><button data-view="table">☰ Table</button></div></div>
    <p class="count" id="count" aria-live="polite"></p><div id="results"></div>`;
  const search = document.getElementById('search'), centreSelect = document.getElementById('centre');
  search.value = filterState.query; centreSelect.value = filterState.centre;
  countUp(document.getElementById('st-total'), students.length);
  countUp(document.getElementById('st-centres'), centres.size);
  search.addEventListener('input', updateResults);
  centreSelect.addEventListener('change', updateResults);
  document.getElementById('clear').addEventListener('click', () => { search.value = ''; centreSelect.value = ''; updateResults(); });
  document.getElementById('add-student').addEventListener('click', openAddForm);
  document.getElementById('clear-centre').addEventListener('click', () => { centreSelect.value = ''; updateResults(); });
  document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => { centreSelect.value = chip.dataset.centre; updateResults(); }));
  document.querySelectorAll('.viewtoggle button').forEach(b => b.addEventListener('click', () => { filterState.view = b.dataset.view; updateResults(); }));
  updateResults();
}
function updateResults() {
  const rawQuery = document.getElementById('search').value.trim();
  const query = rawQuery.toLocaleLowerCase();
  const centre = document.getElementById('centre').value;
  filterState.query = document.getElementById('search').value;
  filterState.centre = centre;
  document.getElementById('clear-centre').disabled = !centre;
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.centre === centre));
  document.querySelectorAll('.viewtoggle button').forEach(b => b.classList.toggle('on', b.dataset.view === filterState.view));
  const centreLabel = centre ? (students.find(s => s.centre_id === centre)?.centre_name || centre) : '';
  const filtered = students.filter(s => (!query || s.student_name.toLocaleLowerCase().includes(query) || s.student_uid.toLocaleLowerCase().includes(query)) && (!centre || s.centre_id === centre)).sort((a, b) => a.student_uid.localeCompare(b.student_uid));
  document.getElementById('count').innerHTML = `<strong>${filtered.length}</strong> of ${students.length} students` + (centre ? ` · Centre: ${escapeHtml(centreLabel)}` : '');
  countUp(document.getElementById('st-shown'), filtered.length);
  const results = document.getElementById('results');
  if (!filtered.length) { results.innerHTML = `<section class="empty"><span class="ico">🔭</span><h3>No matching students found</h3><p>${centre ? `No students match this search in ${escapeHtml(centreLabel)}. Try another name or UID, clear the centre filter, or choose “All centres”.` : 'Try another name or UID.'}</p></section>`; return; }
  if (filterState.view === 'table') {
    results.innerHTML = `<div class="table-wrap"><table><thead><tr><th>UID</th><th>Name</th><th>Centre</th><th>Latest year</th></tr></thead><tbody>${filtered.map(s => `<tr><td class="uid">${highlight(s.student_uid, rawQuery)}</td><td><button class="name-link" data-uid="${escapeHtml(s.student_uid)}">${highlight(s.student_name, rawQuery)}</button></td><td>${escapeHtml(s.centre_name)}</td><td>${escapeHtml(latestYear(s))}</td></tr>`).join('')}</tbody></table></div>`;
  } else {
    results.innerHTML = `<div class="cards">${filtered.map((s, i) => `<button class="card" style="--i:${i}" data-uid="${escapeHtml(s.student_uid)}"><span class="go">↗</span><div class="avatar" style="background:${gradientFor(s.student_uid)}">${escapeHtml(initials(s.student_name))}</div><h3>${highlight(s.student_name, rawQuery)}</h3><span class="uid">${highlight(s.student_uid, rawQuery)}</span><div class="row"><span class="badge">${escapeHtml(s.centre_name)}</span><span>${escapeHtml(latestYear(s))}</span></div></button>`).join('')}</div>`;
    results.querySelectorAll('.card').forEach(card => card.addEventListener('mousemove', e => { const r = card.getBoundingClientRect(); card.style.setProperty('--x', (e.clientX - r.left) + 'px'); card.style.setProperty('--y', (e.clientY - r.top) + 'px'); }));
  }
  results.querySelectorAll('[data-uid]').forEach(el => el.addEventListener('click', () => { location.hash = `#/student/${encodeURIComponent(el.dataset.uid)}`; }));
}

/* ---------- profile ---------- */
function renderProfile(uid) {
  const student = students.find(s => s.student_uid === uid);
  if (!student) { app.innerHTML = '<a class="back" href="#/">← Back to directory</a><section class="empty"><span class="ico">🛰️</span><h2>Student record not found</h2><p>This UID does not match a record in the simulated directory.</p></section>'; return; }
  const years = [...student.academic_records].sort((a, b) => b.academic_year.localeCompare(a.academic_year));
  const att = years.map(r => r.attendance_record).find(a => a && a.total_sessions);
  const pct = att ? Math.round(att.sessions_attended / att.total_sessions * 100) : null;
  const ring = pct === null ? '' : `<div class="ring" title="${escapeHtml(att.display || '')}"><svg viewBox="0 0 100 100" width="120" height="120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2dd4bf"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" style="--off:${289 - 289 * pct / 100}"/></svg><div><b>${pct}%</b><small>ATTENDANCE</small></div></div>`;
  app.innerHTML = `<a class="back" href="#/">← Back to directory</a>
    <div class="profile-head"><div class="avatar" style="background:${gradientFor(student.student_uid)}">${escapeHtml(initials(student.student_name))}</div><div class="grow"><p class="pill">SIMULATED LEARNER PROFILE</p><h1 style="margin-top:12px">${escapeHtml(student.student_name)}</h1><p class="uid" style="margin:8px 0 0">${escapeHtml(student.student_uid)}</p></div>${ring}${student.added ? '<button class="button secondary" id="remove-student">🗑 Remove student</button>' : ''}</div>
    <section class="meta-grid"><div class="meta"><span>Centre</span><strong>${escapeHtml(student.centre_name)}</strong><small class="status"> ${escapeHtml(student.centre_id)}</small></div><div class="meta"><span>School grade</span><strong>${escapeHtml(student.school_grade || 'NOT ENTERED')}</strong></div><div class="meta"><span>Academic records</span><strong>${years.length} year(s)</strong></div></section>
    <h2>Academic record by year</h2>${years.length ? years.map(renderYear).join('') : '<section class="empty"><h3>No academic records entered</h3><p>Records are shown only when entered by an educator.</p></section>'}`;
  const rm = document.getElementById('remove-student');
  if (rm) rm.addEventListener('click', () => { if (confirm('Remove this student?')) { students = students.filter(x => x.student_uid !== student.student_uid); saveExtras(); location.hash = '#/'; } });
}
function renderYear(record) {
  const attendance = record.attendance_record?.display || 'NOT ENTERED';
  return `<section class="year-card"><div class="year-top"><h3>Academic year ${escapeHtml(record.academic_year)}</h3><span class="pill">SIMULATED RECORD</span></div><p class="year-detail">Attendance: ${escapeHtml(attendance)}</p>
    <div class="table-wrap"><table class="skill-table"><thead><tr><th>Subject</th><th>Starting</th><th>Periodic</th><th>Ending</th></tr></thead><tbody>${record.subjects.map(subject => `<tr><td><strong>${escapeHtml(subject.subject)}</strong></td>${['Starting', 'Periodic', 'Ending'].map(period => { const assessment = subject.assessments.find(a => a.assessment_period === period); const value = assessment?.skill_grade_output || assessment?.recorded_learning_level; return `<td>${value ? escapeHtml(value) : '<span class="not-entered">Not entered</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="year-detail" style="margin:14px 0 0">Assessment outputs are shown only when entered by an educator. No grades or progress values are generated by this prototype.</p></section>`;
}

/* ---------- global fx ---------- */
window.addEventListener('mousemove', e => { document.documentElement.style.setProperty('--mx', e.clientX + 'px'); document.documentElement.style.setProperty('--my', e.clientY + 'px'); });
window.addEventListener('keydown', e => { const s = document.getElementById('search'); if (e.key === '/' && s && document.activeElement !== s) { e.preventDefault(); s.focus(); } });
window.addEventListener('hashchange', renderRoute);
loadStudents();