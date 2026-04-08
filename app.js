/* ============================================================
   TASKFLOW – App Logic
   ============================================================ */

'use strict';

// ── State ────────────────────────────────────────────────────
const STORAGE_KEY = 'taskflow_todos';

let todos   = loadTodos();
let filter  = 'all';
let editId  = null;       // ID of the task currently being edited

// ── DOM refs ─────────────────────────────────────────────────
const todoInput        = document.getElementById('todoInput');
const prioritySelect   = document.getElementById('prioritySelect');
const addBtn           = document.getElementById('addBtn');
const todoList         = document.getElementById('todoList');
const emptyState       = document.getElementById('emptyState');
const headerDate       = document.getElementById('headerDate');
const completedCount   = document.getElementById('completedCount');
const totalCount       = document.getElementById('totalCount');
const progressBar      = document.getElementById('progressBar');
const clearCompletedBtn= document.getElementById('clearCompletedBtn');
const filterTabs       = document.querySelectorAll('.filter-tab');
const modalOverlay     = document.getElementById('modalOverlay');
const editInput        = document.getElementById('editInput');
const modalSave        = document.getElementById('modalSave');
const modalCancel      = document.getElementById('modalCancel');

// ── Helpers ───────────────────────────────────────────────────
function generateId() {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadTodos() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function setHeaderDate() {
  const now = new Date();
  headerDate.textContent = now.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

// ── Render ────────────────────────────────────────────────────
function getFilteredTodos() {
  switch (filter) {
    case 'active':    return todos.filter(t => !t.completed);
    case 'completed': return todos.filter(t =>  t.completed);
    default:          return todos;
  }
}

function updateStats() {
  const done  = todos.filter(t => t.completed).length;
  const total = todos.length;
  completedCount.textContent = done;
  totalCount.textContent     = total;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  progressBar.style.width = `${pct}%`;
}

function render() {
  const visible = getFilteredTodos();

  // Clear list
  todoList.innerHTML = '';

  if (visible.length === 0) {
    emptyState.hidden = false;

    // Tailor message per filter
    const icon  = emptyState.querySelector('.empty-icon');
    const title = emptyState.querySelector('.empty-title');
    const sub   = emptyState.querySelector('.empty-sub');

    if (filter === 'completed') {
      icon.textContent  = '🏃';
      title.textContent = 'Nothing completed yet';
      sub.textContent   = 'Check off your first task!';
    } else if (filter === 'active') {
      icon.textContent  = '🎉';
      title.textContent = 'You\'re all caught up!';
      sub.textContent   = 'No active tasks remaining.';
    } else {
      icon.textContent  = '🎯';
      title.textContent = 'All clear!';
      sub.textContent   = 'Add a task above to get started.';
    }
  } else {
    emptyState.hidden = true;
    visible.forEach(todo => todoList.appendChild(createTodoElement(todo)));
  }

  updateStats();
  saveTodos();
}

function createTodoElement(todo) {
  const li = document.createElement('li');
  li.className  = `todo-item${todo.completed ? ' completed' : ''}`;
  li.dataset.id = todo.id;
  li.dataset.priority = todo.priority;
  li.setAttribute('role', 'listitem');
  li.draggable = true;

  li.innerHTML = `
    <input
      type="checkbox"
      class="todo-check"
      id="check_${todo.id}"
      aria-label="Mark '${escapeHtml(todo.text)}' as complete"
      ${todo.completed ? 'checked' : ''}
    />
    <div class="todo-text-wrap">
      <label class="todo-text" for="check_${todo.id}">${escapeHtml(todo.text)}</label>
      <div class="todo-meta">
        <span class="priority-chip ${todo.priority}">${todo.priority}</span>
        <span class="todo-date">${formatDate(todo.createdAt)}</span>
      </div>
    </div>
    <div class="todo-actions">
      <button class="action-btn edit"   data-id="${todo.id}" aria-label="Edit task" title="Edit">✎</button>
      <button class="action-btn delete" data-id="${todo.id}" aria-label="Delete task" title="Delete">✕</button>
    </div>
  `;

  // Checkbox toggle
  li.querySelector('.todo-check').addEventListener('change', () => toggleTodo(todo.id));

  // Edit button
  li.querySelector('.action-btn.edit').addEventListener('click', () => openEdit(todo.id));

  // Delete button
  li.querySelector('.action-btn.delete').addEventListener('click', () => deleteTodo(todo.id, li));

  // Double-click to edit
  li.querySelector('label.todo-text').addEventListener('dblclick', () => openEdit(todo.id));

  // Drag & drop
  li.addEventListener('dragstart', onDragStart);
  li.addEventListener('dragover',  onDragOver);
  li.addEventListener('drop',      onDrop);
  li.addEventListener('dragend',   onDragEnd);

  return li;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── CRUD ──────────────────────────────────────────────────────
function addTodo() {
  const text = todoInput.value.trim();
  if (!text) {
    shake(todoInput);
    return;
  }

  const todo = {
    id:        generateId(),
    text,
    priority:  prioritySelect.value,
    completed: false,
    createdAt: new Date().toISOString(),
  };

  todos.unshift(todo);
  todoInput.value = '';
  todoInput.focus();

  // Briefly flash add button
  addBtn.style.filter = 'brightness(1.3)';
  setTimeout(() => { addBtn.style.filter = ''; }, 200);

  render();
}

function toggleTodo(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  todo.completed = !todo.completed;
  render();
}

function deleteTodo(id, li) {
  li.classList.add('removing');
  li.addEventListener('animationend', () => {
    todos = todos.filter(t => t.id !== id);
    render();
  }, { once: true });
}

function openEdit(id) {
  const todo = todos.find(t => t.id === id);
  if (!todo) return;
  editId = id;
  editInput.value = todo.text;
  modalOverlay.hidden = false;
  editInput.focus();
  editInput.select();
}

function saveEdit() {
  const text = editInput.value.trim();
  if (!text) {
    shake(editInput);
    return;
  }
  const todo = todos.find(t => t.id === editId);
  if (todo) todo.text = text;
  closeModal();
  render();
}

function closeModal() {
  modalOverlay.hidden = true;
  editId = null;
}

// ── UI Effects ────────────────────────────────────────────────
function shake(el) {
  el.classList.remove('shake');
  // Force reflow
  void el.offsetWidth;
  el.style.animation = 'shake 0.35s ease';
  el.addEventListener('animationend', () => { el.style.animation = ''; }, { once: true });
}

// Inject shake keyframes dynamically (keeps CSS file clean)
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20%       { transform: translateX(-6px); }
    40%       { transform: translateX(6px); }
    60%       { transform: translateX(-4px); }
    80%       { transform: translateX(4px); }
  }
`;
document.head.appendChild(shakeStyle);

// ── Drag & Drop ───────────────────────────────────────────────
let dragSrcId = null;

function onDragStart(e) {
  dragSrcId = this.dataset.id;
  this.style.opacity = '0.4';
  e.dataTransfer.effectAllowed = 'move';
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  this.style.borderColor = 'var(--clr-accent)';
}

function onDrop(e) {
  e.stopPropagation();
  const targetId = this.dataset.id;
  if (dragSrcId === targetId) return;

  const srcIdx = todos.findIndex(t => t.id === dragSrcId);
  const tgtIdx = todos.findIndex(t => t.id === targetId);
  if (srcIdx === -1 || tgtIdx === -1) return;

  // Swap positions in the full todos array
  const [removed] = todos.splice(srcIdx, 1);
  todos.splice(tgtIdx, 0, removed);

  render();
}

function onDragEnd() {
  this.style.opacity = '';
  // Reset any highlighted borders
  document.querySelectorAll('.todo-item').forEach(el => {
    el.style.borderColor = '';
  });
}

// ── Filter ────────────────────────────────────────────────────
filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    filter = tab.dataset.filter;
    filterTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    render();
  });
});

// ── Clear completed ───────────────────────────────────────────
clearCompletedBtn.addEventListener('click', () => {
  const hasDone = todos.some(t => t.completed);
  if (!hasDone) return;

  // Animate each completed item out before removing
  const items = todoList.querySelectorAll('.todo-item.completed');
  let remaining = items.length;

  if (remaining === 0) {
    todos = todos.filter(t => !t.completed);
    render();
    return;
  }

  items.forEach(li => {
    li.classList.add('removing');
    li.addEventListener('animationend', () => {
      remaining--;
      if (remaining === 0) {
        todos = todos.filter(t => !t.completed);
        render();
      }
    }, { once: true });
  });
});

// ── Event bindings ────────────────────────────────────────────
addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTodo();
});

modalSave.addEventListener('click', saveEdit);
modalCancel.addEventListener('click', closeModal);

editInput.addEventListener('keydown', e => {
  if (e.key === 'Enter')  saveEdit();
  if (e.key === 'Escape') closeModal();
});

// Close modal on overlay click (outside the modal box)
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeModal();
});

// ── Init ──────────────────────────────────────────────────────
setHeaderDate();
render();
