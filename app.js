const STORAGE_KEY = "codify-attendance-state-v2";
const DAY_NAMES = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

const defaultState = {
  rooms: [
    { id: "room-101", name: "Кабинет 101", number: "101", branch: "Главный корпус", qr: "attendance.codify.kg/checkin?room=room-101" },
    { id: "room-203", name: "Кабинет 203", number: "203", branch: "Филиал", qr: "attendance.codify.kg/checkin?room=room-203" }
  ],
  schedule: [
    { id: "lesson-1", subject: "Разработка веб-приложений", teacher: "Ирина Смирнова", roomId: "room-101", group: "AIS-21", day: "пн", start: "09:30", end: "11:30" },
    { id: "lesson-2", subject: "Python", teacher: "Антон Кузнецов", roomId: "room-203", group: "AIS-22", day: "пн", start: "12:00", end: "14:00" },
    { id: "lesson-3", subject: "Веб-дизайн", teacher: "Айгуль Токтосунова", roomId: "room-101", group: "AIS-21", day: "ср", start: "14:30", end: "16:30" },
    { id: "lesson-4", subject: "Алгоритмы", teacher: "Бакыт Сарыбаев", roomId: "room-203", group: "AIS-21", day: "чт", start: "17:00", end: "19:00" },
    { id: "lesson-5", subject: "Текущий тестовый урок", teacher: "Алина Мамбетова", roomId: "room-101", group: "AIS-21", day: "вс", start: "15:30", end: "17:00" },
  ],
  users: [
    { id: "student-01", name: "Аня Петрова", role: "student", group: "AIS-21", studentId: "student-01" },
    { id: "student-02", name: "Максим Иванов", role: "student", group: "AIS-21", studentId: "student-02" },
    { id: "teacher-01", name: "Ирина Смирнова", role: "teacher", group: "AIS-21", studentId: "teacher-01" }
  ],
  attendance: [],
  settings: {
    lateThreshold: 10,
    timezone: "Europe/Bishkek",
    workHours: { start: 480, end: 1320 }
  }
};

const params = new URLSearchParams(window.location.search);
let state = loadState();
let selectedTab = "student";

const tabButtons = Array.from(document.querySelectorAll(".tab"));
const panels = Array.from(document.querySelectorAll(".panel"));
const teacherGroupSelect = document.getElementById("teacherGroupSelect");
const teacherRoomSelect = document.getElementById("teacherRoomSelect");
const reportGroupSelect = document.getElementById("reportGroupSelect");
const scheduleRoomSelect = document.querySelector('select[name="roomId"]');
const liveClock = document.getElementById("liveClock");
const studentLesson = document.getElementById("studentLesson");
const studentStatus = document.getElementById("studentStatus");
const studentHelper = document.getElementById("studentHelper");
const studentSchedule = document.getElementById("studentSchedule");
const teacherLesson = document.getElementById("teacherLesson");
const teacherStudents = document.getElementById("teacherStudents");
const teacherHistory = document.getElementById("teacherHistory");
const roomList = document.getElementById("roomList");
const scheduleList = document.getElementById("scheduleList");
const userList = document.getElementById("userList");
const reportSummary = document.getElementById("reportSummary");
const lateThresholdInput = document.getElementById("lateThreshold");
const timezoneInput = document.getElementById("timezoneInput");
const markBtn = document.getElementById("markBtn");

autoInit();

function autoInit() {
  parseUrlParams();
  bindEvents();
  renderAll();
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(renderAll, 30000);
}

function parseUrlParams() {
  const urlPage = params.get("page");
  const urlRoom = params.get("room");
  const urlStudent = params.get("student");
  const urlGroup = params.get("group");

  if (urlPage === "student") {
    selectedTab = "student";
  } else {
    selectedTab = "student";
  }

  if (urlRoom) {
    const room = state.rooms.find((roomItem) => roomItem.id === urlRoom || roomItem.number === urlRoom);
    if (room) state.selectedRoomId = room.id;
  }

  if (urlStudent) {
    const student = state.users.find((user) => user.studentId === urlStudent || user.id === urlStudent);
    if (student) state.selectedStudentId = student.id;
  }

  if (urlGroup) {
    state.selectedGroup = urlGroup;
  }
}

function bindEvents() {
  teacherGroupSelect.addEventListener("change", () => {
    state.selectedGroup = teacherGroupSelect.value;
    saveState();
    renderAll();
  });

  teacherRoomSelect.addEventListener("change", () => {
    state.selectedRoomId = teacherRoomSelect.value;
    saveState();
    renderAll();
  });

  reportGroupSelect.addEventListener("change", () => {
    state.selectedGroup = reportGroupSelect.value;
    saveState();
    renderAll();
  });

  document.getElementById("printBtn")?.addEventListener("click", () => window.print());
  document.getElementById("refreshBtn")?.addEventListener("click", () => renderAll());
  markBtn.addEventListener("click", markAttendance);
  document.getElementById("exportBtn").addEventListener("click", exportCsv);

  document.getElementById("roomForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const room = {
      id: `room-${Date.now()}`,
      name: data.get("name"),
      number: data.get("number"),
      branch: data.get("branch"),
      qr: `attendance.codify.kg/checkin?room=${data.get("number")}`
    };
    state.rooms.push(room);
    saveState();
    event.currentTarget.reset();
    renderAll();
  });

  document.getElementById("scheduleForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.schedule.push({
      id: `lesson-${Date.now()}`,
      subject: data.get("subject"),
      teacher: data.get("teacher"),
      roomId: data.get("roomId"),
      group: data.get("group"),
      day: data.get("day"),
      start: timeToMinutes(data.get("start")),
      end: timeToMinutes(data.get("end"))
    });
    saveState();
    event.currentTarget.reset();
    renderAll();
  });

  document.getElementById("userForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.users.push({
      id: `${data.get("role")}-${Date.now()}`,
      name: data.get("name"),
      role: data.get("role"),
      group: data.get("group"),
      studentId: data.get("studentId") || `${data.get("role")}-${Date.now()}`
    });
    saveState();
    event.currentTarget.reset();
    renderAll();
  });

  lateThresholdInput.addEventListener("change", () => {
    state.settings.lateThreshold = Number(lateThresholdInput.value);
    saveState();
    renderAll();
  });

  timezoneInput.addEventListener("change", () => {
    state.settings.timezone = timezoneInput.value;
    saveState();
    renderAll();
  });
}

function renderAll() {
  ensureDefaults();
  renderTabs();
  renderRoomSelectors();
  renderStudentSelectors();
  renderTeacherSelectors();
  renderStudent();
  renderTeacher();
  renderAdmin();
}

function renderTabs() {
  panels.forEach((panel) => panel.classList.toggle("active", panel.id === "student"));
}

function renderRoomSelectors() {
  teacherRoomSelect.innerHTML = state.rooms.map((room) => `<option value="${room.id}" ${room.id === state.selectedRoomId ? "selected" : ""}>${room.name} · ${room.number}</option>`).join("");
  scheduleRoomSelect.innerHTML = state.rooms.map((room) => `<option value="${room.id}">${room.name}</option>`).join("");
  if (!state.selectedRoomId) {
    state.selectedRoomId = state.rooms[0]?.id;
  }
  teacherRoomSelect.value = state.selectedRoomId;
  scheduleRoomSelect.value = state.rooms[0]?.id;
}

function renderStudentSelectors() {
  const students = state.users.filter((user) => user.role === "student");
  if (!state.selectedStudentId) {
    state.selectedStudentId = students[0]?.id;
  }

  const groups = Array.from(new Set(state.schedule.map((lesson) => lesson.group).filter(Boolean)));
  teacherGroupSelect.innerHTML = groups.map((group) => `<option value="${group}" ${group === state.selectedGroup ? "selected" : ""}>${group}</option>`).join("");
  reportGroupSelect.innerHTML = ["", ...groups].map((group) => `<option value="${group}" ${group === state.selectedGroup ? "selected" : ""}>${group || "Все группы"}</option>`).join("");
  if (!state.selectedGroup) {
    state.selectedGroup = groups[0] || "AIS-21";
  }
  teacherGroupSelect.value = state.selectedGroup;
  reportGroupSelect.value = state.selectedGroup;
}

function renderTeacherSelectors() {
  if (!teacherGroupSelect.value) {
    teacherGroupSelect.value = state.selectedGroup;
  }
  if (!teacherRoomSelect.value) {
    teacherRoomSelect.value = state.selectedRoomId;
  }
}


function renderStudent() {
  const room = getSelectedRoom();
  const student = getSelectedStudent();
  const lesson = getCurrentLesson(room?.id);
  const attendanceRecord = findAttendance(student?.id, lesson?.id);

  const upcomingLessons = state.schedule.filter((item) => item.day === DAY_NAMES[new Date().getDay()]).slice(0, 4);

  if (!lesson) {
    studentLesson.innerHTML = `<strong>Сейчас нет активных занятий</strong>`;
    studentStatus.innerHTML = "";
    studentHelper.textContent = "Сейчас нет активных занятий. Проверьте расписание.";
    studentSchedule.innerHTML = upcomingLessons.length
      ? upcomingLessons.map((item) => `<div class="list-item"><span>${item.subject}</span><strong>${formatMinutes(item.start)} — ${formatMinutes(item.end)}</strong></div>`).join("")
      : "Расписание: пока не добавлено.";
    markBtn.disabled = true;
    return;
  }

  const isSameGroup = student?.group === lesson.group;
  const status = getAttendanceStatus(lesson);
  const statusClass = status === "Опоздание" ? "warn" : "ok";
  const currentTimeLabel = formatTime(new Date());
  const recordedTimeLabel = attendanceRecord ? formatTime(new Date(attendanceRecord.markedAt)) : null;
  const lateMinutes = getLateMinutes(lesson);
  const delayText = lateMinutes > 0
    ? `Опоздание: ${lateMinutes} мин`
    : "Время прибытия в пределах нормы";

  studentLesson.innerHTML = `
    <strong>${lesson.subject}</strong><br/>
    Преподаватель: ${lesson.teacher}<br/>
    Группа: ${lesson.group}<br/>
    Кабинет: ${room?.name}<br/>
    Время: ${formatMinutes(lesson.start)} — ${formatMinutes(lesson.end)}
  `;
  studentStatus.innerHTML = `
    <div class="student-status-card">
      <div class="student-status-header">
        <div>
          <strong>${student?.name}</strong>
          <div class="status-subtitle">Группа: ${student?.group}</div>
        </div>
        <span class="status-pill ${statusClass}">${status}</span>
      </div>
      <div class="status-metrics">
        <div class="metric-card">
          <span class="metric-label">Текущее время</span>
          <strong>${currentTimeLabel}</strong>
        </div>
        <div class="metric-card">
          <span class="metric-label">Опоздание</span>
          <strong>${lateMinutes} мин</strong>
        </div>
      </div>
      <div class="status-detail">${attendanceRecord ? `Отметка зафиксирована: ${recordedTimeLabel}` : delayText}</div>
    </div>
  `;
  studentSchedule.innerHTML = upcomingLessons.length
    ? upcomingLessons.map((item) => `<div class="list-item"><span>${item.subject}</span><strong>${formatMinutes(item.start)} — ${formatMinutes(item.end)}</strong></div>`).join("")
    : "Расписание пока не добавлено.";

  if (!isSameGroup) {
    studentHelper.textContent = "Вы не относитесь к этой группе. Отметка заблокирована.";
    markBtn.disabled = true;
  } else if (attendanceRecord) {
    studentHelper.textContent = "Отметка уже зафиксирована для этого занятия.";
    markBtn.disabled = true;
  } else {
    studentHelper.textContent = `Отметку можно сохранить. Порог опоздания — ${state.settings.lateThreshold} минут.`;
    markBtn.disabled = false;
  }
}

function renderTeacher() {
  const room = getSelectedRoom();
  const lesson = getCurrentLesson(room?.id);
  const group = state.selectedGroup || "AIS-21";
  const students = state.users.filter((user) => user.role === "student" && user.group === group);

  teacherLesson.innerHTML = lesson
    ? `<strong>${lesson.subject}</strong><br/>Группа: ${lesson.group}<br/>Кабинет: ${room?.name}<br/>Преподаватель: ${lesson.teacher}`
    : `<strong>Сейчас нет активных занятий</strong>`;

  if (!students.length) {
    teacherStudents.innerHTML = "Студентов в этой группе нет.";
    return;
  }

  teacherStudents.innerHTML = `
    <table>
      <thead>
        <tr><th>Студент</th><th>Статус</th></tr>
      </thead>
      <tbody>
        ${students.map((student) => {
          const attendanceRecord = findAttendance(student.id, lesson?.id);
          const currentStatus = attendanceRecord ? attendanceRecord.status : "—";
          return `<tr>
            <td>${student.name}</td>
            <td>
              <select data-student-id="${student.id}" data-lesson-id="${lesson?.id || ""}">
                <option value="—" ${currentStatus === "—" ? "selected" : ""}>—</option>
                <option value="Вовремя" ${currentStatus === "Вовремя" ? "selected" : ""}>Вовремя</option>
                <option value="Опоздание" ${currentStatus === "Опоздание" ? "selected" : ""}>Опоздание</option>
                <option value="Нет" ${currentStatus === "Нет" ? "selected" : ""}>Нет</option>
              </select>
            </td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  `;

  teacherStudents.querySelectorAll("select").forEach((select) => {
    select.addEventListener("change", (event) => {
      const studentId = event.currentTarget.dataset.studentId;
      const lessonId = event.currentTarget.dataset.lessonId;
      updateTeacherStatus(studentId, lessonId, event.currentTarget.value);
    });
  });

  const historyItems = state.attendance.filter((record) => record.group === group).slice(-6).reverse();
  teacherHistory.innerHTML = historyItems.length
    ? historyItems.map((record) => `<div class="list-item"><span>${record.studentName} · ${record.subject}</span><strong>${record.status}</strong></div>`).join("")
    : "История ещё пуста.";
}

function renderAdmin() {
  renderRooms();
  renderSchedule();
  renderUsers();
  renderReports();
  lateThresholdInput.value = state.settings.lateThreshold;
  timezoneInput.value = state.settings.timezone;
}

function renderRooms() {
  roomList.innerHTML = state.rooms.map((room) => `<div class="list-item"><span>${room.name} · ${room.number} · ${room.branch}</span><button class="secondary-btn" data-remove-room="${room.id}">Удалить</button></div>`).join("");
  roomList.querySelectorAll("[data-remove-room]").forEach((button) => {
    button.addEventListener("click", () => {
      state.rooms = state.rooms.filter((room) => room.id !== button.dataset.removeRoom);
      saveState();
      renderAll();
    });
  });
}

function renderSchedule() {
  scheduleList.innerHTML = state.schedule.map((item) => `<div class="list-item"><span>${item.subject} · ${item.group} · ${formatMinutes(item.start)}-${formatMinutes(item.end)}</span><button class="secondary-btn" data-remove-lesson="${item.id}">Удалить</button></div>`).join("");
  scheduleList.querySelectorAll("[data-remove-lesson]").forEach((button) => {
    button.addEventListener("click", () => {
      state.schedule = state.schedule.filter((lesson) => lesson.id !== button.dataset.removeLesson);
      saveState();
      renderAll();
    });
  });
}

function renderUsers() {
  userList.innerHTML = state.users.map((user) => `<div class="list-item"><span>${user.name} · ${user.role} · ${user.group || "—"}</span><button class="secondary-btn" data-remove-user="${user.id}">Удалить</button></div>`).join("");
  userList.querySelectorAll("[data-remove-user]").forEach((button) => {
    button.addEventListener("click", () => {
      state.users = state.users.filter((user) => user.id !== button.dataset.removeUser);
      saveState();
      renderAll();
    });
  });
}

function renderReports() {
  const lesson = getCurrentLesson(state.selectedRoomId);
  const filtered = state.attendance.filter((record) => !state.selectedGroup || record.group === state.selectedGroup);
  const total = filtered.length;
  const late = filtered.filter((record) => record.status === "Опоздание").length;
  const onTime = filtered.filter((record) => record.status === "Вовремя").length;
  reportSummary.innerHTML = `
    <strong>Итоги</strong><br/>
    Всего записей: ${total}<br/>
    Вовремя: ${onTime}<br/>
    Опоздание: ${late}<br/>
    Текущее занятие: ${lesson ? lesson.subject : "—"}
  `;
}

function markAttendance() {
  const room = getSelectedRoom();
  const student = getSelectedStudent();
  const lesson = getCurrentLesson(room?.id);
  if (!lesson) {
    studentHelper.textContent = "Сейчас нет активного занятия.";
    return;
  }
  if (!student) {
    studentHelper.textContent = "Выберите студента.";
    return;
  }
  if (student.group !== lesson.group) {
    studentHelper.textContent = "Вы не относитесь к этой группе.";
    return;
  }
  if (findAttendance(student.id, lesson.id)) {
    studentHelper.textContent = "Отметка уже есть.";
    return;
  }
  const status = getAttendanceStatus(lesson);
  const markedAt = new Date();
  const lateMinutes = getLateMinutes(lesson);
  state.attendance.push({
    studentId: student.id,
    studentName: student.name,
    group: student.group,
    lessonId: lesson.id,
    subject: lesson.subject,
    roomId: room.id,
    status,
    lateMinutes,
    markedAt: markedAt.toISOString()
  });
  saveState();
  renderAll();
  studentHelper.textContent = status === "Вовремя"
    ? `Вы отметились вовремя в ${formatTime(markedAt)}.`
    : `Вы опоздали на ${lateMinutes} минут. Отметка сохранена в ${formatTime(markedAt)}.`;
}

function updateTeacherStatus(studentId, lessonId, status) {
  if (!lessonId) return;
  const existing = findAttendance(studentId, lessonId);
  if (existing) {
    existing.status = status;
  } else {
    const student = state.users.find((user) => user.id === studentId);
    const lesson = state.schedule.find((item) => item.id === lessonId);
    state.attendance.push({
      studentId,
      studentName: student?.name || "Студент",
      group: student?.group || "",
      lessonId,
      subject: lesson?.subject || "",
      roomId: lesson?.roomId || state.selectedRoomId,
      status,
      markedAt: new Date().toISOString()
    });
  }
  saveState();
  renderAll();
}

function findAttendance(studentId, lessonId) {
  return state.attendance.find((item) => item.studentId === studentId && item.lessonId === lessonId);
}

function getAttendanceStatus(lesson) {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = typeof lesson.start === "string" ? timeToMinutes(lesson.start) : lesson.start;
  return currentMinutes > startMinutes + state.settings.lateThreshold ? "Опоздание" : "Вовремя";
}

function getLateMinutes(lesson) {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = typeof lesson.start === "string" ? timeToMinutes(lesson.start) : lesson.start;
  return Math.max(0, currentMinutes - startMinutes);
}

function getCurrentLesson(roomId) {
  const now = new Date();
  const day = DAY_NAMES[now.getDay()];
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const roomLesson = state.schedule.find((lesson) => {
    const startMinutes = typeof lesson.start === "string" ? timeToMinutes(lesson.start) : lesson.start;
    const endMinutes = typeof lesson.end === "string" ? timeToMinutes(lesson.end) : lesson.end;
    return lesson.roomId === roomId && lesson.day === day && currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  });
  return roomLesson || null;
}

function getSelectedRoom() {
  return state.rooms.find((room) => room.id === state.selectedRoomId) || state.rooms[0];
}

function getSelectedStudent() {
  return state.users.find((user) => user.id === state.selectedStudentId) || state.users.find((user) => user.role === "student");
}


function exportCsv() {
  const rows = state.attendance.map((record) => `${record.studentName},${record.group},${record.subject},${record.status},${record.markedAt}`).join("\n");
  const blob = new Blob([`student,group,subject,status,markedAt\n${rows}`], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "attendance-report.csv";
  link.click();
}

function ensureDefaults() {
  state.rooms = state.rooms || [];
  state.schedule = state.schedule || [];
  state.users = state.users || [];
  state.attendance = state.attendance || [];
  state.settings = state.settings || defaultState.settings;
  if (!state.rooms.length) state.rooms = defaultState.rooms;
  if (!state.schedule.length) state.schedule = defaultState.schedule;
  if (!state.users.length) state.users = defaultState.users;
  if (!state.attendance.length) state.attendance = defaultState.attendance;
  if (!state.settings.lateThreshold) state.settings.lateThreshold = 10;
  if (!state.selectedRoomId) state.selectedRoomId = state.rooms[0]?.id;
  if (!state.selectedStudentId) state.selectedStudentId = state.users.find((user) => user.role === "student")?.id;
  if (!state.selectedGroup) state.selectedGroup = state.schedule[0]?.group || "AIS-21";

  state.schedule = state.schedule.map((lesson) => ({
    ...lesson,
    start: typeof lesson.start === "string" ? timeToMinutes(lesson.start) : lesson.start,
    end: typeof lesson.end === "string" ? timeToMinutes(lesson.end) : lesson.end
  }));

  const today = DAY_NAMES[new Date().getDay()];
  const hasTodayLesson = state.schedule.some((lesson) => lesson.day === today);
  if (!hasTodayLesson) {
    const now = new Date();
    const start = now.getHours() * 60 + now.getMinutes() - 15;
    const end = start + 90;
    state.schedule.unshift({
      id: `lesson-auto-${Date.now()}`,
      subject: "Тестовое занятие",
      teacher: "Текущий преподаватель",
      roomId: state.selectedRoomId || state.rooms[0]?.id,
      group: state.selectedGroup || "AIS-21",
      day: today,
      start,
      end
    });
  }

  saveState();
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return { ...defaultState, selectedRoomId: defaultState.rooms[0].id, selectedStudentId: defaultState.users.find((user) => user.role === "student").id, selectedGroup: defaultState.schedule[0].group };
  }
  try {
    return JSON.parse(saved);
  } catch (error) {
    return { ...defaultState, selectedRoomId: defaultState.rooms[0].id, selectedStudentId: defaultState.users.find((user) => user.role === "student").id, selectedGroup: defaultState.schedule[0].group };
  }
}

function saveState() {
  if (!state.settings) state.settings = defaultState.settings;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function updateClock() {
  const now = new Date();
  liveClock.textContent = `${now.toLocaleTimeString("ru-RU")} · ${now.toLocaleDateString("ru-RU")}`;
}

function formatMinutes(totalMinutes) {
  const numericMinutes = typeof totalMinutes === "string" ? timeToMinutes(totalMinutes) : totalMinutes;
  const hours = Math.floor(numericMinutes / 60);
  const minutes = numericMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function formatTime(date) {
  return date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}
