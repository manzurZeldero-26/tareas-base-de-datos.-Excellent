const STORAGE_KEY = "db_tareas_simulada";

// Base de datos inicial simulada
const datosIniciales = [
  { id: 1, title: "Repasar métodos HTTP en JavaScript", completed: true },
  { id: 2, title: "Probar GET, POST, PUT, PATCH y DELETE", completed: false }
];

function leerDb() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(datosIniciales));
    return [...datosIniciales];
  }
  return JSON.parse(data);
}

function guardarDb(tareas) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tareas));
}

/**
 * Simula una petición HTTP a un servidor remoto con latencia y respuesta JSON.
 */
async function simularPeticionHttp(method, url, payload = null) {
  const delay = 250;
  await new Promise((resolve) => setTimeout(resolve, delay));

  let db = leerDb();

  // Extraer ID si la URL es del tipo /tareas/123
  const partes = url.split("/").filter(Boolean);
  const idParam = partes.length > 1 ? Number(partes[1]) : null;

  switch (method) {
    case "GET":
      return { ok: true, status: 200, data: db };

    case "POST": {
      const nuevaTarea = {
        id: Date.now(),
        title: payload.title,
        completed: Boolean(payload.completed)
      };
      db.push(nuevaTarea);
      guardarDb(db);
      return { ok: true, status: 201, data: nuevaTarea };
    }

    case "PUT": {
      // Reemplazo completo del recurso
      const indice = db.findIndex((t) => t.id === idParam);
      if (indice === -1) {
        return { ok: false, status: 404, data: null };
      }
      const reemplazo = {
        id: idParam,
        title: payload.title,
        completed: Boolean(payload.completed)
      };
      db[indice] = reemplazo;
      guardarDb(db);
      return { ok: true, status: 200, data: reemplazo };
    }

    case "PATCH": {
      // Actualización parcial del recurso
      const indice = db.findIndex((t) => t.id === idParam);
      if (indice === -1) {
        return { ok: false, status: 404, data: null };
      }
      db[indice] = { ...db[indice], ...payload };
      guardarDb(db);
      return { ok: true, status: 200, data: db[indice] };
    }

    case "DELETE": {
      const existe = db.some((t) => t.id === idParam);
      if (!existe) {
        return { ok: false, status: 404, data: null };
      }
      db = db.filter((t) => t.id !== idParam);
      guardarDb(db);
      return { ok: true, status: 200, data: { id: idParam, deleted: true } };
    }

    default:
      return { ok: false, status: 405, data: null };
  }
}

// --- Funciones de la "base de datos" / API ---

async function obtenerTareas() {
  const res = await simularPeticionHttp("GET", "/tareas");
  console.log("[GET /tareas]", res);
  return res.data;
}

async function crearTarea(title) {
  const res = await simularPeticionHttp("POST", "/tareas", {
    title,
    completed: false
  });
  console.log("[POST /tareas]", res);
  return res.data;
}

async function editarTareaCompleta(id, title, completed) {
  const res = await simularPeticionHttp("PUT", `/tareas/${id}`, {
    title,
    completed
  });
  console.log(`[PUT /tareas/${id}]`, res);
  return res.data;
}

async function actualizarEstadoTarea(id, completed) {
  const res = await simularPeticionHttp("PATCH", `/tareas/${id}`, {
    completed
  });
  console.log(`[PATCH /tareas/${id}]`, res);
  return res.data;
}

async function eliminarTarea(id) {
  const res = await simularPeticionHttp("DELETE", `/tareas/${id}`);
  console.log(`[DELETE /tareas/${id}]`, res);
  return res.data;
}

// --- Interfaz (DOM) ---

const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const list = document.getElementById("task-list");
const statusMsg = document.getElementById("status-msg");

function setEstado(texto) {
  statusMsg.textContent = texto;
}

function renderizarTareas(tareas) {
  list.innerHTML = "";

  tareas.forEach((tarea) => {
    const li = document.createElement("li");

    const span = document.createElement("span");
    span.textContent = tarea.title;
    if (tarea.completed) {
      span.classList.add("completed");
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    // PATCH: alternar completada
    const btnPatch = document.createElement("button");
    btnPatch.textContent = tarea.completed ? "Desmarcar (PATCH)" : "Completar (PATCH)";
    btnPatch.className = "btn-patch";
    btnPatch.addEventListener("click", async () => {
      setEstado(`Enviando PATCH a /tareas/${tarea.id}...`);
      await actualizarEstadoTarea(tarea.id, !tarea.completed);
      await cargarLista();
      setEstado(`PATCH completado en /tareas/${tarea.id}`);
    });

    // PUT: editar texto completo de la tarea
    const btnPut = document.createElement("button");
    btnPut.textContent = "Editar (PUT)";
    btnPut.className = "btn-put";
    btnPut.addEventListener("click", async () => {
      const nuevoTitulo = prompt("Nuevo texto de la tarea:", tarea.title);
      if (!nuevoTitulo || !nuevoTitulo.trim()) return;
      setEstado(`Enviando PUT a /tareas/${tarea.id}...`);
      await editarTareaCompleta(tarea.id, nuevoTitulo.trim(), tarea.completed);
      await cargarLista();
      setEstado(`PUT completado en /tareas/${tarea.id}`);
    });

    // DELETE: eliminar tarea
    const btnDelete = document.createElement("button");
    btnDelete.textContent = "Eliminar (DELETE)";
    btnDelete.className = "btn-delete";
    btnDelete.addEventListener("click", async () => {
      setEstado(`Enviando DELETE a /tareas/${tarea.id}...`);
      await eliminarTarea(tarea.id);
      await cargarLista();
      setEstado(`DELETE completado en /tareas/${tarea.id}`);
    });

    actions.append(btnPatch, btnPut, btnDelete);
    li.append(span, actions);
    list.appendChild(li);
  });
}

async function cargarLista() {
  setEstado("Obteniendo tareas con GET /tareas...");
  const tareas = await obtenerTareas();
  renderizarTareas(tareas);
  setEstado(`Listo (${tareas.length} tarea(s) cargadas vía GET).`);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const titulo = input.value.trim();
  if (!titulo) return;

  setEstado("Creando tarea con POST /tareas...");
  await crearTarea(titulo);
  input.value = "";
  await cargarLista();
  setEstado("Tarea creada con POST (201 Created).");
});

// Carga inicial
cargarLista();