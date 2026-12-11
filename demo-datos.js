// Datos de la demo de Profesor Virtual: mismas reglas que el backend (clasificador local + derivación obligatoria).
(function () {
  var FRECUENTE = /(fecha|entrega|clase|horario|tp\s?\d*|tarea|campus|material)/i;
  var DERIVAR = /(reclamo|disconforme|no estoy conforme|queja|injust|problema personal|pr[oó]rroga|me siento|salud|nota incorrecta)/i;
  var hace = function (min) { return new Date(Date.now() - min * 60000).toISOString(); };
  var id = function () { return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }); };
  var tickets = [
    { id: id(), studentName: "Martín Gómez", course: "JavaScript Inicial", originalMessage: "Quiero pedir una prórroga para el TP3, estuve enfermo toda la semana.", summary: "Pide prórroga del TP3 por enfermedad.", channel: "WebChat", status: "PENDING", teacherReply: null, createdAt: hace(42), resolvedAt: null },
    { id: id(), studentName: "Lucía Fernández", course: "Desarrollo Web", originalMessage: "No puedo entrar al aula virtual, me dice que mi usuario no existe.", summary: "No puede acceder al aula virtual: usuario inexistente.", channel: "WhatsApp", status: "PENDING", teacherReply: null, createdAt: hace(95), resolvedAt: null },
    { id: id(), studentName: "Sofía Ruiz", course: "Python para datos", originalMessage: "Creo que mi nota del parcial está mal cargada.", summary: "Reclama posible error en la nota del parcial.", channel: "Email", status: "RESOLVED", teacherReply: "Hola Sofía, lo revisé y tenías razón: ya corregí la nota. ¡Gracias por avisar!", createdAt: hace(1440), resolvedAt: hace(1300) }
  ];
  var stats = { total: 14, ia: 11 };
  var resumen = function () {
    var deriv = stats.total - stats.ia;
    return { success: true, data: { totalInteractions: stats.total, resolvedByAI: stats.ia, derivatedToTeacher: deriv,
      resolvedByAIPercent: Math.round(stats.ia * 100 / stats.total), derivatedPercent: Math.round(deriv * 100 / stats.total) } };
  };
  window.__DEMO__ = {
    storage: {},
    respuestas: {},
    manejadores: {
      "POST /api/v1/chat/message": function (b) {
        var msg = (b && b.message) || "";
        var frecuente = FRECUENTE.test(msg) && !DERIVAR.test(msg);
        stats.total++;
        if (frecuente) { stats.ia++; return { success: true, data: { reply: "Consultá la fecha de entrega y el material en el campus virtual de tu curso.", derivated: false, ticketId: null } }; }
        var t = { id: id(), studentName: (b && b.studentName) || "Alumno", course: (b && b.course) || "", originalMessage: msg, summary: msg.slice(0, 120),
          channel: (b && b.channel) || "WebChat", status: "PENDING", teacherReply: null, createdAt: new Date().toISOString(), resolvedAt: null };
        tickets.unshift(t);
        return { success: true, data: { reply: "Tu consulta fue derivada a un docente, que te responderá a la brevedad.", derivated: true, ticketId: t.id } };
      },
      "GET /api/v1/tickets": function (b, u) {
        var estado = u.searchParams.get("status");
        return { success: true, data: tickets.filter(function (t) { return !estado || t.status === estado; }) };
      },
      "GET /api/v1/analytics/summary": function () { return resumen(); },
      "PATCH /api/v1/tickets/:id/resolve": function (b, u) {
        var tid = u.pathname.split("/").slice(-2)[0];
        var t = tickets.filter(function (x) { return x.id === tid; })[0];
        if (t) { t.status = "RESOLVED"; t.teacherReply = (b && b.teacherReply) || ""; t.resolvedAt = new Date().toISOString(); }
        return { success: true, data: t || null };
      }
    }
  };
})();
