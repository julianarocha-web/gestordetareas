/*
que hago? dar feedback visual rapido sin recargar la página.
- creo un cartelito temporal (toast) para avisar “tarea agregada”, “trror”, etc.
- create element crea un <div> y lo mete en la página (appendChild) y le da clases css para que se vea con estilo.
- con setTimeout lo muestra y luego lo oculta; al final lo borra del DOM.
*/

function mostrarNotificacion(mensaje, tipo = 'warning', duracion = 2000) {
  const msg = UI.form.querySelector('#mensajeError');
  if (!msg) return;

  msg.className = `notificacion ${tipo} mostrar`;
  msg.textContent = mensaje;

  clearTimeout(msg._hideId);
  msg._hideId = setTimeout(() => {
    msg.classList.remove('mostrar');
    msg.textContent = '';
  }, duracion);
}


/* - tareas: ahí guardo todas las tareas (texto, si está hecha, etc.).
   - filtroActual recuerda que vista mostramos (todas, pendientes, completadas).
   - CLAVE es el nombre bajo el cual guardamos/traemos datos del navegador.*/

const CLAVE = 'tareas@session';
let tareas = cargarDeStorage();
let filtroActual = 'all'; // all | open | done

/* 
Para no perder mis tareas si recargo la pagina: 
   - cargarDeStorage busca en sessionStorage (memoria del navegador que dura mientras la pestaña esta abierta). 
Si no hay nada, devuelve [].
   - guardarEnStorage guarda el array tareas como texto (json) */

function cargarDeStorage() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE)) || []; }
  catch { return []; }
}
function guardarEnStorage() {
  sessionStorage.setItem(CLAVE, JSON.stringify(tareas));
}

/* para encontrar elementos del HTML y dar identidad a las tareas: */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Date.now().toString(16) + Math.random().toString(16).slice(2);

// ===== funciones para las tareas ===== //

/*
- Valida que no esté vacío. 
- Crea un objeto {id, texto, etc} y lo mete al principio del array. 
- Guarda en storage.
*/

function agregarTarea(texto) {
  const t = texto.trim();
  if (!t) { mostrarNotificacion('El campo no puede estar vacío', 'warning'); return; }
  tareas.unshift({ id: uid(), texto: t, hecha: false, ts: Date.now() });
  guardarEnStorage();
  renderizarLista();
  mostrarNotificacion('Tarea agregada', 'success');
}

/*
- Busca la tarea por id.
- Valida el texto, actualiza, guarda y remuestra. */

function editarTarea(id, nuevoTexto) {
  const t = tareas.find(x => x.id === id);
  if (!t) return;
  const v = (nuevoTexto ?? '').trim();
  if (!v) { mostrarNotificacion('El contenido no puede estar vacío', 'warning'); return; }
  t.texto = v;
  guardarEnStorage();
  renderizarLista();
  mostrarNotificacion('Tarea editada', 'success');
}

/* Filtra la tarea por id y si cambió el array, guarda y remuestra. */

function eliminarTarea(id) {
  const n = tareas.length;
  tareas = tareas.filter(t => t.id !== id);
  if (tareas.length !== n) {
    guardarEnStorage();
    renderizarLista();
    mostrarNotificacion('Tarea eliminada', 'success');
  }
}

/* Cambia el booleano hecha y actualiza todo como siempre. */

function marcarCompletada(id, hecha) {
  const t = tareas.find(x => x.id === id);
  if (!t) return;
  t.hecha = !!hecha;
  guardarEnStorage();
  renderizarLista();
  mostrarNotificacion(hecha ? '¡Completada!' : 'Marcada como pendiente', 'success');
}

/* Si hay completadas, las borra de una. Si no, avisa. */

function limpiarCompletadas() {
  if (!tareas.some(t => t.hecha)) { mostrarNotificacion('No hay tareas completadas', 'warning'); return; }
  tareas = tareas.filter(t => !t.hecha);
  guardarEnStorage();
  renderizarLista();
  mostrarNotificacion('Completadas eliminadas', 'success');
}

/* Actualiza el estado y el boton cuando está activo, luego remuestra. */

function setFiltro(valor) {
  filtroActual = valor;
  $$('.chip').forEach(c => c.classList.toggle('is-active', c.dataset.filter === valor));
  renderizarLista();
}

// ===== UI ===== //

/* 
- guarda referencias a elementos importantes del DOM (formulario, input, lista, botón de limpiar).
- item(t) construye un <li> por tarea con:
   - un checkbox que llama a marcarCompletada,
   - el texto de la tarea,
   - botones editar y eliminar.*/
const UI = {
  form: $('#taskForm'),
  input: $('#taskInput'),
  lista: $('#taskList'),
  clear: $('#clearDone'),

  item(t) {
    const li = document.createElement('li');
    li.className = `task${t.hecha ? ' done' : ''}`;
    li.dataset.id = t.id;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'checkbox';
    cb.checked = t.hecha;
    cb.addEventListener('change', () => marcarCompletada(t.id, cb.checked));

    const texto = document.createElement('div');
    texto.className = 'task__text';
    texto.textContent = t.texto;

    // Para mantenerlo simple, usamos prompt para edición inline
    const btnEditar = document.createElement('button');
    btnEditar.className = 'icon-btn';
    btnEditar.title = 'Editar';
    btnEditar.textContent = '✏️';
    btnEditar.addEventListener('click', () => {
      const v = prompt('Editar tarea:', t.texto);
      if (v !== null) editarTarea(t.id, v);
    });

    const btnBorrar = document.createElement('button');
    btnBorrar.className = 'icon-btn';
    btnBorrar.title = 'Eliminar';
    btnBorrar.textContent = '❌';
    btnBorrar.addEventListener('click', () => eliminarTarea(t.id));

    const acciones = document.createElement('div');
    acciones.className = 'task__actions';
    acciones.append(btnEditar, btnBorrar);

    li.append(cb, texto, acciones);
    return li;
  }
};

/* - decide qué tareas mostrar según el filtro.
   - limpia la lista (innerHTML = '') y agrega cada <li>. */

function renderizarLista() {
  const visibles = tareas.filter(t =>
    filtroActual === 'all' ? true : filtroActual === 'open' ? !t.hecha : t.hecha
  );
  UI.lista.innerHTML = '';
  if (visibles.length === 0) {
    const li = document.createElement('li');
    li.className = 'task';
    li.innerHTML = `<span class="task__text" style="color:var(--muted)">No hay tareas en esta vista.</span>`;
    UI.lista.append(li);
  } else {
    visibles.forEach(t => UI.lista.append(UI.item(t)));
  }
}

// ===== Eventos ===== //

/* 
- Formulario: al enviar, evitamos el comportamiento x defecto (no recargues la página), llamamos a agregarTarea, limpiamos el campo y volvemos a enfocar.
- Botón “Limpiar”: llama a limpiarCompletadas.
- Filtros: cada botoncito .chip cambia el filtro con setFiltro.
- renderizarLista() al final: dibuja la interfaz apenas carga el JS.*/

UI.form?.addEventListener('submit', e => {
  e.preventDefault();
  agregarTarea(UI.input.value);
  UI.form.reset();
  UI.input.focus();
});
UI.clear?.addEventListener('click', limpiarCompletadas);
$$('.chip').forEach(c => c.addEventListener('click', () => setFiltro(c.dataset.filter)));

// Primer render
renderizarLista();

