const CONFIG = window.CONFIG || { apiKey: "" }; // se edita en config.js
const $ = (id) => document.getElementById(id);
let mov = [],
  deu = [],
  db,
  quien = "yo";

const marca = (m) =>
  m.anu
    ? `<small class="bad">Anulado por ${esc(m.anu.por)}, ${new Date(m.anu.t).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit" })} ${hora(m.anu.t)}</small>`
    : "";

function guardar(col, o, id) {
  if (db) {
    const c = db.collection(col);
    (id ? c.doc(id).set(o) : c.add(o)).catch((e) =>
      alert("No se guardó. Si era un pago, quizá ya lo registró tu pareja. " + e.code),
    );
    return;
  }
  (col === "mov" ? mov : deu).push({ ...o, id: Date.now() + "" });
  local();
}
function borrar(col, id) {
  const lista = col === "mov" ? mov : deu,
    x = lista.find((y) => y.id === id);
  if (col === "mov") {
    // 3. no dejar saldos en negativo
    const antes = [saldo("efectivo"), saldo("yape")];
    x.anu = true;
    const mal = [saldo("efectivo"), saldo("yape")].some((v, i) => v < 0 && v < antes[i]);
    delete x.anu;
    if (mal) {
      alert(
        "No se puede anular: ese dinero ya se usó y el saldo quedaría en negativo. Anula primero el gasto o retiro posterior.",
      );
      return;
    }
  }
  const anu = { por: quien, t: Date.now() };
  if (db)
    db.collection(col)
      .doc(id)
      .update({ anu })
      .catch((e) => alert("No se anuló: " + e.message));
  else {
    x.anu = anu;
    local();
  }
}
function local() {
  try {
    localStorage.setItem("caja_v1", JSON.stringify({ mov, deu }));
  } catch (e) {}
  pintar();
}
const nuevo = (tipo, monto, metodo, nota, deuda = "", moto = false, id = "") =>
  guardar(
    "mov",
    { moto, tipo, monto, metodo, nota, deuda, quien, fecha: f(new Date()), t: Date.now() },
    id,
  );
function pintar() {
  const h = f(new Date()),
    hoy = mov.filter((m) => m.fecha === h),
    i = suma(hoy, "ing"),
    g = suma(hoy, "gas");
  const vivas = deu.filter((d) => !d.anu),
    pend = vivas.filter((d) => !pagado(d)),
    debe = pend.reduce((s, d) => s + resto(d), 0),
    libre = i - g - debe;
  const caja = saldo("efectivo") + saldo("yape");
  const tarde = pend.reduce((s, d) => s + atraso(d), 0);
  $("sobra").textContent = S(caja);
  $("ptot").textContent = debe ? S(debe) : "";
  $("aviso").className = caja < debe || tarde ? "alerta" : "bien";
  $("aviso").textContent = !debe
    ? "✓ Estás al día."
    : (tarde ? "⚠️ " + S(tarde) + " atrasados. " : "") +
      (caja >= debe
        ? "Tu saldo alcanza. Te quedarían " + S(caja - debe) + "."
        : "Te faltan " + S(debe - caja) + " para pagar todo.");
  $("debes").innerHTML = pend
    .map(
      (d) =>
        `<div class="row"><div>${esc(d.nombre)}<small>${atraso(d) ? "⚠️ Atrasado " + S(atraso(d)) : { dia: "Hoy", sem: "Esta semana", mes: "Este mes", una: "Pago único" }[d.freq]}</small></div><b>${S(resto(d))}</b><button class="pill" data-pagar="${d.id}">Pagar</button></div>`,
    )
    .join("");
  const cuotas = hoy.filter((m) => m.deuda && !m.anu).reduce((s, m) => s + m.monto, 0),
    meta = cent(debe + cuotas),
    llevo = Math.max(0, cent(i - (g - cuotas))),
    pct = meta ? Math.min(100, Math.floor((llevo / meta) * 100)) : 0;
  $("meta").hidden = !meta;
  $("mn").textContent = S(llevo) + " de " + S(meta);
  $("mb").style.width = pct + "%";
  $("mp").setAttribute("aria-valuenow", pct);
  $("mt").textContent =
    llevo >= meta ? "✓ Meta cumplida." : "Te falta juntar " + S(meta - llevo) + " hoy.";
  const rojo = [
    ["efectivo", "efectivo"],
    ["yape", "Yape"],
  ]
    .filter((k) => saldo(k[0]) < 0)
    .map((k) => k[1]);
  $("neg").hidden = !rojo.length;
  $("neg").textContent =
    "⚠️ Saldo en negativo en " +
    rojo.join(" y ") +
    ". Revisen los movimientos, anulen el repetido y hagan el cierre del día.";
  $("ing").textContent = "+" + S(i);
  $("gas").textContent = "−" + S(g);
  $("efe").textContent = S(saldo("efectivo"));
  $("yap").textContent = S(saldo("yape"));
  $("debes").hidden = !pend.length;
  $("lista").innerHTML =
    hoy
      .sort((a, b) => b.t - a.t)
      .map(
        (m) =>
          `<div tabindex="0" role="button" class="row ${m.anu ? "anu" : ""}"><div>${esc(m.nota || { ing: "Ingreso", gas: "Gasto", cap: "Capital", ret: "Retiro de Yape", cie: "Cierre" }[m.tipo])}<small>${hora(m.t)}, ${m.tipo === "ret" ? "Yape a efectivo" : m.metodo === "yape" ? "Yape" : "Efectivo"}, anotó ${esc(m.quien)}</small>${marca(m)}</div><b class="${m.tipo === "gas" ? "bad" : m.tipo === "ret" ? "ya" : m.tipo === "cie" ? "" : "ok"}">${m.tipo === "gas" ? "-" : m.tipo === "ret" ? "⇄ " : m.tipo === "cie" ? "" : "+"}${S(m.monto)}</b>${m.anu ? "" : `<button class="x" data-b="mov" data-id="${m.id}">Anular</button>`}</div>`,
      )
      .join("") || "<small>Toca «Me pagaron» o «Gasté» para empezar.</small>"; // no anotas nada hoy.</small>';
  const fila = (d, p) =>
    `<div class="row"><div>${esc(d.nombre)}<small>${p ? S(d.monto) : "Falta " + S(resto(d)) + (atraso(d) ? " (atrasado " + S(atraso(d)) + ")" : "")}, ${{ dia: "diaria", sem: "semanal", mes: "mensual", una: "una vez" }[d.freq]}</small></div>${p ? (periodos(d) ? '<b class="ok">Pagada</b>' : "<small>Empieza " + d.ini.split("-").reverse().slice(0, 2).join("/") + "</small>") : `<button class="pill" data-pagar="${d.id}">Pagar</button>`}<button class="x" data-b="deu" data-id="${d.id}">Anular</button></div>`;
  $("pend").innerHTML = pend.map((d) => fila(d)).join("") || "<small>Nada pendiente.</small>";
  $("anul").innerHTML =
    deu
      .filter((d) => d.anu)
      .map(
        (d) => `<div class="row anu"><div>${esc(d.nombre)}, ${S(d.monto)}${marca(d)}</div></div>`,
      )
      .join("") || "<small>Ninguna.</small>";
  $("pag").innerHTML =
    vivas
      .filter(pagado)
      .map((d) => fila(d, 1))
      .join("") || "<small>Todavía ninguna.</small>";
  const dias = [...Array(7)].map((_, n) => {
    const d = lunes();
    d.setDate(d.getDate() + n);
    const a = mov.filter((m) => m.fecha === f(d));
    return {
      n: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"][n],
      i: suma(a, "ing"),
      g: suma(a, "gas"),
    };
  });
  const ti = dias.reduce((s, d) => s + d.i, 0),
    tg = dias.reduce((s, d) => s + d.g, 0),
    max = Math.max(1, ...dias.flatMap((d) => [d.i, d.g]));
  $("si").textContent = S(ti);
  $("sg").textContent = S(tg);
  $("sn").textContent = "Balance: " + S(ti - tg);
  const esMoto = (m) => m.moto ?? /gasolina|aceite|repara/i.test(m.nota);
  const gana = (a) =>
    cent(
      suma(
        a.filter((m) => m.nota !== "Otro ingreso"),
        "ing",
      ) -
        suma(
          a.filter((m) => !m.deuda && esMoto(m)),
          "gas",
        ),
    );
  $("gm").textContent = S(gana(mov.filter((m) => m.fecha >= f(lunes()))));
  $("gd").textContent = "Hoy: " + S(gana(hoy));
  $("det").innerHTML =
    mov
      .filter((m) => m.fecha >= f(lunes()))
      .sort((a, b) => b.t - a.t)
      .map(
        (m) =>
          `<div class="row ${m.anu ? "anu" : ""}"><div>${esc(m.nota || { ing: "Ingreso", gas: "Gasto", cap: "Capital", ret: "Retiro de Yape", cie: "Cierre" }[m.tipo])}<small>${m.fecha.split("-").reverse().slice(0, 2).join("/")} a las ${hora(m.t)}, ${m.tipo === "ret" ? "Yape a efectivo" : m.metodo === "yape" ? "Yape" : "Efectivo"}, anotó ${esc(m.quien)}</small>${marca(m)}</div><b class="${m.tipo === "gas" ? "bad" : m.tipo === "ret" ? "ya" : m.tipo === "cie" ? "" : "ok"}">${m.tipo === "gas" ? "-" : m.tipo === "ret" ? "⇄ " : m.tipo === "cie" ? "" : "+"}${S(m.monto)}</b></div>`,
      )
      .join("") || "<small>Sin movimientos esta semana.</small>";
  $("dias").innerHTML = dias
    .map(
      (d) =>
        `<div class="col" role="img" aria-label="${d.n}: entró ${S(d.i)}, salió ${S(d.g)}"><div class="bars"><i style="height:${(d.i / max) * 100}%"></i><i class="g" style="height:${(d.g / max) * 100}%"></i></div>${d.n.slice(0, 2)}</div>`,
    )
    .join("");
  pintarDetalles();
}
let tm, porPagar;
const aviso = (t) => {
  $("toast").textContent = t;
  $("toast").hidden = false;
  clearTimeout(tm);
  tm = setTimeout(() => ($("toast").hidden = true), 2000);
};
const chips = () => {
  const tp = $("fm").elements.tipo.value,
    r = tp === "ret";
  $("tit").textContent = { cap: "Poner capital", ret: "Retirar de Yape" }[tp] || "Anotar";
  $("fm").elements.tipo[0].closest(".seg").hidden = r || tp === "cap";
  $("fm").elements.met[0].closest(".seg").hidden = r;
  $("chips").hidden = r;
  $("sm").hidden = $("fm").elements.tipo.value !== "gas";
  $("chips").innerHTML = (
    $("fm").elements.tipo.value === "ing"
      ? ["Carrera", "Otro ingreso"]
      : $("fm").elements.tipo.value === "cap"
        ? ["Capital inicial", "Préstamo recibido"]
        : ["Gasolina", "Comida", "Aceite", "Reparación"]
  )
    .map((c) => `<button type="button" data-q="${c}">${c}</button>`)
    .join("");
};
$("fm").onchange = (e) => {
  $("fe").textContent = "";
  if (e.target.name === "tipo") chips();
};
const ver = (r) => {
  const x = r && r.querySelector(".x[data-b=mov]");
  if (!x) return;
  $("dv").innerHTML = r.outerHTML;
  $("da").dataset.id = x.dataset.id;
  $("da").textContent = "Anular";
  $("ddet").showModal();
};
$("lista").onclick = (e) => ver(e.target.closest(".row"));
$("lista").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    ver(e.target.closest(".row"));
  }
};
$("fm").onsubmit = (e) => {
  e.preventDefault();
  const x = $("fm").elements,
    ret = x.tipo.value === "ret",
    met = ret ? "yape" : x.met.value,
    hay = saldo(met);
  if ((ret || x.tipo.value === "gas") && +$("monto").value > hay) {
    $("fe").textContent = "No alcanza: en " + met + " solo tienes " + S(hay) + ".";
    return;
  }
  nuevo(
    x.tipo.value,
    +$("monto").value,
    met,
    $("nota").value.trim(),
    "",
    x.tipo.value === "gas" && x.moto.value === "1",
  );
  $("dmov").close();
  aviso("Guardado");
};
const compara = () => {
  const d = cent(+$("cm").value - saldo("efectivo"));
  return d === 0 ? "Cuadra" : (d < 0 ? "Faltan " : "Sobran ") + S(Math.abs(d));
};
$("cm").oninput = () => {
  $("cr").textContent = $("cm").value === "" ? "" : compara();
  $("cr").className = compara() === "Cuadra" ? "ok" : "bad";
};
$("fc").onsubmit = (e) => {
  e.preventDefault();
  nuevo("cie", +$("cm").value, "efectivo", "Cierre: " + compara().toLowerCase());
  $("dcie").close();
  aviso("Cierre guardado");
};
$("fd").onsubmit = (e) => {
  e.preventDefault();
  guardar("deu", {
    nombre: $("dn").value.trim(),
    monto: +$("dm").value,
    freq: $("df").value,
    ini: $("di").value,
    cuotas: +$("dc").value || 0,
  });
  e.target.reset();
  $("dcta").close();
  aviso("Cuenta agregada");
};
document.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { t, p, b: col, id, n, q, pagar } = b.dataset;
  if (n) {
    $("fm").reset();
    $("fe").textContent = "";
    $("fm").elements.tipo.value = n;
    chips();
    $("dmov").showModal();
    $("monto").focus();
  }
  if ("c" in b.dataset) {
    $("di").value = f(new Date());
    $("dcta").showModal();
  }
  if ("z" in b.dataset) {
    $("fc").reset();
    $("cr").textContent = "";
    $("dcie").showModal();
  }
  if ("x" in b.dataset) b.closest("dialog").close();
  if (q) {
    $("nota").value = q;
    $("fm").elements.moto.value = q === "Comida" ? "0" : "1";
  }
  if (pagar) {
    porPagar = deu.find((x) => x.id === pagar);
    const r = resto(porPagar),
      ef = saldo("efectivo"),
      ya = saldo("yape");
    $("pq").textContent = porPagar.nombre;
    $("pm").value = r.toFixed(2);
    document.querySelector("[data-p=efectivo]").textContent = "Efectivo (" + S(ef) + ")";
    document.querySelector("[data-p=yape]").textContent = "Yape (" + S(ya) + ")";
    $("pe").textContent =
      ef + ya <= 0
        ? "No hay dinero en caja. Anota un ingreso o pon capital."
        : Math.max(ef, ya) < r
          ? "Ninguno cubre " + S(r) + ". Abona una parte" + (ef + ya >= r ? " con cada uno." : ".")
          : "";
    $("dpago").showModal();
  }
  if (t) {
    for (const s of ["hoy", "cuentas", "semana"]) $(s).hidden = s !== t;
    document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("on", x === b));
    $("h1").textContent = { hoy: "Hoy", cuentas: "Cuentas", semana: "Semana" }[t];
    scrollTo(0, 0);
  }
  if (p) {
    const d = porPagar && deu.find((x) => x.id === porPagar.id && !x.anu),
      v = cent(+$("pm").value),
      hay = saldo(p);
    if (!d) {
      if (porPagar) $("pe").textContent = "Esta cuenta fue anulada. Cierra y revisa Cuentas.";
    } else {
      if (!(v > 0)) $("pe").textContent = "Escribe un monto.";
      else if (v > resto(d)) $("pe").textContent = "Solo falta " + S(resto(d)) + ".";
      else if (v > hay) $("pe").textContent = "No alcanza: en " + p + " tienes " + S(hay) + ".";
      else {
        porPagar = null;
        nuevo(
          "gas",
          v,
          p,
          "Pago: " + d.nombre,
          d.id,
          false,
          "p_" + d.id + "_" + mov.filter((m) => m.deuda === d.id).length,
        );
        aviso("Pago anotado");
        $("dpago").close();
      }
    }
  }
  if (col) {
    if (b.textContent === "¿Anular?") {
      borrar(col, id);
      if (b.id === "da") $("ddet").close();
    } else {
      b.textContent = "¿Anular?";
      setTimeout(() => (b.textContent = "Anular"), 3000);
    }
  }
};
// Estado de las secciones y del gráfico, después de cada dibujado
function pintarDetalles() {
  // secciones de cuentas sin datos: se ocultan
  const hay = {
    pend: deu.some((d) => !d.anu && !pagado(d)),
    pag: deu.some((d) => !d.anu && pagado(d)),
    anul: deu.some((d) => d.anu),
  };
  for (const id in hay) $(id).hidden = $(id).previousElementSibling.hidden = !hay[id];
  $("vacio").hidden = deu.length > 0;
  // gráfico: resaltar hoy
  const n = (new Date().getDay() + 6) % 7;
  [...$("dias").children].forEach((col, i) => {
    col.classList.toggle("hoy", i === n);
    col.tabIndex = 0;
    col.onclick = () => ($("bi").textContent = col.getAttribute("aria-label"));
    col.onkeydown = (e) => e.key === "Enter" && col.click();
  });
}

try {
  localStorage.removeItem("caja");
} catch (e) {} // borra los datos de las pruebas
if (!CONFIG.apiKey) {
  try {
    ({ mov = [], deu = [] } = JSON.parse(localStorage.getItem("caja_v1")) || {});
  } catch (e) {}
  $("app").hidden = false;
  pintar();
} else if (typeof firebase === "undefined") {
  document.querySelector("main").innerHTML =
    '<p style="margin-top:40px;text-align:center">No hay internet para abrir la app por primera vez. Acércate a una zona con señal y vuelve a abrirla.</p>';
} else {
  firebase.initializeApp(CONFIG);
  db = firebase.firestore();
  db.enablePersistence().catch(() => {});
  const au = firebase.auth();
  let off = [];
  $("login").onsubmit = (e) => {
    e.preventDefault();
    au.signInWithEmailAndPassword($("mail").value, $("pass").value).catch(
      () => ($("err").textContent = "Correo o contraseña incorrectos, o sin internet."),
    );
  };
  au.onAuthStateChanged((u) => {
    off.forEach((x) => x());
    $("login").hidden = !!u;
    $("app").hidden = !u;
    if (!u) return;
    quien = u.email.split("@")[0];
    const oir = (c, fn) =>
      db.collection(c).onSnapshot(
        (s) => {
          fn(s.docs.map((d) => ({ ...d.data(), id: d.id })));
          pintar();
        },
        (e) => alert("Sin permiso: revisa las reglas. " + e.code),
      );
    off = [oir("mov", (a) => (mov = a)), oir("deu", (a) => (deu = a))];
  });
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) pintar();
});
setInterval(pintar, 60000);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
