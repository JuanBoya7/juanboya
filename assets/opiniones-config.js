// Configuración pública de Firebase (proyecto de opiniones, separado del registro clínico).
// La clave web no es secreta: el acceso lo controlan las reglas de Firestore.
window.OPINIONES = {
  minimo: 10,
  version: "2026-12",
  firebase: {
    apiKey: "AIzaSyBgJJza1KlwEF__fQOZPjqh-W3dMMQlMVk",
    authDomain: "opiniones-jb.firebaseapp.com",
    projectId: "opiniones-jb",
    appId: "1:690160354602:web:bebaba1cbfe0b85bf20a53"
  }
};
// Pruebas en el equipo: ?emulador=1 con el emulador de Firebase encendido.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("emulador")) {
  window.OPINIONES.emulador = true;
  window.OPINIONES.firebase = { apiKey: "demo", authDomain: "demo.local", projectId: "demo-opiniones", appId: "demo" };
}
window.OPINIONES.activo = window.OPINIONES.firebase.projectId !== "PENDIENTE";
window.OPINIONES.rest = (window.OPINIONES.emulador ? "http://127.0.0.1:8088" : "https://firestore.googleapis.com")
  + "/v1/projects/" + window.OPINIONES.firebase.projectId + "/databases/(default)/documents";
