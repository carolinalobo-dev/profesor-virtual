/*
 * Modo demo: responde las llamadas a la API con datos grabados de la app real
 * (window.__DEMO__ lo define demo-datos.js). Se carga antes que la app.
 * Así el frontend funciona publicado en GitHub Pages, sin backend.
 */
(function () {
  var D = window.__DEMO__ || { respuestas: {}, storage: {} };

  // Sesión iniciada para entrar directo a la app
  try {
    Object.keys(D.storage || {}).forEach(function (k) {
      if (localStorage.getItem(k) === null) localStorage.setItem(k, D.storage[k]);
    });
  } catch (e) {}

  function esApi(u) { return (/\/api(\/|$)/.test(u.pathname) && !/\.[a-z]{2,4}$/i.test(u.pathname)) || /\/socket\.io\//.test(u.pathname); }
  function clave(metodo, u) { return metodo.toUpperCase() + " " + u.pathname.replace(/^.*?(\/api\/)/, "$1") + u.search; }
  function responder(metodo, url, cuerpo) {
    var u = new URL(url, location.href);
    if (/\/socket\.io\//.test(u.pathname)) return { status: 404, body: "" };
    var k = clave(metodo, u), r = D.respuestas;
    // Respuestas calculadas (por ejemplo, un chat que contesta según el mensaje)
    var m = (D.manejadores || {})[k.split("?")[0]] || (D.manejadores || {})[k.split("?")[0].replace(/\/[0-9a-f-]{8,}(?=\/|$)/gi, "/:id")];
    if (m) { var datos = null; try { datos = cuerpo ? JSON.parse(cuerpo) : null; } catch (e) {} return { status: 200, body: JSON.stringify(m(datos, u, metodo)) }; }
    if (r[k]) return r[k];
    var sinQuery = k.split("?")[0];
    for (var key in r) if (key.split("?")[0] === sinQuery) return r[key];
    // Rutas con un id distinto al grabado: se busca la misma forma de ruta
    var forma = sinQuery.replace(/\/[0-9a-f-]{6,}(?=\/|$)/gi, "/:id").replace(/\/\d+(?=\/|$)/g, "/:id");
    for (var key2 in r) {
      var f2 = key2.split("?")[0].replace(/\/[0-9a-f-]{6,}(?=\/|$)/gi, "/:id").replace(/\/\d+(?=\/|$)/g, "/:id");
      if (f2 === forma) return r[key2];
    }
    if (metodo.toUpperCase() === "GET") return { status: 200, body: "[]" };
    return { status: 200, body: JSON.stringify({ ok: true, success: true, message: "Modo demo: el cambio no se guarda." }) };
  }

  // fetch
  var fetchOriginal = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input.url;
    var metodo = (init && init.method) || (input && input.method) || "GET";
    try {
      if (esApi(new URL(url, location.href))) {
        var r = responder(metodo, url, init && init.body);
        return new Promise(function (ok) {
          setTimeout(function () { ok(new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } })); }, 120);
        });
      }
    } catch (e) {}
    return fetchOriginal.apply(this, arguments);
  };

  // XMLHttpRequest (axios)
  var XHR = window.XMLHttpRequest;
  function XHRDemo() {
    var real = new XHR(), self = this, demo = null, cabeceras = {};
    ["onload", "onerror", "onreadystatechange", "onabort", "ontimeout", "onloadend", "upload"].forEach(function (p) { self[p] = p === "upload" ? real.upload : null; });
    this.open = function (metodo, url) {
      try { var u = new URL(url, location.href); if (esApi(u)) { demo = { metodo: metodo, url: url }; } } catch (e) {}
      if (!demo) return real.open.apply(real, arguments);
    };
    this.setRequestHeader = function (k, v) { if (demo) cabeceras[k] = v; else real.setRequestHeader(k, v); };
    this.getAllResponseHeaders = function () { return demo ? "content-type: application/json\r\n" : real.getAllResponseHeaders(); };
    this.getResponseHeader = function (h) { return demo ? (/content-type/i.test(h) ? "application/json" : null) : real.getResponseHeader(h); };
    this.abort = function () { if (!demo) real.abort(); };
    this.addEventListener = function (t, f) { (self["__" + t] = self["__" + t] || []).push(f); if (!demo) real.addEventListener(t, f); };
    this.removeEventListener = function () {};
    this.overrideMimeType = function () {};
    this.send = function (body) {
      if (!demo) {
        ["onload", "onerror", "onreadystatechange", "onabort", "ontimeout", "onloadend"].forEach(function (p) { if (self[p]) real[p] = function (e) { sincronizar(); self[p].call(self, e); }; });
        return real.send(body);
      }
      var r = responder(demo.metodo, demo.url, body);
      setTimeout(function () {
        self.readyState = 4; self.status = r.status; self.statusText = r.status === 200 ? "OK" : "Error";
        self.responseText = r.body; self.response = self.responseType === "json" ? JSON.parse(r.body || "null") : r.body; self.responseURL = demo.url;
        var ev = { type: "load", target: self };
        if (self.onreadystatechange) self.onreadystatechange(ev);
        (self.__readystatechange || []).forEach(function (f) { f(ev); });
        if (self.onload) self.onload(ev);
        (self.__load || []).forEach(function (f) { f(ev); });
        if (self.onloadend) self.onloadend(ev);
        (self.__loadend || []).forEach(function (f) { f(ev); });
      }, 120);
    };
    function sincronizar() {
      ["readyState", "status", "statusText", "responseText", "response", "responseURL"].forEach(function (p) { try { self[p] = real[p]; } catch (e) {} });
    }
    ["timeout", "withCredentials", "responseType"].forEach(function (p) {
      Object.defineProperty(self, p, { get: function () { return real[p]; }, set: function (v) { try { real[p] = v; } catch (e) {} } });
    });
    this.readyState = 0;
  }
  XHRDemo.UNSENT = 0; XHRDemo.OPENED = 1; XHRDemo.HEADERS_RECEIVED = 2; XHRDemo.LOADING = 3; XHRDemo.DONE = 4;
  window.XMLHttpRequest = XHRDemo;

  // Cartel discreto de demo
  document.addEventListener("DOMContentLoaded", function () {
    var c = document.createElement("div");
    c.innerHTML = '<span style="width:8px;height:8px;border-radius:50%;background:#7ee0c3;box-shadow:0 0 8px #7ee0c3"></span>' +
      "<span>Demo con datos de ejemplo · los cambios no se guardan</span>" +
      '<a href="https://carolinalobo-dev.github.io/#proyectos" style="color:#b9a7ff;font-weight:600;text-decoration:none">Portfolio de Carolina Lobo →</a>' +
      '<button aria-label="Cerrar" style="background:none;border:0;color:#9a96aa;cursor:pointer;font-size:16px;line-height:1">×</button>';
    c.setAttribute("style", "position:fixed;right:14px;bottom:14px;z-index:2147483647;display:flex;gap:10px;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 28px);" +
      "padding:10px 14px;border-radius:12px;background:rgba(15,14,20,.92);color:#e9e6f2;font:500 12.5px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px -8px rgba(0,0,0,.5);backdrop-filter:blur(6px)");
    c.querySelector("button").onclick = function () { c.remove(); };
    document.body.appendChild(c);
  });
})();
