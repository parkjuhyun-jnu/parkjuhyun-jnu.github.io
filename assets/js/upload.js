/* ==========================================================================
   결과물 제출
   과목 고르기 → 수업 코드 확인 → 내용 입력 → 제출
   ========================================================================== */
(function () {
  const CFG = window.SITE_CONFIG;

  const el = {
    form: document.getElementById('form'),
    course: document.getElementById('course'),
    codeField: document.getElementById('code-field'),
    code: document.getElementById('code'),
    codeCheck: document.getElementById('code-check'),
    codeMsg: document.getElementById('code-msg'),
    codeLabel: document.getElementById('code-label'),
    who: document.getElementById('who'),
    rest: document.getElementById('rest'),
    fileField: document.getElementById('file-field'),
    linkField: document.getElementById('link-field'),
    file: document.getElementById('file'),
    fileHint: document.getElementById('file-hint'),
    link: document.getElementById('link'),
    title: document.getElementById('title'),
    author: document.getElementById('author'),
    studentno: document.getElementById('studentno'),
    pin: document.getElementById('pin'),
    desc: document.getElementById('desc'),
    msg: document.getElementById('msg'),
    submit: document.getElementById('submit'),
    done: document.getElementById('done'),
  };

  let courses = [];
  // 명단이 있는 과목은 수업 코드 대신 개인 코드로 확인하고, 이름·학번은 명단 그대로 씁니다.
  const reviewCache = {};
  let student = null;          // 지금 과목에서 확인된 학생 {id, name, student_no}
  let usesRoster = false;      // 지금 과목이 명단을 쓰는지

  if (API.mode === 'demo') document.getElementById('demo-banner').style.display = '';

  el.fileHint.textContent =
    `최대 ${CFG.maxFileMB}MB · ${CFG.allowedExt.join(', ')} · 영상은 '링크로 제출'을 골라 유튜브 주소로 올려 주세요.` +
    (CFG.bigFileEmail ? ` ${CFG.maxFileMB}MB보다 큰 파일은 ${CFG.bigFileEmail} 으로 보내 주세요.` : '');

  // 맨 위 용량 안내를 설정값에 맞춥니다.
  document.querySelectorAll('[data-max-mb]').forEach((x) => { x.textContent = CFG.maxFileMB; });
  document.querySelectorAll('[data-pack-mb]').forEach((x) => { x.textContent = CFG.packMaxMB || CFG.maxFileMB; });
  document.querySelectorAll('[data-big-mail]').forEach((a) => {
    a.textContent = CFG.bigFileEmail;
    a.href = 'mailto:' + CFG.bigFileEmail;
  });
  el.file.accept = CFG.allowedExt.map((e) => '.' + e).join(',');

  // 삭제 암호 칸에는 숫자만, 네 자리까지만 들어가게 합니다.
  el.pin.addEventListener('input', () => {
    el.pin.value = el.pin.value.replace(/\D/g, '').slice(0, 4);
  });

  init();

  async function init() {
    try {
      courses = await API.listCourses();
    } catch {
      show('danger', '과목 정보를 불러오지 못했습니다.');
      return;
    }

    courses.forEach((c) => {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.title} (${c.term})`;
      el.course.appendChild(o);
    });

    const preset = param('course');
    if (preset && courses.some((c) => c.id === preset)) {
      el.course.value = preset;
    }
    onCourseChange();

    el.course.addEventListener('change', onCourseChange);
    el.codeCheck.addEventListener('click', checkCode);
    el.code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); checkCode(); }
    });

    document.querySelectorAll('input[name="kind"]').forEach((r) =>
      r.addEventListener('change', onKindChange));

    el.form.addEventListener('submit', onSubmit);
  }

  async function onCourseChange() {
    const id = el.course.value;
    el.msg.innerHTML = '';
    student = null;
    usesRoster = false;
    setWho();
    if (!id) {
      el.codeField.style.display = 'none';
      el.rest.style.display = 'none';
      return;
    }

    if (!(id in reviewCache)) reviewCache[id] = await API.reviewInfo(id);
    if (el.course.value !== id) return;                 // 기다리는 동안 과목을 바꿨으면 그만
    usesRoster = !!reviewCache[id].has_roster;
    setCodeLabel();

    if (usesRoster) {
      const me = await API.myStudent(id);
      if (el.course.value !== id) return;
      if (me) { useStudent(me); return; }
      askFresh();
      return;
    }

    if (API.isUnlocked(id)) {
      el.codeField.style.display = 'none';
      el.rest.style.display = '';
      // 브라우저 기억이 서버와 맞는지 확인하고, 아니면 코드 입력으로 되돌립니다.
      API.verifyUnlock(id).then((ok) => {
        if (!ok && el.course.value === id) {
          askCode('수업 코드를 다시 확인해 주세요. 관리자 로그인·로그아웃 뒤에는 다시 확인이 필요합니다.');
        }
      });
    } else {
      askFresh();
    }
  }

  function askFresh() {
    el.codeField.style.display = '';
    el.rest.style.display = 'none';
    el.code.value = '';
    el.codeMsg.textContent = usesRoster
      ? '이 과목은 수업 시간에 받은 개인 코드(6자리)로 올립니다. 이름과 학번은 명단에서 자동으로 들어갑니다.'
      : '코드를 확인해야 제출할 수 있습니다.';
    el.codeMsg.style.color = '';
  }

  function setCodeLabel() {
    el.codeLabel.textContent = usesRoster ? '개인 코드' : '수업 코드';
    el.code.placeholder = usesRoster ? '예) K7M2QX' : '수업 시간에 안내된 코드';
  }

  // 명단의 학생으로 확인되면 이름·학번 칸을 채우고 잠급니다.
  function useStudent(me) {
    student = me;
    el.author.value = me.name;
    el.studentno.value = me.student_no || '';
    el.codeField.style.display = 'none';
    el.rest.style.display = '';
    setWho();
  }

  function setWho() {
    const locked = !!student;
    el.author.readOnly = locked;
    el.studentno.readOnly = locked;
    if (!locked) {
      el.who.style.display = 'none';
      el.who.innerHTML = '';
      return;
    }
    el.who.style.display = '';
    el.who.innerHTML = `<strong>${esc(student.name)}</strong> 님(${esc(student.student_no || '')})으로 올립니다.
      내가 아니면 <button class="btn btn--ghost btn--sm" type="button" id="who-reset">개인 코드 다시 넣기</button>`;
    document.getElementById('who-reset').addEventListener('click', () => {
      student = null;
      el.author.value = '';
      el.studentno.value = '';
      setWho();
      askFresh();
      el.code.focus();
    });
  }

  function askCode(message) {
    el.codeField.style.display = '';
    el.rest.style.display = 'none';
    el.code.value = '';
    el.codeMsg.textContent = message;
    el.codeMsg.style.color = 'var(--danger)';
    el.codeField.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.code.focus();
  }

  async function checkCode() {
    const id = el.course.value;
    if (!id) return;
    el.codeCheck.disabled = true;
    el.codeMsg.textContent = '확인 중…';
    el.codeMsg.style.color = '';
    try {
      if (usesRoster) {
        const me = await API.unlockStudent(id, el.code.value);
        if (me) {
          el.codeMsg.textContent = '확인되었습니다.';
          el.codeMsg.style.color = 'var(--ok)';
          useStudent(me);
          el.title.focus();
        } else {
          el.codeMsg.textContent = '개인 코드가 맞지 않습니다. 대소문자는 상관없습니다.';
          el.codeMsg.style.color = 'var(--danger)';
        }
        return;
      }
      const ok = await API.unlock(id, el.code.value);
      if (ok) {
        el.codeMsg.textContent = '확인되었습니다.';
        el.codeMsg.style.color = 'var(--ok)';
        el.codeField.style.display = 'none';
        el.rest.style.display = '';
        el.title.focus();
      } else {
        el.codeMsg.textContent = '코드가 맞지 않습니다.';
        el.codeMsg.style.color = 'var(--danger)';
      }
    } catch (err) {
      el.codeMsg.textContent = err.message || '확인에 실패했습니다.';
      el.codeMsg.style.color = 'var(--danger)';
    } finally {
      el.codeCheck.disabled = false;
    }
  }

  function kind() {
    return document.querySelector('input[name="kind"]:checked').value;
  }

  function onKindChange() {
    const isFile = kind() === 'file';
    el.fileField.style.display = isFile ? '' : 'none';
    el.linkField.style.display = isFile ? 'none' : '';
  }

  function show(type, html) {
    el.msg.innerHTML = `<div class="notice notice--${type}">${html}</div>`;
    el.msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function validate() {
    if (!el.title.value.trim()) return '제목을 입력해 주세요.';
    if (!el.author.value.trim()) return '이름을 입력해 주세요.';
    if (!/^\d{4}$/.test(el.pin.value)) {
      return '삭제 암호를 숫자 네 자리로 정해 주세요. 나중에 이 결과물을 지울 때 씁니다.';
    }

    if (kind() === 'file') {
      const f = el.file.files[0];
      if (!f) return '올릴 파일을 골라 주세요.';
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (/^video\//.test(f.type) || ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm', 'm4v'].includes(ext)) {
        return '영상은 파일로 올리지 않고 링크로 제출합니다. 유튜브에 \'일부 공개\'로 올린 뒤 위에서 \'링크로 제출\'을 골라 주소를 붙여 넣어 주세요.';
      }
      if (!CFG.allowedExt.includes(ext)) {
        return `올릴 수 없는 형식입니다(.${ext}). 허용: ${CFG.allowedExt.join(', ')}`;
      }
      if (f.size > CFG.maxFileMB * 1024 * 1024) {
        return `파일이 너무 큽니다(${fmtSize(f.size)}). 최대 ${CFG.maxFileMB}MB까지 올릴 수 있습니다. ` +
          (CFG.bigFileEmail ? `더 큰 파일은 ${CFG.bigFileEmail} 으로 보내 주세요(제목: [과목명] 학번_이름_결과물 제목). ` : '') +
          '영상은 유튜브에 올린 뒤 링크로 제출해 주세요.';
      }
    } else {
      const u = el.link.value.trim();
      if (!u) return '링크 주소를 입력해 주세요.';
      if (!/^https?:\/\/.+/i.test(u)) return '링크는 http:// 또는 https:// 로 시작해야 합니다.';
    }
    return null;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) { show('danger', esc(problem)); return; }

    el.submit.disabled = true;
    el.submit.innerHTML = '<span class="spinner"></span> 올리는 중…';
    el.msg.innerHTML = '';

    try {
      const row = await API.createSubmission({
        courseId: el.course.value,
        title: el.title.value,
        author: el.author.value,
        studentNo: el.studentno.value,
        description: el.desc.value,
        password: el.pin.value,
        file: kind() === 'file' ? el.file.files[0] : null,
        linkUrl: kind() === 'link' ? el.link.value : '',
        visibility: document.querySelector('input[name="visibility"]:checked').value,
      });

      const course = courses.find((c) => c.id === el.course.value);
      el.form.style.display = 'none';
      el.done.style.display = '';
      el.done.innerHTML = `
        <div class="card" style="text-align:center; padding:2.4rem 1.6rem">
          <div style="font-size:2.2rem; margin-bottom:.6rem">✅</div>
          <h2 style="font-family:var(--font-serif); font-size:1.35rem">제출되었습니다</h2>
          <p class="muted">${esc(course ? course.title : '')} · ${esc(row.title)}</p>
          <p class="small muted">공개 범위: ${row.visibility === 'public' ? '모두에게 공개' : '수업 안에서만'}</p>
          <p class="small" style="color:var(--ink-soft); margin-top:.9rem">
            지우고 싶을 때는 갤러리에서 <strong>이름과 삭제 암호</strong>를 넣으면 됩니다.
          </p>
          <div class="row" style="justify-content:center; margin-top:1.4rem">
            <a class="btn" href="gallery.html?course=${encodeURIComponent(el.course.value)}">갤러리에서 확인</a>
            <button class="btn btn--ghost" type="button" onclick="location.reload()">하나 더 올리기</button>
          </div>
        </div>`;
      el.done.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      el.submit.disabled = false;
      el.submit.textContent = '제출하기';
      if (err && err.needsCode) {
        // 적어 둔 제목·이름 등은 그대로 두고 코드만 다시 받습니다.
        if (err.needsStudent) {
          student = null;
          usesRoster = true;
          setCodeLabel();
          setWho();
        }
        askCode(err.message);
        return;
      }
      show('danger', `<strong>제출하지 못했습니다</strong>${esc(err.message || err)}`);
    }
  }
})();
