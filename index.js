const express = require("express");
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzhHt82IFZBxFoDno6vNojNsPfuAvWN30g-qoD1trCayWvuhlqpkwzvsv9JhJpVwkGlhg/exec";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

function parsearMensaje(textoOriginal = "") {
  const texto = String(textoOriginal).trim();
  const lower = texto.toLowerCase();

  const matchMonto = texto.match(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)/);
  let monto = 0;
  if (matchMonto) {
    const limpio = matchMonto[1].replace(/\./g, "").replace(",", ".");
    monto = Math.round(Number(limpio)) || 0;
  }

  let tipo = "Gasto";
  let estado = "Gastado";
  if (/\b(saque|retire|retiré|sacar ahorro)\b/.test(lower)) {
    tipo = "Sacar Ahorro";
    estado = "Sacado de ahorro";
  } else if (/\b(ahorro|ahorre|ahorré|guardar|money market|bolsillo)\b/.test(lower)) {
    tipo = "Guardar Ahorro";
    estado = "Ahorrado";
  } else if (/\b(sueldo|ingreso|me entro|me entró|regalo|abono|pago)\b/.test(lower)) {
    tipo = "Ingreso";
    estado = "En cuenta";
  }

  let categoria = "General";
  if (/pasaje|metro|micro|bip|uber/.test(lower)) categoria = "Pasajes";
  else if (/colacion|colación|almuerzo|comida|super|pan/.test(lower)) categoria = "Colación";
  else if (/sueldo/.test(lower)) categoria = "Sueldo";
  else if (/regalo/.test(lower)) categoria = "Regalo";
  else if (/money market/.test(lower)) categoria = "Money Market";
  else if (/bolsillo/.test(lower)) categoria = "Bolsillo";
  else if (tipo === "Ingreso") categoria = "Ingreso";
  else if (tipo === "Guardar Ahorro" || tipo === "Sacar Ahorro") categoria = "Ahorro";

  let mes = "";
  for (const m of MESES) {
    if (new RegExp(`\\b${m}\\b`).test(lower)) {
      mes = m.charAt(0).toUpperCase() + m.slice(1);
      break;
    }
  }

  return {
    tipo,
    categoria,
    monto,
    detalle: texto,
    mes,
    estado
  };
}

app.get("/", (req, res) => {
  res.send("Bot finanzas activo");
});

app.post("/webhook", async (req, res) => {
  try {
    const mensaje = req.body.mensaje || req.body.text || req.body.body || "";
    if (!mensaje || !String(mensaje).trim()) {
      return res.status(400).json({ ok: false, error: "Falta el texto del mensaje" });
    }

    const payload = parsearMensaje(mensaje);

    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });

    const resultadoScript = await response.json();

    if (!resultadoScript.ok) {
      return res.status(500).json({ ok: false, error: resultadoScript.error || "Error en Apps Script" });
    }

    return res.json({
      ok: true,
      confirmacion: `Anotado en ${resultadoScript.mes}: ${resultadoScript.tipo} de $${resultadoScript.monto} (${payload.categoria})`,
      registro: resultadoScript
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en puerto ${PORT}`);
});
