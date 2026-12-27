import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, desdeEscena } from "../functions/api/turn.js";

const pedir = (h) => new Request("https://escena.ejemplo.pe/api/turn", { headers: h });
test("solo la propia Escena obtiene credenciales", async () => {
  assert.equal(desdeEscena(pedir({ "Sec-Fetch-Site": "same-origin" })), true);
  assert.equal(desdeEscena(pedir({ "Sec-Fetch-Site": "cross-site", Referer: "https://escena.ejemplo.pe/" })), false);
  assert.equal(desdeEscena(pedir({ Referer: "https://escena.ejemplo.pe/movil" })), true);
  assert.equal(desdeEscena(pedir({})), false);
  assert.equal((await onRequestGet({ env: {}, request: pedir({}) })).status, 403);
  assert.equal((await onRequestGet({ env: {}, request: pedir({ "Sec-Fetch-Site": "same-origin" }) })).status, 200);
});
test("las credenciales duran 4 horas y no usan el puerto 53", async () => {
  const real = globalThis.fetch; let cuerpo;
  globalThis.fetch = async (_, o) => { cuerpo = JSON.parse(o.body); return Response.json({ iceServers: { urls: ["turn:a:3478", "turn:a:53?transport=udp"], username: "u" } }); };
  try {
    const r = await (await onRequestGet({ env: { TURN_KEY_ID: "k", TURN_KEY_API_TOKEN: "t" }, request: pedir({ "Sec-Fetch-Site": "same-origin" }) })).json();
    assert.equal(cuerpo.ttl, 14400); assert.deepEqual(r.iceServers[0].urls, ["turn:a:3478"]);
  } finally { globalThis.fetch = real; }
});
