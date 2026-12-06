import { useState } from "react";
import {
  ShieldCheck, ScanSearch, ClipboardCheck, FileText, Landmark, Phone, TriangleAlert,
  Copy, Check, Printer, Trash2, ExternalLink, Lock,
} from "lucide-react";

/* ───────────── Datos ───────────── */

// weight: puntuación. critical: por sí solo eleva el nivel a Crítico.
// re: indicios en texto (se aplican sobre texto en minúsculas y sin tildes).
const PATTERNS = [
  { id: "secreto", label: "Petición de secreto", weight: 3,
    help: "«No se lo cuentes a nadie», «borra los mensajes».",
    re: [/no (se lo )?(digas|cuentes|ensenes)( nada)? a (nadie|tus padres|tu madre|tu padre)/, /(nuestro|un) secreto/, /que (esto )?quede entre (nosotros|tu y yo)/, /borra (el chat|los mensajes|la conversacion|esto)/, /tus padres no (tienen que|deben|pueden) (saber|enterarse)/] },
  { id: "cifrado", label: "Migración a apps privadas o cifradas", weight: 2,
    help: "Pide pasar del juego o red social a Telegram, WhatsApp, Signal, Discord, Snapchat…",
    re: [/\b(pas|habl|escrib|agreg|anad|vent)\w*.{0,30}\b(telegram|whats?app|wasap|signal|discord|snap(chat)?)/, /(mensajes?|fotos?) que (se borran|desaparecen)/, /chat secreto/] },
  { id: "regalos", label: "Ofrecimiento de dinero, regalos o ventajas en juegos", weight: 3,
    help: "Monedas virtuales, skins, recargas, Bizum, móvil, ropa.",
    re: [/te (regalo|compro|doy|envio|mando|paso|hago)\b.{0,30}\b(dinero|pavos|robux|v-?bucks|skins?|diamantes|monedas|bizum|recarga|movil|iphone|euros)/, /(robux|pavos|v-?bucks|skins|diamantes) gratis/] },
  { id: "fotos", label: "Petición de fotos, vídeos o videollamada íntima", weight: 5, critical: true,
    help: "Cualquier solicitud de imágenes del cuerpo, sin ropa o de carácter sexual.",
    re: [/\b(mand|envi|pas|ensen)\w*.{0,30}\b(foto|video|pic)s?\b.{0,30}\b(sin ropa|desnud|en ropa interior|del cuerpo|intim|sexy)/, /(foto|video)s? (sin ropa|desnud\w+|intim\w+)/, /quitate (la ropa|la camiseta)/, /enciende la (camara|cam)\b/] },
  { id: "amenazas", label: "Amenazas, chantaje o sextorsión", weight: 5, critical: true,
    help: "Amenaza con difundir fotos o conversaciones, o con hacer daño.",
    re: [/si no\b.{0,60}\b(publico|subo|envio|mando|enseno|difundo|cuento)/, /(voy a|vas a ver como) (publicar|subir|enviar|difundir)/, /se las? (mando|envio|enseno) a (tus|todos)/] },
  { id: "encuentro", label: "Propuesta de encuentro en persona", weight: 4, critical: true,
    help: "Quedar a solas, ir a su casa, recoger en coche.",
    re: [/(quedamos|quedar|vernos|nos vemos)\b.{0,30}\b(a solas|sin que|en mi casa|en persona)/, /(ven|vente) a mi casa/, /paso a (buscarte|recogerte)/] },
  { id: "edad", label: "Interés por la edad o diferencia de edad", weight: 2,
    help: "Pregunta la edad, le resta importancia o miente sobre la suya.",
    re: [/cuantos anos tienes/, /la edad (no importa|es solo un numero)/, /(eres|pareces) muy madur[oa]/] },
  { id: "vigilancia", label: "Sondeo de supervisión adulta", weight: 2,
    help: "Pregunta si está a solas, quién revisa su móvil, horarios de los padres.",
    re: [/estas sol[oa]\b/, /(tus padres|tu madre|tu padre)\b.{0,30}\b(revisan?|miran?|estan en casa)/, /(a que hora|cuando) (vuelven|llegan) tus padres/] },
  { id: "aislamiento", label: "Aislamiento y dependencia emocional", weight: 2,
    help: "«Solo yo te entiendo», enfrentamiento con familia o amistades.",
    re: [/(solo yo|nadie mas que yo) te (entiend|quiere|escucha)/, /(tus padres|tus amigos) no te (entienden|quieren)/, /no confies en (nadie|ellos)/] },
  { id: "sexual", label: "Conversación de contenido sexual", weight: 4, critical: true,
    help: "Preguntas o comentarios sexuales, envío de material para adultos.",
    re: [/\b(porno|eres virgen|has tenido sexo|te has tocado)\b/] },
];

const EVIDENCE = [
  ["No borres ni bloquees todavía", "Conserva el chat original en el dispositivo. Silencia si lo necesitas. Antes de bloquear, captura todo."],
  ["No respondas ni confrontes", "No avises de que vas a denunciar y no te hagas pasar por la víctima."],
  ["URL y nombre del perfil", "Captura el perfil completo: URL, nombre de usuario, ID numérico (cambiar el alias es fácil, el ID no)."],
  ["Fecha y hora visibles", "Cada captura debe mostrar marcas de tiempo. Anota la zona horaria y la fecha de captura."],
  ["Contexto sin recortar", "Pantalla completa, sin recortes, filtros ni anotaciones. Solapa mensajes entre capturas consecutivas."],
  ["Grabación de pantalla continua", "Graba navegando desde el perfil hasta la conversación para acreditar que están vinculados."],
  ["Archivos originales intactos", "Guarda los ficheros tal como se generaron. No los reenvíes por mensajería: se comprimen y pierden metadatos."],
  ["Exporta la conversación", "Usa la función de exportar chat o descargar datos de la plataforma, si existe."],
  ["Copia de seguridad privada", "Duplica en una memoria USB o disco. Nunca lo publiques ni lo compartas en redes."],
  ["Registro de custodia", "Apunta quién capturó, cuándo, con qué dispositivo y dónde se guarda cada copia."],
  ["Entrega el dispositivo si lo piden", "Las capturas pueden impugnarse. El dispositivo original permite el cotejo pericial."],
];

const CHANNELS = [
  { name: "Policía Nacional · Oficina Virtual de Denuncias", url: "https://denuncias.policia.es/",
    note: "No todos los delitos admiten denuncia en línea. Si afecta a un menor o es de carácter sexual, acude a una comisaría o llama al 091." },
  { name: "Policía Nacional · Portal oficial", url: "https://www.policia.es/",
    note: "Información y colaboración ciudadana, incluidas las unidades de ciberdelincuencia." },
  { name: "Guardia Civil · Ciberdelincuencia (delitos telemáticos)", url: "https://web.guardiacivil.es/es/institucional/conocenos/especialidades/gdt/",
    note: "Página oficial de la especialidad contra la delincuencia en Internet." },
  { name: "Guardia Civil · Sede electrónica, denuncia telemática", url: "https://guardiacivil.sede.gob.es/categoria?idCat=100375",
    note: "Solo para ciertos tipos de hechos. En casos con menores, acude a un puesto o llama al 062." },
  { name: "INCIBE · Tu Ayuda en Ciberseguridad (017)", url: "https://www.incibe.es/linea-de-ayuda-en-ciberseguridad",
    note: "Orientación gratuita y confidencial. No sustituye a la denuncia." },
  { name: "Fundación ANAR · 900 20 20 10", url: "https://www.anar.org/",
    note: "Ayuda a niños, niñas, adolescentes y sus familias." },
];

const PHONES = [["112", "Emergencias"], ["091", "Policía Nacional"], ["062", "Guardia Civil"], ["017", "INCIBE"]];

const TABS = [
  ["analisis", "Analizador", ScanSearch],
  ["evidencias", "Evidencias", ClipboardCheck],
  ["informe", "Informe PDF", FileText],
  ["canales", "Canales oficiales", Landmark],
];

const EMPTY_FORM = {
  platform: "", suspectId: "", profileUrl: "", firstContact: "", lastContact: "",
  victimAge: "", reporter: "", description: "", attachments: "",
};

/* ───────────── Lógica ───────────── */

const normalize = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function analyze(text, checked) {
  const t = normalize(text);
  const found = PATTERNS.flatMap((p) => {
    const inText = p.re.some((r) => r.test(t));
    const manual = checked.has(p.id);
    if (!inText && !manual) return [];
    return [{ ...p, source: manual && inText ? "marcado y texto" : manual ? "marcado" : "texto" }];
  });
  const score = found.reduce((n, p) => n + p.weight, 0);
  const level = found.some((p) => p.critical) || score >= 8 ? "Crítico" : found.length > 0 ? "Moderado" : "Bajo";
  return { found, level };
}

const LEVELS = {
  "Bajo": { box: "border-emerald-200 bg-emerald-50 text-emerald-700", bar: "bg-emerald-400", width: "w-1/4",
    advice: "No se detectan señales.Esto NO garantiza que no exista riesgo: si algo te preocupa, consulta (017)." },
  "Moderado": { box: "border-amber-200 bg-amber-50 text-amber-800", bar: "bg-amber-400", width: "w-3/5",
    advice: "Hay señales de alerta. Habla con el menor sin culparle, conserva las evidencias y pide orientación (017 / ANAR)." },
  "Crítico": { box: "border-rose-200 bg-rose-50 text-rose-800", bar: "bg-rose-500", width: "w-full",
    advice: "Señales graves. Preserva las pruebas y contacta ya con 091 o 062. Si hay peligro inmediato, 112." },
};

const fmtDate = (v) => (v ? v.split("-").reverse().join("/") : "No consta");

function buildTemplate(f) {
  return `ASUNTO: Comunicación de posible acoso digital / grooming a un menor

A la atención de la unidad de ciberdelincuencia:

Pongo en su conocimiento los siguientes hechos:
- Plataforma: ${f.platform || "[plataforma]"}
- Usuario o ID del perfil: ${f.suspectId || "[ID]"}
- URL del perfil: ${f.profileUrl || "[URL]"}
- Primer contacto: ${f.firstContact ? fmtDate(f.firstContact) : "[fecha]"}
- Último contacto: ${f.lastContact ? fmtDate(f.lastContact) : "[fecha]"}
- Edad de la persona afectada: ${f.victimAge || "[edad]"}

Descripción de los hechos:
${f.description || "[describa lo ocurrido en orden cronológico]"}

Conservo las evidencias originales sin modificar y las pongo a su disposición.
Solicito que se me indiquen los pasos a seguir.

Nombre y contacto: ${f.reporter || "[completar]"}`;
}

/* ───────────── Componentes base ───────────── */

const inputCls = "w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-800 placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-400";
// Sin autocompletado ni corrector (algunos correctores "mejorados" envían el texto a la nube).
const privateProps = { autoComplete: "off", spellCheck: false, translate: "no" };

const Card = ({ className = "", children }) => (
  <section className={`rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm ${className}`}>{children}</section>
);

const Btn = ({ primary, className = "", ...props }) => (
  <button type="button" className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-slate-500 ${primary ? "bg-slate-900 text-white shadow-sm hover:bg-slate-800" : "border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"} ${className}`} {...props} />
);

function CopyButton({ text, label = "Copiar" }) {
  const [status, setStatus] = useState("");
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Alternativa para navegadores que bloquean la API en archivos locales
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    }
    setStatus(ok ? "Copiado" : "No se pudo copiar: selecciona el texto");
    setTimeout(() => setStatus(""), 2500);
  };
  return (
    <Btn primary onClick={copy}>
      {status === "Copiado" ? <Check size={16} /> : <Copy size={16} />}
      <span aria-live="polite">{status || label}</span>
    </Btn>
  );
}

const Field = ({ label, wide, children }) => (
  <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>
    <span className="mb-1 block">{label}</span>
    {children}
  </label>
);

/* ───────────── Módulo 1 ───────────── */

function Analyzer({ text, setText, checked, setChecked, result, goEvidence }) {
  const toggle = (id) => {
    const next = new Set(checked);
    next.has(id) ? next.delete(id) : next.add(id);
    setChecked(next);
  };
  const level = LEVELS[result.level];
  const empty = !text.trim() && checked.size === 0;

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <Card>
          <h2 className="mb-1 text-base font-semibold text-slate-900">Texto a revisar</h2>
          <p className="mb-3 text-sm text-slate-500">Pega mensajes recibidos. Se analizan en tu navegador y no se incluyen en el informe.</p>
          <textarea {...privateProps} aria-label="Texto a revisar" rows={7} value={text} onChange={(e) => setText(e.target.value)} className={inputCls} placeholder="Pega aquí la conversación…" />
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Comportamientos observados</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {PATTERNS.map((p) => (
              <label key={p.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${checked.has(p.id) ? "border-slate-900 bg-slate-100" : "border-slate-200 bg-slate-50 hover:bg-slate-100"}`}>
                <input type="checkbox" checked={checked.has(p.id)} onChange={() => toggle(p.id)} className="mt-1 size-4 shrink-0 accent-slate-900" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{p.label}</span>
                  <span className="block text-xs text-slate-500">{p.help}</span>
                </span>
              </label>
            ))}
          </div>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card className="lg:sticky lg:top-4">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Nivel de alerta</h2>
          {empty ? (
            <p className="text-sm text-slate-500">Pega un texto o marca una casilla para ver el resultado.</p>
          ) : (
            <div aria-live="polite">
              <div className={`rounded-xl border p-4 ${level.box}`}>
                <p className="text-3xl font-bold">{result.level}</p>
                <div className="my-3 h-2 rounded-full bg-slate-200/70"><div className={`h-2 rounded-full transition-all ${level.bar} ${level.width}`} /></div>
                <p className="text-sm">{level.advice}</p>
              </div>
              <h3 className="mb-2 mt-4 text-sm font-semibold text-slate-700">Patrones detectados ({result.found.length})</h3>
              <ul className="space-y-2">
                {result.found.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                    <span>{p.label}</span>
                    <span className="shrink-0 text-xs text-slate-500">{p.source}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-900">Pauta de actuación</h3>
            <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
              <li><strong>No respondas ni confrontes.</strong></li>
              <li><strong>No borres el chat.</strong> Captura las pruebas antes de bloquear.</li>
              <li><strong>Pide ayuda:</strong> 091, 062 o 017.</li>
            </ul>
            <Btn primary className="mt-3 w-full" onClick={goEvidence}>Ir a la guía de evidencias</Btn>
          </div>
          <p className="mt-4 text-xs text-slate-500">Detección orientativa por palabras clave en español: puede fallar o dar falsos positivos. No es un diagnóstico ni una prueba.</p>
        </Card>
      </div>
    </div>
  );
}

/* ───────────── Módulo 2 ───────────── */

function Evidence({ done, setDone }) {
  const toggle = (i) => {
    const next = new Set(done);
    next.has(i) ? next.delete(i) : next.add(i);
    setDone(next);
  };
  return (
    <Card>
      <h2 className="text-base font-semibold text-slate-900">Guía forense de evidencias</h2>
      <p className="mb-3 text-sm text-slate-500">Buenas prácticas para preservar la prueba. Su validez la decide el juzgado: ningún paso la garantiza.</p>
      <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
        <strong>Si hay imágenes sexuales de un menor:</strong> no las captures, copies ni reenvíes. Deja el dispositivo como está y llévalo a la Policía o Guardia Civil.
      </p>
      <div className="mb-1 flex justify-between text-sm text-slate-700"><span>Progreso</span><span>{done.size} / {EVIDENCE.length}</span></div>
      <div className="mb-4 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-slate-900 transition-all" style={{ width: `${(done.size / EVIDENCE.length) * 100}%` }} /></div>
      <ol className="space-y-2">
        {EVIDENCE.map(([title, detail], i) => (
          <li key={title}>
            <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${done.has(i) ? "border-slate-400 bg-slate-100" : "border-slate-200 bg-white hover:border-slate-300"}`}>
              <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} className="mt-1 size-4 shrink-0 accent-slate-900" />
              <span>
                <span className="block font-semibold text-slate-900">{i + 1}. {title}</span>
                <span className="block text-sm text-slate-500">{detail}</span>
              </span>
            </label>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ───────────── Módulo 3 ───────────── */

function ReportDocument({ form, result, hasAnalysis, done }) {
  const H = ({ children }) => <h3 className="mb-2 mt-5 border-b border-slate-300 pb-1 text-sm font-bold uppercase tracking-wide">{children}</h3>;
  const rows = [
    ["Plataforma", form.platform],
    ["Usuario / ID sospechoso", form.suspectId],
    ["URL del perfil", form.profileUrl],
    ["Primer contacto", form.firstContact && fmtDate(form.firstContact)],
    ["Último contacto", form.lastContact && fmtDate(form.lastContact)],
    ["Edad de la persona afectada", form.victimAge],
    ["Persona que informa", form.reporter],
  ];
  return (
    <article className="break-words bg-white p-8 text-[13px] leading-relaxed text-slate-900 print:p-0">
      <p className="text-xs font-bold uppercase text-rose-700">Confidencial · Entregar solo a autoridades o asesoría legal</p>
      <h2 className="mt-1 text-xl font-bold">Informe de incidente de acoso digital</h2>
      <p className="text-slate-600">Generado el {new Date().toLocaleString("es-ES", { timeZoneName: "short" })}</p>

      <H>1. Datos del incidente</H>
      <table className="w-full table-fixed border-collapse">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="border-b border-slate-200 align-top">
              <th className="w-2/5 py-1 pr-3 text-left font-semibold">{k}</th>
              <td className="py-1">{v || "No consta"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <H>2. Descripción de los hechos</H>
      <p className="whitespace-pre-wrap">{form.description || "No consta"}</p>

      <H>3. Evidencias que se aportan</H>
      <p className="whitespace-pre-wrap">{form.attachments || "No consta"}</p>

      <H>4. Indicadores de riesgo observados</H>
      {hasAnalysis && result.found.length > 0 ? (
        <>
          <p>Nivel orientativo: <strong>{result.level}</strong> (valoración automática, sin valor pericial)</p>
          <ul className="list-disc pl-5">{result.found.map((p) => <li key={p.id}>{p.label}</li>)}</ul>
        </>
      ) : <p>No consta</p>}

      <H>5. Medidas de preservación declaradas</H>
      {done.size > 0 ? (
        <ul className="list-disc pl-5">{EVIDENCE.map(([t], i) => done.has(i) && <li key={t}>{t}</li>)}</ul>
      ) : <p>No consta</p>}

      <div className="mt-12 break-inside-avoid">
        <p>Firma de la persona que informa:</p>
        <div className="mt-10 w-64 border-t border-slate-500" />
      </div>
      <p className="mt-6 text-[11px] text-slate-500">Documento elaborado por un particular con una herramienta informativa. No es una denuncia presentada ni un informe pericial. La identificación de cualquier persona corresponde a las autoridades.</p>
    </article>
  );
}

function Report({ form, setForm, docProps }) {
  const bind = (k) => ({ ...privateProps, className: inputCls, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <h2 className="mb-4 text-base font-semibold text-slate-900">Datos del incidente</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Plataforma"><input {...bind("platform")} placeholder="Instagram, Roblox…" /></Field>
          <Field label="Usuario / ID sospechoso"><input {...bind("suspectId")} /></Field>
          <Field label="URL del perfil" wide><input {...bind("profileUrl")} /></Field>
          <Field label="Primer contacto"><input type="date" {...bind("firstContact")} /></Field>
          <Field label="Último contacto"><input type="date" {...bind("lastContact")} /></Field>
          <Field label="Edad de la persona afectada"><input inputMode="numeric" {...bind("victimAge")} /></Field>
          <Field label="Tu nombre y contacto (opcional)"><input {...bind("reporter")} /></Field>
          <Field label="Descripción cronológica" wide><textarea rows={6} {...bind("description")} /></Field>
          <Field label="Evidencias que aportas" wide><textarea rows={3} {...bind("attachments")} placeholder="captura_01.png (12/03, 18:40)…" /></Field>
        </div>
        <Btn primary className="mt-4 w-full" onClick={() => window.print()}><Printer size={16} /> Imprimir / guardar en PDF</Btn>
        <div className="mt-2 grid"><CopyButton text={buildTemplate(form)} label="Copiar texto para formulario" /></div>
        <p className="mt-2 text-xs text-slate-500">En el diálogo elige «Guardar como PDF». Usa un equipo de confianza y no subas el archivo a sitios públicos.</p>
      </Card>
      <div>
        <h2 className="mb-2 text-sm font-semibold text-slate-500">Vista previa en tiempo real</h2>
        <div className="overflow-hidden rounded-xl border border-slate-300 shadow-sm"><ReportDocument {...docProps} /></div>
      </div>
    </div>
  );
}

/* ───────────── Módulo 4 ───────────── */

function Channels({ form }) {
  const template = buildTemplate(form);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <h2 className="mb-1 text-base font-semibold text-slate-900">Canales oficiales (España)</h2>
        <p className="mb-3 text-sm text-slate-500">Comprueba el dominio en la barra de direcciones antes de introducir datos.</p>
        <ul className="space-y-3">
          {CHANNELS.map((c) => (
            <li key={c.url}>
              <a href={c.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="block rounded-xl border border-slate-200 bg-slate-50 p-4 hover:border-slate-400">
                <span className="flex items-start justify-between gap-2 text-sm font-semibold text-slate-900">{c.name}<ExternalLink size={16} className="shrink-0" /></span>
                <span className="block break-all text-xs text-slate-500">{new URL(c.url).hostname}</span>
                <span className="mt-1 block text-sm text-slate-500">{c.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-1 text-base font-semibold text-slate-900">Plantilla de copia rápida</h2>
        <p className="mb-3 text-sm text-slate-500">Se rellena con los datos del Módulo 3.</p>
        <pre translate="no" className="mb-3 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">{template}</pre>
        <CopyButton text={template} label="Copiar plantilla" />
      </Card>
    </div>
  );
}

/* ───────────── App ───────────── */

export default function App() {
  // Todo el estado vive solo en memoria: al cerrar o recargar la pestaña desaparece.
  const [tab, setTab] = useState("analisis");
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(new Set());
  const [done, setDone] = useState(new Set());
  const [form, setForm] = useState(EMPTY_FORM);

  const result = analyze(text, checked);
  const docProps = { form, result, done, hasAnalysis: Boolean(text.trim()) || checked.size > 0 };

  const wipe = () => {
    if (!window.confirm("¿Borrar todos los datos introducidos? No se puede deshacer.")) return;
    setText(""); setChecked(new Set()); setDone(new Set()); setForm(EMPTY_FORM);
  };

  return (
    <>
      <div className="min-h-screen bg-[#FAFAFA] text-slate-800 antialiased print:hidden">
        <header className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-slate-900 text-white"><ShieldCheck size={20} /></div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">Evidentia</h1>
                <p className="text-xs text-slate-500">Preservación de evidencias y análisis de riesgo digital</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {PHONES.map(([n, who]) => (
                <a key={n} href={`tel:${n}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:border-slate-400">
                  <Phone size={13} /><strong className="text-slate-900">{n}</strong><span className="text-slate-500">{who}</span>
                </a>
              ))}
              <Btn onClick={wipe}><Trash2 size={14} /> Borrar todo</Btn>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-6 py-8">
          <div role="note" className="mb-8 flex items-start gap-3 rounded-xl bg-slate-900 p-5 shadow-sm">
            <Lock size={18} className="mt-0.5 shrink-0 text-emerald-400" />
            <div className="text-sm">
              <p className="font-medium text-white">Todo se procesa en tu navegador. Nada se guarda ni se envía.</p>
              <p className="mt-1 text-xs text-slate-300">Herramienta preventiva e informativa: no sustituye a la policía ni al asesoramiento legal. No publiques datos ni imágenes de nadie: denuncia.</p>
            </div>
          </div>

          <nav className="mb-8 flex gap-6 overflow-x-auto border-b border-slate-200">
            {TABS.map(([id, label, Icon], i) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors ${tab === id ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                <Icon size={16} />{i + 1}. {label}
              </button>
            ))}
          </nav>

          <main>
            {tab === "analisis" && <Analyzer {...{ text, setText, checked, setChecked, result }} goEvidence={() => setTab("evidencias")} />}
            {tab === "evidencias" && <Evidence done={done} setDone={setDone} />}
            {tab === "informe" && <Report form={form} setForm={setForm} docProps={docProps} />}
            {tab === "canales" && <Channels form={form} />}
          </main>
        </div>
        <footer className="mt-12 border-t border-slate-200/80 bg-white py-6 text-center text-xs text-slate-500">
          Evidentia · Preservación de evidencias digitales · Sin servidor
        </footer>
      </div>
      <div className="hidden print:block"><ReportDocument {...docProps} /></div>
    </>
  );
}
