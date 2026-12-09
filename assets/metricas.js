(() => {
  "use strict";

  // ===========================================================================
  // Analítica sin cookies · Umami Cloud + eventos clínicos del embudo
  // Sitio: https://juanboya7.github.io/juanboya/
  // Privacidad: 0 cookies publicitarias, 0 datos personales (Ley 1581 / 1090).
  // ===========================================================================
  const CONFIG_METRICAS = {
    websiteId: "e9589925-fbcb-4333-9188-8f08f50fcdeb",
    scriptUrl: "https://cloud.umami.is/script.js",
    dominioProduccion: "juanboya7.github.io"
  };

  const params = new URLSearchParams(window.location.search);

  // ---------------------------------------------------------------------------
  // 1. Exclusión rápida de dispositivos propios (?soy_juan=1 / ?soy_juan=0)
  // ---------------------------------------------------------------------------
  function mostrarAvisoDiscreto(texto) {
    const pintar = () => {
      const aviso = document.createElement("div");
      aviso.textContent = texto;
      aviso.setAttribute("role", "status");
      Object.assign(aviso.style, {
        position: "fixed",
        left: "50%",
        bottom: "20px",
        transform: "translateX(-50%)",
        zIndex: "9999",
        background: "#134349",
        color: "#F4EFE6",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        fontSize: "0.86rem",
        fontWeight: "500",
        padding: "11px 18px",
        borderRadius: "999px",
        boxShadow: "0 10px 28px rgba(19, 67, 73, 0.28)",
        maxWidth: "90vw",
        textAlign: "center",
        transition: "opacity 0.3s ease"
      });
      document.body.appendChild(aviso);
      setTimeout(() => {
        aviso.style.opacity = "0";
        setTimeout(() => aviso.remove(), 320);
      }, 3600);
    };

    if (document.body) {
      pintar();
    } else {
      document.addEventListener("DOMContentLoaded", pintar, { once: true });
    }
  }

  function limpiarParametroUrl(clave) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete(clave);
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    } catch {}
  }

  if (params.get("soy_juan") === "1") {
    try {
      localStorage.setItem("umami.disabled", "1");
    } catch {}
    limpiarParametroUrl("soy_juan");
    mostrarAvisoDiscreto("Este dispositivo quedó excluido de tus estadísticas.");
  } else if (params.get("soy_juan") === "0") {
    try {
      localStorage.removeItem("umami.disabled");
    } catch {}
    limpiarParametroUrl("soy_juan");
    mostrarAvisoDiscreto("Conteo de visitas reactivado en este dispositivo.");
  }

  let excluido = false;
  try {
    excluido = localStorage.getItem("umami.disabled") === "1";
  } catch {}

  const enProduccion = window.location.hostname === CONFIG_METRICAS.dominioProduccion;
  const modoDebug = params.get("debug_metricas") === "1";

  // Si el dispositivo está excluido o se abrió en local (sin modo debug), no cargar ni enviar
  if (excluido || (!enProduccion && !modoDebug)) {
    window.JBMetricas = {
      activo: false,
      registrarReserva: () => {},
      enviar: () => {}
    };
    return;
  }

  // ---------------------------------------------------------------------------
  // 2. Carga diferida de Umami + cola segura para eventos tempranos
  // ---------------------------------------------------------------------------
  const colaEventos = [];
  const MAX_COLA = 30;

  function enviarEvento(nombre, datos) {
    const limpio = {};
    if (datos && typeof datos === "object") {
      Object.keys(datos).forEach((k) => {
        const v = datos[k];
        if (v !== undefined && v !== null && v !== "") {
          limpio[k] = v;
        }
      });
    }

    if (modoDebug && !enProduccion) {
      console.info("[JBMetricas · debug]", nombre, limpio);
      return;
    }

    if (window.umami && typeof window.umami.track === "function") {
      try {
        window.umami.track(nombre, limpio);
      } catch {}
      return;
    }

    if (colaEventos.length < MAX_COLA) {
      colaEventos.push([nombre, limpio]);
    }
  }

  function vaciarCola() {
    if (!window.umami || typeof window.umami.track !== "function") return;
    while (colaEventos.length) {
      const [nombre, datos] = colaEventos.shift();
      try {
        window.umami.track(nombre, datos);
      } catch {}
    }
  }

  if (enProduccion && CONFIG_METRICAS.websiteId) {
    const script = document.createElement("script");
    script.defer = true;
    script.src = CONFIG_METRICAS.scriptUrl;
    script.dataset.websiteId = CONFIG_METRICAS.websiteId;
    script.dataset.domains = CONFIG_METRICAS.dominioProduccion;
    script.addEventListener("load", vaciarCola);
    document.head.appendChild(script);
  }

  // ---------------------------------------------------------------------------
  // 3. Contexto de página, origen persistente en sesión y tipo de visitante
  // ---------------------------------------------------------------------------
  function detectarPagina() {
    const ruta = (window.location.pathname || "").toLowerCase();
    if (ruta.endsWith("consulta.html")) return "consulta";
    if (ruta.endsWith("sobre-mi.html")) return "sobre-mi";
    if (ruta.endsWith("primera-consulta.html")) return "primera-consulta";
    return "inicio";
  }

  function detectarOrigenSesion() {
    const CLAVE_ORIGEN = "jb_origen_sesion";
    const utmSource = (params.get("utm_source") || "").trim().toLowerCase();
    const utmMedium = (params.get("utm_medium") || "").trim().toLowerCase();

    if (utmSource) {
      const etiqueta = utmMedium ? `${utmSource}/${utmMedium}` : utmSource;
      try {
        sessionStorage.setItem(CLAVE_ORIGEN, etiqueta);
      } catch {}
      return etiqueta;
    }

    try {
      const guardado = sessionStorage.getItem(CLAVE_ORIGEN);
      if (guardado) return guardado;
    } catch {}

    let inferido = "directo";
    if (document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname.toLowerCase();
        if (refHost.includes("instagram.")) inferido = "instagram";
        else if (refHost.includes("tiktok.")) inferido = "tiktok";
        else if (refHost.includes("facebook.") || refHost.includes("fb.")) inferido = "facebook";
        else if (refHost.includes("whatsapp.") || refHost.includes("wa.me")) inferido = "whatsapp";
        else if (refHost.includes("cal.com")) inferido = "calcom";
        else if (refHost.includes("google.")) inferido = "google";
        else if (refHost !== window.location.hostname) inferido = refHost.replace(/^www\./, "");
      } catch {}
    }

    try {
      sessionStorage.setItem(CLAVE_ORIGEN, inferido);
    } catch {}
    return inferido;
  }

  function detectarTipoVisitante() {
    if (params.get("inicio") === "1") return "nuevo";
    if (params.get("seguimiento") === "1") return "seguimiento";
    try {
      if (localStorage.getItem("jb_paquete_inicial_usado") === "1") return "seguimiento";
    } catch {}
    return "nuevo";
  }

  function leerEstadoConsulta() {
    const btnPlan = document.querySelector(".js-seg-plan.activo");
    const btnMod = document.querySelector(".js-seg-mod.activo");
    const plan = btnPlan ? btnPlan.dataset.plan : undefined;
    const modRaw = btnMod ? btnMod.dataset.mod || "" : "";
    const modalidad = modRaw
      ? modRaw.toLowerCase().startsWith("online")
        ? "online"
        : "presencial"
      : undefined;
    return { plan, modalidad };
  }

  const PAGINA = detectarPagina();
  const ORIGEN = detectarOrigenSesion();
  const TIPO_VISITANTE = detectarTipoVisitante();
  const CARGA_TS = Date.now();

  // API pública para hooks puntuales (como postMessage de Cal.com)
  window.JBMetricas = {
    activo: true,
    enviar: enviarEvento,
    registrarReserva(plan, modalidadRaw) {
      const modalidad =
        modalidadRaw && String(modalidadRaw).toLowerCase().startsWith("online")
          ? "online"
          : "presencial";
      enviarEvento("reserva_calcom", {
        plan: plan || "individual",
        modalidad,
        origen: ORIGEN,
        tipo_visitante: TIPO_VISITANTE
      });
    }
  };

  // ---------------------------------------------------------------------------
  // 4. Tiempo activo real por página (y tiempo específico mirando #tarifas)
  // ---------------------------------------------------------------------------
  let msActivosPagina = 0;
  let inicioActivoPagina = document.visibilityState === "visible" ? Date.now() : null;

  let msActivosTarifas = 0;
  let inicioActivoTarifas = null;
  let tarifasEnPantalla = false;

  function pausarCronometros() {
    const ahora = Date.now();
    if (inicioActivoPagina !== null) {
      msActivosPagina += Math.max(0, ahora - inicioActivoPagina);
      inicioActivoPagina = null;
    }
    if (inicioActivoTarifas !== null) {
      msActivosTarifas += Math.max(0, ahora - inicioActivoTarifas);
      inicioActivoTarifas = null;
    }
  }

  function reanudarCronometros() {
    const ahora = Date.now();
    if (document.visibilityState !== "visible") return;
    if (inicioActivoPagina === null) inicioActivoPagina = ahora;
    if (tarifasEnPantalla && inicioActivoTarifas === null) inicioActivoTarifas = ahora;
  }

  function clasificarRango(segundos) {
    if (segundos < 15) return "<15s";
    if (segundos < 45) return "15-45s";
    if (segundos < 120) return "45s-2m";
    if (segundos < 300) return "2-5m";
    return ">5m";
  }

  let tiempoEnviado = false;
  function enviarTiempoActivo() {
    if (tiempoEnviado) return;
    pausarCronometros();
    const segundos = Math.round(msActivosPagina / 1000);
    if (segundos < 3) {
      reanudarCronometros();
      return;
    }
    tiempoEnviado = true;

    const payload = {
      pagina: PAGINA,
      rango: clasificarRango(segundos),
      segundos,
      origen: ORIGEN,
      tipo_visitante: TIPO_VISITANTE
    };

    if (PAGINA === "consulta") {
      const segTarifas = Math.round(msActivosTarifas / 1000);
      if (segTarifas >= 2) {
        payload.seg_tarifas = segTarifas;
        payload.rango_tarifas = clasificarRango(segTarifas);
      }
    }

    enviarEvento("tiempo_pagina", payload);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      enviarTiempoActivo();
    } else {
      reanudarCronometros();
    }
  });

  window.addEventListener("pagehide", enviarTiempoActivo);

  // ---------------------------------------------------------------------------
  // 5. Inicialización de observadores y eventos de intención del embudo
  // ---------------------------------------------------------------------------
  function inicializarEventos() {
    // A. Enlaces de WhatsApp en cualquiera de las 4 páginas
    document.querySelectorAll('a[href*="wa.me"]').forEach((enlace) => {
      enlace.addEventListener("click", () => {
        let ubicacion = PAGINA;
        if (enlace.id === "enlace-whatsapp-hero") ubicacion = "consulta_hero";
        else if (enlace.id === "btn-agendar-wa") ubicacion = "consulta_agenda";
        else if (enlace.id === "btn-comprobante-wa") ubicacion = "consulta_comprobante";
        else if (PAGINA === "inicio") ubicacion = "hub";
        else if (PAGINA === "primera-consulta") ubicacion = "primera_consulta";

        const extra = PAGINA === "consulta" ? leerEstadoConsulta() : {};
        enviarEvento("clic_whatsapp", {
          ubicacion,
          plan: extra.plan,
          modalidad: extra.modalidad,
          origen: ORIGEN,
          tipo_visitante: TIPO_VISITANTE
        });
      });
    });

    // B. Hub principal (index.html)
    if (PAGINA === "inicio") {
      document.querySelectorAll(".hub-lista a, .redes-fila a").forEach((enlace) => {
        enlace.addEventListener("click", () => {
          const href = (enlace.getAttribute("href") || "").toLowerCase();
          let destino = "otro";
          if (href.includes("consulta.html#pago")) destino = "datos_pago";
          else if (href.includes("consulta.html")) destino = "agendar_y_tarifas";
          else if (href.includes("sobre-mi.html")) destino = "sobre_mi";
          else if (href.includes("primera-consulta.html")) destino = "primera_consulta";
          else if (href.includes("wa.me")) destino = "whatsapp";
          else if (href.includes("instagram.com")) destino = "instagram";
          else if (href.includes("tiktok.com")) destino = "tiktok";
          else if (href.includes("cal.com")) destino = "calcom_externo";

          enviarEvento("clic_hub", {
            destino,
            origen: ORIGEN
          });
        });
      });
    }

    // C. Página de consulta, tarifas, agenda y pago (consulta.html)
    if (PAGINA === "consulta") {
      // Elección de plan desde tarjetas de tarifas o selector de agenda
      document.querySelectorAll(".js-elegir-plan").forEach((btn) => {
        btn.addEventListener("click", () => {
          enviarEvento("elegir_plan", {
            plan: btn.dataset.plan || "individual",
            zona: "tarifas",
            origen: ORIGEN,
            tipo_visitante: TIPO_VISITANTE
          });
        });
      });

      document.querySelectorAll(".js-seg-plan").forEach((btn) => {
        btn.addEventListener("click", () => {
          enviarEvento("elegir_plan", {
            plan: btn.dataset.plan || "individual",
            zona: "agenda",
            origen: ORIGEN,
            tipo_visitante: TIPO_VISITANTE
          });
        });
      });

      // Elección de modalidad (Presencial vs. Online)
      document.querySelectorAll(".js-seg-mod").forEach((btn) => {
        btn.addEventListener("click", () => {
          const modRaw = (btn.dataset.mod || "").toLowerCase();
          enviarEvento("elegir_modalidad", {
            modalidad: modRaw.startsWith("online") ? "online" : "presencial",
            origen: ORIGEN,
            tipo_visitante: TIPO_VISITANTE
          });
        });
      });

      // Apertura del bloque de pago
      const desplegablePago = document.getElementById("desplegable-pago");
      let pagoRegistrado = false;
      if (desplegablePago) {
        const registrarAperturaPago = () => {
          if (!desplegablePago.open || pagoRegistrado) return;
          pagoRegistrado = true;
          const avisoOk = document.getElementById("aviso-reserva-ok");
          let motivo = "manual";
          if (avisoOk && avisoOk.classList.contains("visible")) {
            motivo = "tras_reserva";
          } else if (window.location.hash === "#pago" && Date.now() - CARGA_TS < 2000) {
            motivo = "enlace_directo";
          }
          const { plan, modalidad } = leerEstadoConsulta();
          enviarEvento("abrir_pago", {
            motivo,
            plan,
            modalidad,
            tipo_visitante: TIPO_VISITANTE
          });
        };

        desplegablePago.addEventListener("toggle", registrarAperturaPago);
        if (desplegablePago.open) registrarAperturaPago();
      }

      // Acciones de pago: copiar Bre-B, Nequi, monto y ampliar QR
      document.querySelectorAll(".btn-copiar").forEach((btn) => {
        btn.addEventListener("click", () => {
          let tipo = "copiar_nequi";
          if (btn.id === "btn-copiar-breb") tipo = "copiar_breb";
          else if (btn.id === "btn-copiar-monto") tipo = "copiar_monto";

          const { plan, modalidad } = leerEstadoConsulta();
          enviarEvento("accion_pago", {
            tipo,
            plan,
            modalidad,
            tipo_visitante: TIPO_VISITANTE
          });
        });
      });

      document.querySelectorAll(".js-abrir-qr").forEach((btn) => {
        btn.addEventListener("click", () => {
          const { plan, modalidad } = leerEstadoConsulta();
          enviarEvento("accion_pago", {
            tipo: "ampliar_qr",
            plan,
            modalidad,
            tipo_visitante: TIPO_VISITANTE
          });
        });
      });

      // Preguntas frecuentes abiertas
      document.querySelectorAll("#preguntas details").forEach((det) => {
        det.addEventListener("toggle", () => {
          if (!det.open) return;
          const summary = det.querySelector("summary");
          const texto = summary ? summary.textContent.trim().replace(/\s+/g, " ").slice(0, 65) : "faq";
          enviarEvento("abrir_faq", {
            pregunta: texto,
            origen: ORIGEN
          });
        });
      });

      // Visibilidad real por sección (≥ 1,5 s visible) + cronómetro dedicado de #tarifas
      const secciones = document.querySelectorAll("[data-sec]");
      if ("IntersectionObserver" in window && secciones.length) {
        const vistas = new Set();
        const temporizadores = new Map();

        const obsSec = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const sec = entry.target.dataset.sec;
              if (!sec || sec === "inicio") return;

              if (sec === "tarifas") {
                if (entry.isIntersecting) {
                  tarifasEnPantalla = true;
                  if (document.visibilityState === "visible" && inicioActivoTarifas === null) {
                    inicioActivoTarifas = Date.now();
                  }
                } else {
                  tarifasEnPantalla = false;
                  if (inicioActivoTarifas !== null) {
                    msActivosTarifas += Math.max(0, Date.now() - inicioActivoTarifas);
                    inicioActivoTarifas = null;
                  }
                }
              }

              if (entry.isIntersecting && !vistas.has(sec)) {
                if (!temporizadores.has(sec)) {
                  const idTimer = setTimeout(() => {
                    vistas.add(sec);
                    temporizadores.delete(sec);
                    enviarEvento("seccion_vista", {
                      pagina: "consulta",
                      seccion: sec,
                      origen: ORIGEN,
                      tipo_visitante: TIPO_VISITANTE
                    });
                  }, 1500);
                  temporizadores.set(sec, idTimer);
                }
              } else if (!entry.isIntersecting && temporizadores.has(sec)) {
                clearTimeout(temporizadores.get(sec));
                temporizadores.delete(sec);
              }
            });
          },
          { threshold: 0.25 }
        );

        secciones.forEach((el) => obsSec.observe(el));
      }
    }

    // D. Lectura completa en sobre-mi.html y primera-consulta.html
    if (PAGINA === "sobre-mi" || PAGINA === "primera-consulta") {
      const seccionesMain = document.querySelectorAll("main > section");
      const ultimaSeccion = seccionesMain[seccionesMain.length - 1];
      if ("IntersectionObserver" in window && ultimaSeccion) {
        let lecturaEnviada = false;
        let timerLectura = null;
        const obsFin = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting && !lecturaEnviada) {
                if (!timerLectura) {
                  timerLectura = setTimeout(() => {
                    lecturaEnviada = true;
                    obsFin.disconnect();
                    enviarEvento("lectura_completa", {
                      pagina: PAGINA,
                      origen: ORIGEN
                    });
                  }, 1500);
                }
              } else if (!entry.isIntersecting && timerLectura) {
                clearTimeout(timerLectura);
                timerLectura = null;
              }
            });
          },
          { threshold: 0.25 }
        );
        obsFin.observe(ultimaSeccion);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializarEventos, { once: true });
  } else {
    inicializarEventos();
  }
})();
