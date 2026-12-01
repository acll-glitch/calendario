/* AppStudio v4 — extraído sin cambios de appStudio_v4.html (solo el componente; sin la página de demostración). */
        'use strict';
        /* =========================================================================
           AppStudio v4 — el maquetado HTML manda; el JavaScript da el comportamiento.
           -------------------------------------------------------------------------
           Marcado reconocido (atributo data-as):
             app-studio                        raíz de una instancia (puede anidarse)
             app-studio-panel                  panel: data-id, data-title, data-icono (texto/emoji), data-dock
                                               (left|right|bottom|top), data-grupo (pestañas),
                                               data-auto-ocultar="true", data-cerrado
             app-studio-contenido-documentos   área central con pestañas
             app-studio-documento              pestaña: data-id, data-title, data-activo, data-cerrado
             app-studio-documento-cuerpo       contenido de la pestaña
             app-studio-contenido-simple       área central sin pestañas
           Editor de documentos: hasta dos grupos (◫ dividir a la derecha o abajo, Ctrl+\, o arrastrar una
             pestaña a la mitad derecha/inferior), desplazamiento sincronizado para comparar, documentos
             flotantes (⧉ en la pestaña) y área maximizada (⛶ o doble clic en una pestaña).
           Documentos nuevos: NO los ofrece el componente (no hay botón "+"). La aplicación usa
             AppStudio.instancia(el).plantillas() y comandos.ejecutar('documento.nuevo', idPlantilla):
             en contenido-documentos abre una pestaña; en contenido-simple REEMPLAZA el contenido.
             app-studio-plantilla (<template>) origen de lo nuevo: data-id, data-title, data-ext y
                                               a) contenido maquetado dentro del <template>, o
                                               b) data-componente="nombre" [data-props] → componente
                                                  (el contenido del <template> se entrega al componente)
           Atributos de la raíz: data-id (clave de guardado), data-persistir="false",
             data-compacto="640" (ancho en px de la PROPIA instancia por debajo del cual pasa a modo compacto:
             paneles como pestañas laterales desplegables y flotantes a pantalla completa; no altera el diseño guardado),
             data-ancho-izquierda, data-ancho-derecha, data-alto-inferior, data-alto-superior,
             data-puente-subir / data-puente-bajar (eventos que cruzan al Bus de afuera).
           Comportamiento declarativo en cualquier elemento de la instancia:
             data-comando="id" [data-arg] [data-comando-evento="dblclick"]
             data-seleccion='{"titulo":"…","propiedades":{…}}'  → evento seleccion:cambio
             data-component="nombre" [data-props='{…}']           → componente con comportamiento

           Lista de paneles (menú "Ver"/"Ventanas"): NO la maneja el componente; la arma la aplicación con
             AppStudio.instancia(el).paneles() → [{ id, titulo, icono, abierto, zona, autoOcultar, activo }],
             AppStudio.instancia(el).plantillas() → [{ id, titulo, ext, tipo }],
             el evento paneles:cambio { paneles } en instancia.bus y los comandos panel.abrir,
             panel.cerrar y vista.restablecer (o data-comando="panel.abrir" data-arg="id" en el maquetado).

           Tema: NO lo maneja el componente. Lo define la página o la aplicación con
             data-bs-theme="dark" | "light" (Bootstrap 5.3) en <html> o en un ancestro;
             el componente solo usa variables CSS y lo hereda.

           Arquitectura por instancia: Store (solo disposición), EventBus, contenedor DI,
           CommandService. Los componentes reciben { store, bus, servicios } y su contexto.
           ========================================================================= */
        (() => {
            /* ------------------------------------------------------------------ */
            /* §1 Utilidades                                                      */
            /* ------------------------------------------------------------------ */
            const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
            const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
            const SEP = '\u0001';
            const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
            const html = (m) => { const t = document.createElement('template'); t.innerHTML = m.trim(); return t.content.firstElementChild; };
            const debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.cancel = () => clearTimeout(t); return d; };
            const parseJSON = (txt, def) => { if (!txt) return def; try { return JSON.parse(txt); } catch (e) { console.warn('[AppStudio] JSON inválido:', txt); return def; } };
            const hora = (d = new Date()) => [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
            const shallowEqual = (a, b) => {
                if (Object.is(a, b)) return true;
                if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
                return false;
            };
            const RAIZ = '[data-as="app-studio"]';
            const duenoDe = (el) => el.closest(RAIZ);                         // instancia a la que pertenece el elemento
            const esPropio = (root, el) => !!el && duenoDe(el) === root;
            const esRaizHija = (root, el) => el.parentElement?.closest(RAIZ) === root;
            const LENGUAJES = { cs: ['csharp', 'C#'], js: ['javascript', 'JS'], html: ['html', 'HTML'], css: ['css', 'CSS'], json: ['json', 'JSON'] };
            const insigniaLenguaje = (titulo) => {
                const m = /\.([a-z0-9]+)(?:\s|$)/i.exec(titulo || '');
                const l = m && LENGUAJES[m[1].toLowerCase()];
                return l ? `<span class="as-lang as-lang-${l[0]}">${l[1]}</span>` : '';
            };

            /* ------------------------------------------------------------------ */
            /* §2 EventBus (con puente opcional entre instancias)                 */
            /* ------------------------------------------------------------------ */
            class EventBus {
                static #seq = 0;
                #h = new Map();
                id = ++EventBus.#seq;

                on(evento, fn) {
                    if (!this.#h.has(evento)) this.#h.set(evento, new Set());
                    this.#h.get(evento).add(fn);
                    return () => this.#h.get(evento)?.delete(fn);
                }

                emit(evento, payload, via = []) {
                    const hs = this.#h.get(evento);
                    if (!hs) return;
                    [...hs].forEach((fn) => { try { fn(payload, { via }); } catch (err) { console.error(`[EventBus] ${evento}`, err); } });
                }

                // Reenvía hacia `destino` los eventos indicados (una dirección); evita bucles.
                conectar(destino, eventos) {
                    const offs = eventos.map((ev) => this.on(ev, (payload, meta) => {
                        if (meta.via.includes(destino.id)) return;
                        destino.emit(ev, payload, [...meta.via, this.id]);
                    }));
                    return () => offs.forEach((off) => off());
                }
            }

            /* ------------------------------------------------------------------ */
            /* §3 Store                                                           */
            /* ------------------------------------------------------------------ */
            function createStore(reducer, inicial) {
                let state = inicial;
                let enReducer = false;
                const oyentes = new Set();
                return Object.freeze({
                    getState: () => state,
                    dispatch(accion) {
                        if (!accion || typeof accion.type !== 'string') throw new Error('Acción inválida');
                        if (enReducer) throw new Error('Un reducer no puede despachar acciones');
                        let sig;
                        try { enReducer = true; sig = reducer(state, accion); } finally { enReducer = false; }
                        if (sig === state) return accion;
                        state = sig;
                        for (const o of [...oyentes]) if (oyentes.has(o)) o();
                        return accion;
                    },
                    subscribe(selector, cb, equals = shallowEqual) {
                        let actual = selector(state);
                        const o = () => { const sig = selector(state); if (equals(actual, sig)) return; const ant = actual; actual = sig; cb(sig, ant); };
                        oyentes.add(o);
                        return () => oyentes.delete(o);
                    },
                });
            }

            /* ------------------------------------------------------------------ */
            /* §4 Estado de disposición, acciones y reducer                       */
            /*    (el contenido es del maquetado y de los componentes, no del Store) */
            /* ------------------------------------------------------------------ */
            const VERSION = 4;
            const SIMPLE = '__simple';
            const LADOS = ['left', 'right', 'bottom', 'top'];
            const ZONAS = [...LADOS, 'floating'];

            const A = Object.freeze({
                PANEL_MOVER: 'panel/mover', PANEL_CERRAR: 'panel/cerrar', PANEL_ABRIR: 'panel/abrir',
                GRUPO_MOVER: 'grupo/mover', GRUPO_ACOPLAR: 'grupo/acoplar', GRUPO_ACTIVAR: 'grupo/activar',
                GRUPO_FIJAR: 'grupo/fijar', GRUPO_MAXIMIZAR: 'grupo/maximizar', GRUPO_GEOMETRIA: 'grupo/geometria',
                GRUPO_TAMANOS: 'grupo/tamanos', MUELLE_TAMANO: 'muelle/tamano',
                FLYOUT_MOSTRAR: 'flyout/mostrar', FLYOUT_OCULTAR: 'flyout/ocultar',
                DOC_ACTIVAR: 'doc/activar', DOC_ABRIR: 'doc/abrir', DOC_CERRAR: 'doc/cerrar', DOC_AGREGAR: 'doc/agregar',
                DOC_MOVER: 'doc/mover', DOC_MODIFICADO: 'doc/modificado',
                DOC_DIVIDIR: 'doc/dividir', DOC_ORIENTACION: 'doc/orientacion', DOC_UNIR: 'doc/unirGrupos',
                DOC_PROPORCION: 'doc/proporcion', DOC_SINCRONIZAR: 'doc/sincronizar',
                DOC_FLOTAR: 'doc/flotar', DOC_ACOPLAR: 'doc/acoplar', DOC_GEOMETRIA: 'doc/geometria',
                DOC_MAX_FLOTANTE: 'doc/maximizarFlotante', DOCS_MAXIMIZAR: 'docs/maximizar',
                COMPACTO: 'ui/compacto', RESTABLECER: 'app/restablecer',
            });

            const acciones = Object.freeze({
                panelMover: (panelId, zona, grupoDestino = null, modo = null) => ({ type: A.PANEL_MOVER, panelId, zona, grupoDestino, modo }),
                panelCerrar: (panelId) => ({ type: A.PANEL_CERRAR, panelId }),
                panelAbrir: (panelId) => ({ type: A.PANEL_ABRIR, panelId }),
                grupoMover: (grupoId, zona, grupoDestino = null, modo = null) => ({ type: A.GRUPO_MOVER, grupoId, zona, grupoDestino, modo }),
                grupoAcoplar: (grupoId) => ({ type: A.GRUPO_ACOPLAR, grupoId }),
                grupoActivar: (grupoId, panelId) => ({ type: A.GRUPO_ACTIVAR, grupoId, panelId }),
                grupoFijar: (grupoId) => ({ type: A.GRUPO_FIJAR, grupoId }),
                grupoMaximizar: (grupoId) => ({ type: A.GRUPO_MAXIMIZAR, grupoId }),
                grupoGeometria: (grupoId, geo) => ({ type: A.GRUPO_GEOMETRIA, grupoId, geo }),
                grupoTamanos: (tamanos) => ({ type: A.GRUPO_TAMANOS, tamanos }),
                muelleTamano: (lado, tamano) => ({ type: A.MUELLE_TAMANO, lado, tamano }),
                flyoutMostrar: (panelId) => ({ type: A.FLYOUT_MOSTRAR, panelId }),
                flyoutOcultar: () => ({ type: A.FLYOUT_OCULTAR }),
                docActivar: (id) => ({ type: A.DOC_ACTIVAR, id }),
                docAbrir: (id) => ({ type: A.DOC_ABRIR, id }),
                docCerrar: (id) => ({ type: A.DOC_CERRAR, id }),
                docAgregar: (plantillaId, titulo, ext) => ({ type: A.DOC_AGREGAR, plantillaId, titulo, ext }),
                docMover: (id, destinoId, antes, grupo = null) => ({ type: A.DOC_MOVER, id, destinoId, antes, grupo }),
                docDividir: (id = null, orientacion = 'h') => ({ type: A.DOC_DIVIDIR, id, orientacion }),
                docOrientacion: () => ({ type: A.DOC_ORIENTACION }),
                docUnir: () => ({ type: A.DOC_UNIR }),
                docProporcion: (valor) => ({ type: A.DOC_PROPORCION, valor }),
                docSincronizar: () => ({ type: A.DOC_SINCRONIZAR }),
                docFlotar: (id) => ({ type: A.DOC_FLOTAR, id }),
                docAcoplar: (id) => ({ type: A.DOC_ACOPLAR, id }),
                docGeometria: (id, geo) => ({ type: A.DOC_GEOMETRIA, id, geo }),
                docMaximizarFlotante: (id) => ({ type: A.DOC_MAX_FLOTANTE, id }),
                docsMaximizar: () => ({ type: A.DOCS_MAXIMIZAR }),
                docModificado: (id, modificado) => ({ type: A.DOC_MODIFICADO, id, modificado }),
                compacto: (valor) => ({ type: A.COMPACTO, valor }),
                restablecer: (estado) => ({ type: A.RESTABLECER, estado }),
            });

            // Ayudantes sobre un borrador (copia) del estado
            const grupoDe = (s, pid) => Object.values(s.groups).find((g) => g.panels.includes(pid)) || null;
            const zonaDe = (s, gid) => ZONAS.find((z) => s.docks[z].includes(gid)) || null;
            const visibles = (s, g) => g.panels.filter((pid) => s.panels[pid] && !s.panels[pid].closed);
            const flotanteInicial = (n) => ({ x: 140 + (n % 6) * 30, y: 90 + (n % 6) * 30, w: 420, h: 300 });
            const insertar = (lista, id, destino, antes) => {
                const i = destino ? lista.indexOf(destino) : -1;
                if (i < 0) lista.push(id); else lista.splice(antes ? i : i + 1, 0, id);
            };
            function quitarGrupo(d, gid) {
                ZONAS.forEach((z) => { d.docks[z] = d.docks[z].filter((x) => x !== gid); });
                delete d.groups[gid];
            }
            function soltarPanel(d, pid) {
                const g = grupoDe(d, pid);
                if (!g) return;
                g.panels = g.panels.filter((x) => x !== pid);
                if (!g.panels.length) quitarGrupo(d, g.id);
                else if (g.active === pid) g.active = visibles(d, g)[0] || g.panels[0];
            }
            function crearGrupo(d, zona, panels, home) {
                const id = `g${++d.seq}`;
                d.groups[id] = {
                    id, panels, active: panels[0], pinned: true, size: 1, maximized: false, home,
                    float: zona === 'floating' ? flotanteInicial(d.docks.floating.length) : null,
                };
                return d.groups[id];
            }
            // Documentos: cada uno vive en un grupo del editor ('g1', 'g2') o en una ventana flotante.
            const GRUPOS_DOC = ['g1', 'g2'];
            const flotanteDoc = (n) => ({ x: 120 + (n % 6) * 30, y: 70 + (n % 6) * 30, w: 560, h: 380 });
            const docsEn = (d, zona) => d.docs.order.filter((id) => { const it = d.docs.items[id]; return it && !it.closed && (it.zona || 'g1') === zona; });
            function activarDoc(d, id) {
                const it = d.docs.items[id];
                if (!it) return;
                if (GRUPOS_DOC.includes(it.zona)) { d.docs.activos[it.zona] = id; d.docs.enfoque = it.zona; }
                d.docs.active = id;
            }
            function corregirDocActivo(d) {
                if (d.docs.items[SIMPLE]) { d.docs.active = SIMPLE; return; }
                const D = d.docs;
                Object.values(D.items).forEach((it) => { if (!['g1', 'g2', 'flotante'].includes(it.zona)) it.zona = 'g1'; });
                // Un grupo vacío desaparece: si g1 queda vacío, g2 pasa a ser g1.
                if (!docsEn(d, 'g1').length && docsEn(d, 'g2').length) docsEn(d, 'g2').forEach((id) => { D.items[id].zona = 'g1'; });
                if (!docsEn(d, 'g2').length) D.division = null;
                if (!D.division) Object.values(D.items).forEach((it) => { if (it.zona === 'g2') it.zona = 'g1'; });
                if (!D.division && D.enfoque === 'g2') D.enfoque = 'g1';
                for (const g of GRUPOS_DOC) { const ab = docsEn(d, g); if (!ab.includes(D.activos[g])) D.activos[g] = ab[0] || null; }
                const it = D.items[D.active];
                if (!it || it.closed) D.active = D.activos[D.enfoque] || D.activos.g1 || D.activos.g2 || docsEn(d, 'flotante')[0] || null;
            }

            function aplicar(d, a) {
                switch (a.type) {
                    case A.PANEL_MOVER: {
                        const p = d.panels[a.panelId];
                        if (!p) return false;
                        const origen = grupoDe(d, a.panelId);
                        const zonaOrigen = origen ? zonaDe(d, origen.id) : null;
                        if (a.modo === 'unir') {
                            const t = d.groups[a.grupoDestino];
                            if (!t || (origen && origen.id === t.id)) return false;
                            soltarPanel(d, a.panelId);
                            t.panels.push(a.panelId);
                            t.active = a.panelId;
                        } else {
                            if (!ZONAS.includes(a.zona)) return false;
                            if (origen && origen.panels.length === 1 && zonaOrigen === a.zona && !a.grupoDestino) return false;
                            const home = a.zona === 'floating' ? (zonaOrigen === 'floating' ? origen.home : (zonaOrigen || p.home)) : a.zona;
                            soltarPanel(d, a.panelId);
                            const g = crearGrupo(d, a.zona, [a.panelId], home);
                            insertar(d.docks[a.zona], g.id, d.groups[a.grupoDestino] ? a.grupoDestino : null, a.modo === 'antes');
                        }
                        p.closed = false;
                        if (d.ui.flyout === a.panelId) d.ui.flyout = null;
                        return true;
                    }
                    case A.GRUPO_MOVER: {
                        const g = d.groups[a.grupoId];
                        if (!g || a.grupoDestino === g.id) return false;
                        const desde = zonaDe(d, g.id);
                        if (a.modo === 'unir') {
                            const t = d.groups[a.grupoDestino];
                            if (!t) return false;
                            t.panels.push(...g.panels);
                            t.active = g.active;
                            quitarGrupo(d, g.id);
                        } else {
                            if (!ZONAS.includes(a.zona)) return false;
                            d.docks[desde] = d.docks[desde].filter((x) => x !== g.id);
                            insertar(d.docks[a.zona], g.id, d.groups[a.grupoDestino] ? a.grupoDestino : null, a.modo === 'antes');
                            if (a.zona === 'floating') {
                                g.float = g.float || flotanteInicial(d.docks.floating.length - 1);
                                if (desde !== 'floating') g.home = desde;
                            } else {
                                g.home = a.zona;
                                g.pinned = true;
                            }
                            g.maximized = false;
                        }
                        d.ui.flyout = null;
                        return true;
                    }
                    case A.GRUPO_ACOPLAR: {
                        const g = d.groups[a.grupoId];
                        if (!g) return false;
                        return aplicar(d, acciones.grupoMover(g.id, LADOS.includes(g.home) ? g.home : 'right'));
                    }
                    case A.PANEL_CERRAR: {
                        const p = d.panels[a.panelId];
                        if (!p || p.closed) return false;
                        p.closed = true;
                        const g = grupoDe(d, a.panelId);
                        if (g && g.active === a.panelId) g.active = visibles(d, g)[0] || g.active;
                        if (d.ui.flyout === a.panelId) d.ui.flyout = null;
                        return true;
                    }
                    case A.PANEL_ABRIR: {
                        const p = d.panels[a.panelId];
                        if (!p) return false;
                        let g = grupoDe(d, a.panelId);
                        if (!g) { g = crearGrupo(d, p.home, [p.id], p.home); d.docks[p.home].push(g.id); }
                        p.closed = false;
                        g.active = p.id;
                        if (LADOS.includes(zonaDe(d, g.id)) && (!g.pinned || d.ui.compacto)) d.ui.flyout = p.id;
                        return true;
                    }
                    case A.GRUPO_ACTIVAR: {
                        const g = d.groups[a.grupoId];
                        if (!g || g.active === a.panelId || !g.panels.includes(a.panelId)) return false;
                        g.active = a.panelId;
                        return true;
                    }
                    case A.GRUPO_FIJAR: {
                        const g = d.groups[a.grupoId];
                        if (!g) return false;
                        g.pinned = !g.pinned;
                        d.ui.flyout = null;
                        return true;
                    }
                    case A.GRUPO_MAXIMIZAR: {
                        const g = d.groups[a.grupoId];
                        if (!g) return false;
                        g.maximized = !g.maximized;
                        return true;
                    }
                    case A.GRUPO_GEOMETRIA: {
                        const g = d.groups[a.grupoId];
                        if (!g) return false;
                        const f = { ...(g.float || flotanteInicial(0)), ...a.geo };
                        if (g.float && ['x', 'y', 'w', 'h'].every((k) => g.float[k] === f[k])) return false;
                        g.float = f;
                        return true;
                    }
                    case A.GRUPO_TAMANOS: {
                        let cambio = false;
                        for (const [gid, t] of Object.entries(a.tamanos || {})) {
                            if (d.groups[gid] && d.groups[gid].size !== t) { d.groups[gid].size = t; cambio = true; }
                        }
                        return cambio;
                    }
                    case A.MUELLE_TAMANO:
                        if (!LADOS.includes(a.lado) || d.sizes[a.lado] === a.tamano) return false;
                        d.sizes[a.lado] = a.tamano;
                        return true;
                    case A.FLYOUT_MOSTRAR: {
                        const g = grupoDe(d, a.panelId);
                        if (!g || (g.pinned && !d.ui.compacto) || d.ui.flyout === a.panelId) return false;
                        d.ui.flyout = a.panelId;
                        return true;
                    }
                    case A.COMPACTO:
                        if (!!d.ui.compacto === !!a.valor) return false;
                        d.ui.compacto = !!a.valor;
                        d.ui.flyout = null;
                        return true;
                    case A.FLYOUT_OCULTAR:
                        if (!d.ui.flyout) return false;
                        d.ui.flyout = null;
                        return true;
                    case A.DOC_ACTIVAR: {
                        const it = d.docs.items[a.id];
                        if (!it || it.closed) return false;
                        if (d.docs.active === a.id && (!GRUPOS_DOC.includes(it.zona) || (d.docs.enfoque === it.zona && d.docs.activos[it.zona] === a.id))) return false;
                        activarDoc(d, a.id);
                        return true;
                    }
                    case A.DOC_ABRIR: {
                        const it = d.docs.items[a.id];
                        if (!it) return false;
                        if (it.closed && it.zona !== 'flotante') it.zona = d.docs.enfoque || 'g1';
                        it.closed = false;
                        corregirDocActivo(d);
                        activarDoc(d, a.id);
                        return true;
                    }
                    case A.DOC_CERRAR: {
                        const it = d.docs.items[a.id];
                        if (!it || it.closed) return false;
                        if (it.plantillaId) {
                            delete d.docs.items[a.id];
                            d.docs.order = d.docs.order.filter((x) => x !== a.id);
                        } else {
                            it.closed = true;
                            it.modified = false;
                            it.maximized = false;
                        }
                        corregirDocActivo(d);
                        return true;
                    }
                    case A.DOC_AGREGAR: {
                        const n = ++d.seq;
                        const titulo = a.ext ? `Archivo${n}.${a.ext}` : `${a.titulo} ${n}`;
                        if (d.docs.items[SIMPLE]) {   // contenido-simple: reemplaza
                            Object.assign(d.docs.items[SIMPLE], { title: titulo, plantillaId: a.plantillaId, modified: false, rev: n });
                            return true;
                        }
                        const id = `doc-n${n}`;
                        d.docs.items[id] = { id, title: titulo, closed: false, plantillaId: a.plantillaId, modified: false, zona: d.docs.enfoque || 'g1', float: null, maximized: false };
                        d.docs.order.push(id);
                        activarDoc(d, id);
                        return true;
                    }
                    case A.DOC_MOVER: {
                        const it = d.docs.items[a.id];
                        if (!it || a.id === a.destinoId) return false;
                        if (a.destinoId) {
                            d.docs.order = d.docs.order.filter((x) => x !== a.id);
                            insertar(d.docs.order, a.id, a.destinoId, a.antes);
                        }
                        if (GRUPOS_DOC.includes(a.grupo) && (a.grupo === 'g1' || d.docs.division)) it.zona = a.grupo;
                        activarDoc(d, a.id);
                        corregirDocActivo(d);
                        return true;
                    }
                    case A.DOC_DIVIDIR: {
                        const id = a.id || d.docs.activos[d.docs.enfoque] || d.docs.active;
                        const it = d.docs.items[id];
                        if (!it || it.closed || !GRUPOS_DOC.includes(it.zona)) return false;
                        const orient = a.orientacion === 'v' ? 'v' : 'h';
                        if (!d.docs.division) {
                            if (docsEn(d, 'g1').length < 2) return false;   // hace falta otro documento que quede a la vista
                            d.docs.division = orient;
                            it.zona = 'g2';
                        } else {
                            it.zona = it.zona === 'g1' ? 'g2' : 'g1';
                        }
                        activarDoc(d, id);
                        corregirDocActivo(d);
                        return true;
                    }
                    case A.DOC_ORIENTACION:
                        if (!d.docs.division) return false;
                        d.docs.division = d.docs.division === 'h' ? 'v' : 'h';
                        return true;
                    case A.DOC_UNIR:
                        if (!d.docs.division) return false;
                        d.docs.division = null;
                        corregirDocActivo(d);
                        return true;
                    case A.DOC_PROPORCION: {
                        const v = clamp(Number(a.valor) || 0.5, 0.15, 0.85);
                        if (d.docs.proporcion === v) return false;
                        d.docs.proporcion = v;
                        return true;
                    }
                    case A.DOC_SINCRONIZAR:
                        d.docs.sincronizar = !d.docs.sincronizar;
                        return true;
                    case A.DOC_FLOTAR: {
                        const id = a.id || d.docs.active;
                        const it = d.docs.items[id];
                        if (!it || it.closed || it.zona === 'flotante' || id === SIMPLE) return false;
                        it.zona = 'flotante';
                        it.float = it.float || flotanteDoc(docsEn(d, 'flotante').length);
                        it.maximized = false;
                        corregirDocActivo(d);
                        d.docs.active = id;
                        return true;
                    }
                    case A.DOC_ACOPLAR: {
                        const it = d.docs.items[a.id];
                        if (!it || it.zona !== 'flotante') return false;
                        it.zona = d.docs.division ? d.docs.enfoque : 'g1';
                        it.maximized = false;
                        activarDoc(d, a.id);
                        corregirDocActivo(d);
                        return true;
                    }
                    case A.DOC_GEOMETRIA: {
                        const it = d.docs.items[a.id];
                        if (!it) return false;
                        const f = { ...(it.float || flotanteDoc(0)), ...a.geo };
                        if (it.float && ['x', 'y', 'w', 'h'].every((k) => it.float[k] === f[k])) return false;
                        it.float = f;
                        return true;
                    }
                    case A.DOC_MAX_FLOTANTE: {
                        const it = d.docs.items[a.id];
                        if (!it || it.zona !== 'flotante') return false;
                        it.maximized = !it.maximized;
                        return true;
                    }
                    case A.DOCS_MAXIMIZAR:
                        d.ui.docsMax = !d.ui.docsMax;
                        d.ui.flyout = null;
                        return true;
                    case A.DOC_MODIFICADO: {
                        const it = d.docs.items[a.id];
                        if (!it || it.modified === !!a.modificado) return false;
                        it.modified = !!a.modificado;
                        return true;
                    }
                    default:
                        return false;
                }
            }

            function reducer(s, a) {
                if (a.type === A.RESTABLECER) return a.estado;
                const d = structuredClone(s);
                return aplicar(d, a) ? d : s;
            }

            const sel = {
                // En modo compacto ningún grupo se acopla: todos van a la barra lateral (sin tocar 'pinned').
                gruposAcoplados: (s, lado) => (s.ui.compacto ? [] : s.docks[lado].map((id) => s.groups[id]).filter((g) => g && g.pinned && visibles(s, g).length)),
                panelesOcultos: (s, lado) => s.docks[lado].map((id) => s.groups[id]).filter((g) => g && (!g.pinned || s.ui.compacto)).flatMap((g) => visibles(s, g)),
                gruposFlotantes: (s) => s.docks.floating.map((id) => s.groups[id]).filter((g) => g && visibles(s, g).length),
                docsAbiertos: (s) => s.docs.order.filter((id) => s.docs.items[id] && !s.docs.items[id].closed),
                docsEn: (s, zona) => s.docs.order.filter((id) => { const it = s.docs.items[id]; return it && !it.closed && (it.zona || 'g1') === zona; }),
            };

            // Estado inicial a partir del maquetado
            function estadoDesdeMaquetado(m) {
                const d = {
                    version: VERSION, seq: 0, panels: {}, groups: {},
                    docks: { left: [], right: [], bottom: [], top: [], floating: [] },
                    docs: { order: [], items: {}, active: null, activos: { g1: null, g2: null }, enfoque: 'g1', division: null, proporcion: 0.5, sincronizar: false },
                    sizes: { ...m.tamanos }, ui: { flyout: null },
                };
                const porGrupo = new Map();
                for (const p of m.paneles) {
                    d.panels[p.id] = { id: p.id, title: p.title, icono: p.icono, home: p.dock, closed: p.closed };
                    const clave = p.grupo ? `${p.dock}|${p.grupo}` : null;
                    const existente = clave && porGrupo.get(clave);
                    if (existente) { existente.panels.push(p.id); continue; }
                    const g = crearGrupo(d, p.dock, [p.id], p.dock);
                    g.pinned = !p.autoOcultar;
                    d.docks[p.dock].push(g.id);
                    if (clave) porGrupo.set(clave, g);
                }
                Object.values(d.groups).forEach((g) => { g.active = visibles(d, g)[0] || g.panels[0]; });
                for (const doc of m.documentos) {
                    d.docs.items[doc.id] = { id: doc.id, title: doc.title, closed: doc.closed, plantillaId: null, modified: false, zona: 'g1', float: null, maximized: false };
                    d.docs.order.push(doc.id);
                }
                d.docs.active = m.docActivo;
                if (m.docActivo) d.docs.activos.g1 = m.docActivo;
                if (m.modo === 'simple') d.docs.items[SIMPLE] = { id: SIMPLE, title: '', closed: false, plantillaId: null, modified: false, rev: 0 };
                corregirDocActivo(d);
                return d;
            }

            // Combina lo guardado con el maquetado actual (el maquetado decide qué existe).
            function combinarGuardado(inicial, g, plantillas) {
                try {
                    if (!g || g.version !== VERSION || typeof g.groups !== 'object' || typeof g.docks !== 'object') return null;
                    const d = structuredClone(inicial);
                    d.seq = Math.max(inicial.seq, Number(g.seq) || 0);
                    for (const l of LADOS) if (Number.isFinite(g.sizes?.[l])) d.sizes[l] = g.sizes[l];
                    for (const id of Object.keys(d.panels)) if (g.panels?.[id]) d.panels[id].closed = !!g.panels[id].closed;

                    const usados = new Set();
                    d.groups = {};
                    d.docks = { left: [], right: [], bottom: [], top: [], floating: [] };
                    for (const z of ZONAS) {
                        for (const gid of (Array.isArray(g.docks[z]) ? g.docks[z] : [])) {
                            const gg = g.groups[gid];
                            if (!gg || !Array.isArray(gg.panels) || d.groups[gid]) continue;
                            const panels = gg.panels.filter((p) => d.panels[p] && !usados.has(p));
                            if (!panels.length) continue;
                            panels.forEach((p) => usados.add(p));
                            d.groups[gid] = {
                                id: gid, panels, active: panels.includes(gg.active) ? gg.active : panels[0],
                                pinned: gg.pinned !== false, size: Number(gg.size) || 1, maximized: !!gg.maximized,
                                home: ZONAS.includes(gg.home) ? gg.home : z,
                                float: z === 'floating' || gg.float ? { ...flotanteInicial(0), ...(gg.float || {}) } : null,
                            };
                            d.docks[z].push(gid);
                        }
                    }
                    for (const id of Object.keys(d.panels)) {
                        if (usados.has(id)) continue;
                        const home = d.panels[id].home;
                        d.docks[home].push(crearGrupo(d, home, [id], home).id);
                    }

                    const items = {};
                    const order = [];
                    for (const id of (Array.isArray(g.docs?.order) ? g.docs.order : [])) {
                        const it = g.docs.items?.[id];
                        if (!it || items[id]) continue;
                        const ubic = {
                            zona: ['g1', 'g2', 'flotante'].includes(it.zona) ? it.zona : 'g1',
                            float: it.float && typeof it.float === 'object' ? { ...flotanteDoc(0), ...it.float } : null,
                            maximized: !!it.maximized,
                        };
                        if (inicial.docs.items[id]) {
                            items[id] = { ...inicial.docs.items[id], closed: !!it.closed, ...ubic };
                            order.push(id);
                        } else if (it.plantillaId && plantillas.has(it.plantillaId) && !it.closed) {
                            items[id] = { id, title: String(it.title), closed: false, plantillaId: it.plantillaId, modified: false, ...ubic };
                            order.push(id);
                        }
                    }
                    for (const id of inicial.docs.order) if (!items[id]) { items[id] = { ...inicial.docs.items[id] }; order.push(id); }
                    const gd = g.docs || {};
                    d.docs = {
                        order, items, active: gd.active ?? null,
                        activos: { g1: gd.activos?.g1 ?? null, g2: gd.activos?.g2 ?? null },
                        enfoque: gd.enfoque === 'g2' ? 'g2' : 'g1',
                        division: gd.division === 'h' || gd.division === 'v' ? gd.division : null,
                        proporcion: clamp(Number(gd.proporcion) || 0.5, 0.15, 0.85),
                        sincronizar: !!gd.sincronizar,
                    };
                    if (inicial.docs.items[SIMPLE]) {
                        items[SIMPLE] = { ...inicial.docs.items[SIMPLE] };
                        const gs = g.docs?.items?.[SIMPLE];
                        if (gs?.plantillaId && plantillas.has(gs.plantillaId)) {
                            Object.assign(items[SIMPLE], { plantillaId: gs.plantillaId, title: String(gs.title || ''), rev: Number(gs.rev) || 1 });
                        }
                    }
                    corregirDocActivo(d);
                    return d;
                } catch (err) {
                    console.warn('[AppStudio] Diseño guardado inválido; se usa el maquetado.', err);
                    return null;
                }
            }

            /* ------------------------------------------------------------------ */
            /* §5 Servicios                                                       */
            /* ------------------------------------------------------------------ */
            class Contenedor {
                #f = new Map(); #i = new Map();
                registrar(nombre, fabrica) { this.#f.set(nombre, fabrica); return this; }
                resolver(nombre) {
                    if (this.#i.has(nombre)) return this.#i.get(nombre);
                    const f = this.#f.get(nombre);
                    if (!f) throw new Error(`Servicio no registrado: ${nombre}`);
                    const inst = f(this);
                    this.#i.set(nombre, inst);
                    return inst;
                }
            }

            class Persistencia {
                constructor({ clave, activa }) { this.clave = `appstudio.v4.${clave}`; this.activa = activa; this.restaurado = false; }
                cargar(inicial, plantillas) {
                    if (!this.activa) return inicial;
                    let guardado = null;
                    try { guardado = JSON.parse(localStorage.getItem(this.clave) || 'null'); } catch { guardado = null; }
                    const r = combinarGuardado(inicial, guardado, plantillas);
                    this.restaurado = !!r;
                    return r || inicial;
                }
                conectar(store) {
                    if (!this.activa) return () => {};
                    const guardar = debounce(() => this.guardar(store.getState()), 400);
                    const off = store.subscribe((s) => s, guardar, Object.is);
                    const alSalir = () => { guardar.cancel(); this.guardar(store.getState()); };
                    window.addEventListener('beforeunload', alSalir);
                    return () => { off(); guardar.cancel(); window.removeEventListener('beforeunload', alSalir); };
                }
                guardar(s) {
                    if (!this.activa) return;
                    const { ui, ...resto } = s;
                    try { localStorage.setItem(this.clave, JSON.stringify(resto)); } catch { /* sin almacenamiento */ }
                }
                limpiar() { try { localStorage.removeItem(this.clave); } catch { /* sin almacenamiento */ } }
            }

            class Comandos {
                constructor({ bus, esRaiz }) { this.bus = bus; this.esRaiz = esRaiz; this.mapa = new Map(); this.teclas = new Map(); }
                static normalizar(atajo) {
                    const p = atajo.toLowerCase().split('+').map((x) => x.trim());
                    const tecla = p.filter((x) => !['ctrl', 'alt', 'shift'].includes(x)).pop();
                    return ['ctrl', 'alt', 'shift'].filter((m) => p.includes(m)).concat(tecla).join('+');
                }
                static desdeEvento(e) {
                    const letra = /^Key([A-Z])$/.exec(e.code || '');
                    const tecla = letra ? letra[1].toLowerCase() : String(e.key || '').toLowerCase();
                    const m = [];
                    if (e.ctrlKey || e.metaKey) m.push('ctrl');
                    if (e.altKey) m.push('alt');
                    if (e.shiftKey) m.push('shift');
                    return m.concat(tecla).join('+');
                }
                registrar(id, { etiqueta, atajo = null, ejecutar, habilitado = () => true }) {
                    this.mapa.set(id, { id, etiqueta, atajo, ejecutar, habilitado });
                    if (atajo) this.teclas.set(Comandos.normalizar(atajo), id);
                }
                obtener(id) { return this.mapa.get(id); }
                ejecutar(id, ...args) {
                    const c = this.mapa.get(id);
                    if (!c) { console.warn(`[AppStudio] Comando desconocido: ${id}`); return; }
                    if (!c.habilitado(...args)) return;
                    const fallo = (err) => {
                        console.error(`[AppStudio] ${id}`, err);
                        this.bus.emit('salida:escribir', { texto: `Error en "${id}": ${err.message}`, nivel: 'error' });
                    };
                    try {
                        const r = c.ejecutar(...args);
                        if (r && typeof r.then === 'function') r.catch(fallo);
                        return r;
                    } catch (err) { fallo(err); }
                }
                // Si la instancia anidada no puede atender el atajo, lo deja pasar a la de afuera.
                enlazarTeclado(root) {
                    root.addEventListener('keydown', (e) => {
                        if (e.defaultPrevented) return;
                        const id = this.teclas.get(Comandos.desdeEvento(e));
                        if (!id) return;
                        if (!this.mapa.get(id).habilitado()) { if (this.esRaiz) e.preventDefault(); return; }
                        e.preventDefault();
                        this.ejecutar(id);
                    });
                }
            }

            // Diálogo de confirmación compartido (window.confirm no está disponible en todos los entornos).
            const Dialogo = (() => {
                let el = null;
                let pendiente = null;
                const crear = () => {
                    el = html(`
                        <dialog class="as-dialogo">
                            <form method="dialog">
                                <div class="as-dialogo-titulo"></div>
                                <div class="as-dialogo-cuerpo"></div>
                                <div class="as-dialogo-acciones">
                                    <button type="submit" value="cancelar" class="btn btn-sm btn-outline-secondary" data-rol="cancelar">Cancelar</button>
                                    <button type="submit" value="ok" class="btn btn-sm btn-primary" data-rol="ok">Aceptar</button>
                                </div>
                            </form>
                        </dialog>`);
                    // Escape cancela el diálogo (nativo) sin llegar a un off-canvas/modal contenedor.
                    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); });
                    document.body.appendChild(el);
                };
                return {
                    // contenedor: raíz de la instancia que pregunta (si está en un off-canvas, el foco queda dentro)
                    confirmar(mensaje, { titulo = 'AppStudio', ok = 'Aceptar', contenedor = document.body } = {}) {
                        if (!el) crear();
                        if (pendiente) return Promise.resolve(false);
                        if (el.parentElement !== contenedor) contenedor.appendChild(el);
                        el.querySelector('.as-dialogo-titulo').textContent = titulo;
                        el.querySelector('.as-dialogo-cuerpo').textContent = mensaje;
                        el.querySelector('[data-rol="ok"]').textContent = ok;
                        el.returnValue = '';
                        pendiente = new Promise((res) => el.addEventListener('close', () => { pendiente = null; res(el.returnValue === 'ok'); }, { once: true }));
                        el.showModal();
                        el.querySelector('[data-rol="cancelar"]').focus();
                        return pendiente;
                    },
                };
            })();

            class Resaltador {
                constructor() {
                    const w = (l) => new RegExp(`\\b(?:${l.join('|')})\\b`);
                    const g = {
                        csharp: [['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//], ['string', /\$?@?"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)'/],
                            ['kw', w(['abstract', 'as', 'async', 'await', 'base', 'bool', 'break', 'case', 'catch', 'class', 'const', 'continue', 'decimal', 'default', 'do', 'double', 'else', 'enum', 'false', 'finally', 'float', 'for', 'foreach', 'get', 'if', 'in', 'int', 'interface', 'internal', 'is', 'namespace', 'new', 'null', 'object', 'out', 'override', 'private', 'protected', 'public', 'readonly', 'return', 'set', 'static', 'string', 'switch', 'this', 'throw', 'true', 'try', 'using', 'var', 'virtual', 'void', 'while'])],
                            ['type', /\b[A-Z][A-Za-z0-9_]*\b/], ['num', /\b\d+(?:\.\d+)?[fFdDmM]?\b/]],
                        javascript: [['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//], ['string', /`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/],
                            ['kw', w(['async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'else', 'export', 'extends', 'false', 'for', 'from', 'function', 'if', 'import', 'let', 'new', 'null', 'return', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'while'])],
                            ['type', w(['console', 'document', 'window', 'JSON', 'Math', 'Promise'])], ['num', /\b\d+(?:\.\d+)?\b/]],
                        json: [['type', /"(?:[^"\\\n]|\\.)*"(?=\s*:)/], ['string', /"(?:[^"\\\n]|\\.)*"/], ['kw', /\b(?:true|false|null)\b/], ['num', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/]],
                    };
                    this.g = {};
                    for (const [k, reglas] of Object.entries(g)) {
                        this.g[k] = { clases: reglas.map((r) => r[0]), re: new RegExp(reglas.map((r) => `(${r[1].source})`).join('|'), 'g') };
                    }
                }
                resaltar(codigo, lenguaje) {
                    const g = this.g[lenguaje];
                    if (!g) return esc(codigo);
                    g.re.lastIndex = 0;
                    let out = '';
                    let ult = 0;
                    let m;
                    while ((m = g.re.exec(codigo)) !== null) {
                        if (!m[0]) { g.re.lastIndex++; continue; }
                        const i = m.findIndex((v, k) => k > 0 && v !== undefined);
                        out += esc(codigo.slice(ult, m.index)) + `<span class="tok-${g.clases[i - 1]}">${esc(m[0])}</span>`;
                        ult = m.index + m[0].length;
                    }
                    return out + esc(codigo.slice(ult));
                }
            }
            const RESALTADOR = new Resaltador();

            // Contenido nuevo a partir de una plantilla: maquetado del <template> o un componente.
            function contenidoDePlantilla(t) {
                const frag = t.content.cloneNode(true);
                if (!t.dataset.componente) return frag;
                const div = document.createElement('div');
                div.dataset.component = t.dataset.componente;
                if (t.dataset.props) div.dataset.props = t.dataset.props;
                div.append(frag);
                return div;
            }
            // Menú desplegable propio, anclado a su botón (sin depender de Bootstrap JS ni de Popper).
            class MenuAnclado {
                constructor({ root, boton, generar, etiqueta }) {
                    this.root = root;
                    this.boton = boton;
                    this.generar = generar;
                    this.etiqueta = etiqueta;
                    this.ul = null;
                    this.alClic = (e) => { e.stopPropagation(); if (this.ul) this.cerrar(); else this.abrir(); };
                    this.alFuera = (e) => { if (this.ul && !this.ul.contains(e.target) && !this.boton.contains(e.target)) this.cerrar(); };
                    this.alTecla = (e) => {
                        if (!this.ul) return;
                        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.cerrar(); this.boton.focus(); return; }
                        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                        const items = [...this.ul.querySelectorAll('.as-menu-item')];
                        if (!items.length) return;
                        e.preventDefault();
                        const i = items.indexOf(document.activeElement);
                        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
                    };
                    boton.setAttribute('aria-haspopup', 'menu');
                    boton.setAttribute('aria-expanded', 'false');
                    boton.addEventListener('click', this.alClic);
                }
                abrir() {
                    const ul = document.createElement('ul');
                    ul.className = 'as-menu';
                    ul.setAttribute('role', 'menu');
                    ul.setAttribute('aria-label', this.etiqueta);
                    ul.innerHTML = this.generar();
                    this.root.appendChild(ul);   // dentro de la instancia: sus data-comando funcionan
                    const r = this.boton.getBoundingClientRect();
                    const w = ul.offsetWidth;
                    const h = ul.offsetHeight;
                    let top = r.bottom + 2;
                    if (top + h > innerHeight - 4) top = Math.max(4, r.top - h - 2);
                    const left = clamp(r.right - w, 4, innerWidth - w - 4);   // alineado al borde derecho del botón
                    ul.style.top = `${top}px`;
                    ul.style.left = `${left}px`;
                    const real = ul.getBoundingClientRect();
                    if (Math.abs(real.left - left) > 0.5 || Math.abs(real.top - top) > 0.5) {
                        ul.style.left = `${left + (left - real.left)}px`;
                        ul.style.top = `${top + (top - real.top)}px`;
                    }
                    // Al elegir: se cierra después de que el clic llegue al manejador de data-comando.
                    ul.addEventListener('click', (e) => { if (e.target.closest('.as-menu-item')) setTimeout(() => this.cerrar(), 0); });
                    document.addEventListener('pointerdown', this.alFuera, true);
                    document.addEventListener('keydown', this.alTecla, true);
                    this.boton.setAttribute('aria-expanded', 'true');
                    this.ul = ul;
                    ul.querySelector('.as-menu-item')?.focus({ preventScroll: true });
                }
                cerrar() {
                    this.ul?.remove();
                    this.ul = null;
                    document.removeEventListener('pointerdown', this.alFuera, true);
                    document.removeEventListener('keydown', this.alTecla, true);
                    this.boton.setAttribute('aria-expanded', 'false');
                }
                destruir() { this.cerrar(); this.boton.removeEventListener('click', this.alClic); }
            }

            // Registro global de componentes (lo comparten todas las instancias).
            const INSTANCIAS = new Set();
            const POR_RAIZ = new WeakMap();
            const REGISTRO = new Map();
            const componentes = Object.freeze({
                registrar(nombre, Clase) {
                    REGISTRO.set(nombre, Clase);
                    INSTANCIAS.forEach((i) => i.ubicacion?.aplicar());
                    return this;
                },
                obtener: (nombre) => REGISTRO.get(nombre),
                lista: () => [...REGISTRO.keys()],
            });

            /* ------------------------------------------------------------------ */
            /* §6 Componente base (shell y componentes del usuario)               */
            /* ------------------------------------------------------------------ */
            class Componente {
                constructor(deps, ctx = {}) {
                    this.deps = deps;
                    this.store = deps.store;
                    this.bus = deps.bus;
                    this.servicios = deps.servicios;
                    this.acciones = acciones;
                    this.ctx = ctx;
                    this.el = ctx.el || null;
                    this.props = ctx.props || {};
                    this.docId = ctx.docId || null;
                    this.panelId = ctx.panelId || null;
                    this.propio = !ctx.el;     // ¿el componente creó su elemento?
                    this.destruido = false;
                    this._liberar = [];
                }
                observar(selector, cb, { equals = shallowEqual, inmediato = true } = {}) {
                    this._liberar.push(this.store.subscribe(selector, cb, equals));
                    if (inmediato) cb(selector(this.store.getState()), undefined);
                }
                escuchar(evento, fn) { this._liberar.push(this.bus.on(evento, fn)); }
                emitir(evento, payload) { this.bus.emit(evento, payload); }
                en(target, tipo, fn, opt) { target.addEventListener(tipo, fn, opt); this._liberar.push(() => target.removeEventListener(tipo, fn, opt)); }
                delegar(tipo, selector, fn, raiz = this.el) {
                    this.en(raiz, tipo, (e) => { const m = e.target.closest?.(selector); if (m && raiz.contains(m)) fn(e, m); });
                }
                alLiberar(fn) { this._liberar.push(fn); }
                montar(padre) { padre.appendChild(this.el); return this; }
                destruir() {
                    if (this.destruido) return;
                    this.destruido = true;
                    this._liberar.splice(0).reverse().forEach((f) => { try { f(); } catch (err) { console.error(err); } });
                    if (this.propio) this.el?.remove();
                }
            }

            /* ------------------------------------------------------------------ */
            /* §7 Shell                                                           */
            /* ------------------------------------------------------------------ */

            // Grupo de paneles: cabecera + cuerpo (aloja las <section> del maquetado) + pestañas.
            class MarcoGrupo extends Componente {
                constructor(deps, { grupoId, modo = 'acoplado' }) {
                    super(deps);
                    this.grupoId = grupoId;
                    this.modo = modo;
                    const drag = modo === 'flotante' ? '' : ` draggable="true" data-drag="grupo:${esc(grupoId)}"`;
                    this.el = html(`
                        <section class="as-group" data-drop-grupo="${esc(grupoId)}">
                            <header class="as-group-header"${drag}>
                                <span class="as-group-title"></span>
                                <span class="as-controls">${MarcoGrupo.controles(modo)}</span>
                            </header>
                            <div class="as-group-body"></div>
                            <div class="as-group-tabs" hidden>
                                <div class="as-gtabs-tira" role="tablist"></div>
                                <button type="button" class="as-icon as-gtabs-mas" hidden title="Todos los paneles del grupo" aria-label="Todos los paneles del grupo">▾</button>
                            </div>
                        </section>`);
                    this.cuerpo = this.el.querySelector('.as-group-body');
                    this.titulo = this.el.querySelector('.as-group-title');
                    this.tabs = this.el.querySelector('.as-group-tabs');
                    this.tira = this.el.querySelector('.as-gtabs-tira');
                    this.mas = this.el.querySelector('.as-gtabs-mas');
                    this.alLiberar(this.servicios.ubicacion.registrarCuerpo(grupoId, this.cuerpo));
                    const menuMas = new MenuAnclado({
                        root: this.servicios.instancia.root, boton: this.mas, etiqueta: 'Paneles del grupo',
                        generar: () => {
                            const s = this.store.getState();
                            const g = s.groups[grupoId];
                            return visibles(s, g).map((pid) => {
                                const p = s.panels[pid];
                                return `<li role="none"><button type="button" role="menuitem" class="as-menu-item ${pid === g.active ? 'activo' : ''}" data-comando="panel.abrir" data-arg="${esc(pid)}">${p.icono ? `<span class="as-icono-panel" aria-hidden="true">${esc(p.icono)}</span>` : ''}<span>${esc(p.title)}</span></button></li>`;
                            }).join('');
                        },
                    });
                    this.alLiberar(() => menuMas.destruir());
                    const ro = new ResizeObserver(() => this.ajustarPestanas());
                    ro.observe(this.tabs);
                    this.alLiberar(() => ro.disconnect());

                    this.delegar('click', '[data-accion]', (e, b) => { e.stopPropagation(); this.servicios.comandos.ejecutar(`grupo.${b.dataset.accion}`, grupoId); });
                    this.delegar('click', '[data-gtab]', (e, t) => this.store.dispatch(acciones.grupoActivar(grupoId, t.dataset.gtab)));
                    this.observar((s) => {
                        const g = s.groups[grupoId];
                        return g ? [g.active, g.maximized, ...visibles(s, g).map((p) => `${p}${SEP}${s.panels[p].title}${SEP}${s.panels[p].icono || ''}`)] : null;
                    }, (v) => { if (v) this.pintar(); });
                }

                static controles(modo) {
                    const b = (a, i, t, c = '') => `<button type="button" class="as-icon ${c}" data-accion="${a}" title="${t}" aria-label="${t}">${i}</button>`;
                    if (modo === 'flotante') return b('maximizar', '🗖', 'Maximizar') + b('acoplar', '◱', 'Acoplar') + b('cerrar', '✕', 'Cerrar');
                    return b('flotar', '⧉', 'Hacer flotante') + b('ocultar', '📌', 'Ocultar automáticamente') + b('cerrar', '✕', 'Cerrar');
                }

                pintar() {
                    const s = this.store.getState();
                    const g = s.groups[this.grupoId];
                    const vis = visibles(s, g);
                    const activo = s.panels[g.active];
                    this.titulo.innerHTML = activo ? `${activo.icono ? `<span class="as-icono-panel" aria-hidden="true">${esc(activo.icono)}</span>` : ''}${esc(activo.title)}` : '';
                    this.el.setAttribute('aria-label', activo ? activo.title : '');
                    this.tabs.hidden = vis.length < 2;
                    this.tira.innerHTML = vis.length < 2 ? '' : vis.map((pid) => {
                        const a = pid === g.active;
                        const p = s.panels[pid];
                        const t = esc(p.title);
                        return `<button type="button" class="as-gtab ${a ? 'activo' : ''}" role="tab" aria-selected="${a}" aria-label="${t}" title="${t}" draggable="true" data-drag="panel:${esc(pid)}" data-gtab="${esc(pid)}">`
                            + `${p.icono ? `<span class="as-gtab-icono" aria-hidden="true">${esc(p.icono)}</span>` : ''}<span class="as-gtab-texto">${t}</span></button>`;
                    }).join('');
                    this.ajustarPestanas();
                    const max = this.el.querySelector('[data-accion="maximizar"]');
                    if (max) { max.textContent = g.maximized ? '🗗' : '🗖'; max.title = g.maximized ? 'Restaurar' : 'Maximizar'; }
                }

                // 1) encoger con "…"  2) inactivas con ícono → solo ícono  3) si aún no caben → ▾ y activa visible
                ajustarPestanas() {
                    if (this.tabs.hidden || !this.tira.clientWidth) return;
                    const tabs = [...this.tira.children];
                    tabs.forEach((t) => t.classList.remove('solo-icono'));
                    this.mas.hidden = true;
                    const desborda = () => this.tira.scrollWidth > this.tira.clientWidth + 1;
                    const recortada = () => tabs.some((t) => { const x = t.querySelector('.as-gtab-texto'); return x && x.scrollWidth > x.clientWidth + 1; });
                    if (desborda() || recortada()) {
                        tabs.forEach((t) => { if (!t.classList.contains('activo') && t.querySelector('.as-gtab-icono')) t.classList.add('solo-icono'); });
                    }
                    if (desborda()) this.mas.hidden = false;
                    const activa = this.tira.querySelector('.as-gtab.activo');
                    if (!desborda() || !activa) { this.tira.scrollLeft = 0; return; }
                    const izq = activa.offsetLeft - this.tira.offsetLeft;
                    const der = izq + activa.offsetWidth;
                    if (izq < this.tira.scrollLeft) this.tira.scrollLeft = izq;
                    else if (der > this.tira.scrollLeft + this.tira.clientWidth) this.tira.scrollLeft = der - this.tira.clientWidth;
                }

                destruir() {
                    // Las <section> del usuario no se destruyen: vuelven al estacionamiento.
                    this.servicios.ubicacion.estacionar(this.cuerpo);
                    super.destruir();
                }
            }

            // Zona de acople (izquierda/derecha/abajo) con grupos reconciliados por clave.
            class Muelle extends Componente {
                constructor(deps, { lado, el, separador }) {
                    super(deps, { el });
                    this.lado = lado;
                    this.sep = separador;
                    this.h = lado === 'bottom' || lado === 'top';
                    this.marcos = new Map();
                    this.observar((s) => s.sizes[lado], (t) => { el.style[this.h ? 'height' : 'width'] = `${t}px`; });
                    this.observar((s) => sel.gruposAcoplados(s, lado).map((g) => `${g.id}${SEP}${g.size}`), () => this.reconciliar());
                    this.prepararSeparador();
                }

                reconciliar() {
                    const grupos = sel.gruposAcoplados(this.store.getState(), this.lado);
                    const ids = new Set(grupos.map((g) => g.id));
                    for (const [id, m] of this.marcos) if (!ids.has(id)) { m.destruir(); this.marcos.delete(id); }
                    this.el.querySelectorAll(':scope > .as-inner').forEach((r) => r.remove());
                    grupos.forEach((g) => {
                        let m = this.marcos.get(g.id);
                        if (!m) {
                            m = new MarcoGrupo(this.deps, { grupoId: g.id });
                            m.el.dataset.orientacion = this.h ? 'h' : 'v';
                            this.marcos.set(g.id, m);
                        }
                        m.el.style.flex = `${g.size || 1} 1 0`;
                    });
                    const actual = [...this.el.children].filter((c) => c.classList.contains('as-group')).map((c) => c.dataset.dropGrupo).join(SEP);
                    if (actual !== grupos.map((g) => g.id).join(SEP)) grupos.forEach((g) => this.el.appendChild(this.marcos.get(g.id).el));
                    for (let i = 0; i < grupos.length - 1; i++) {
                        const r = document.createElement('div');
                        r.className = `as-inner ${this.h ? 'as-resizer-h' : 'as-resizer-v'}`;
                        const a = grupos[i].id;
                        const b = grupos[i + 1].id;
                        r.addEventListener('pointerdown', (e) => this.redimensionarInterno(e, r, a, b));
                        this.el.insertBefore(r, this.marcos.get(b).el);
                    }
                    this.el.classList.toggle('as-vacio', grupos.length === 0);
                    this.sep.hidden = grupos.length === 0;
                }

                redimensionarInterno(e, r, aId, bId) {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    r.setPointerCapture(e.pointerId);
                    r.classList.add('activo');
                    const s = this.store.getState();
                    const pa = this.marcos.get(aId).el;
                    const pb = this.marcos.get(bId).el;
                    const wa = s.groups[aId].size || 1;
                    const W = wa + (s.groups[bId].size || 1);
                    const dim = this.h ? 'width' : 'height';
                    const sa = pa.getBoundingClientRect()[dim];
                    const sb = pb.getBoundingClientRect()[dim];
                    const ini = this.h ? e.clientX : e.clientY;
                    let na = wa;
                    let fin = false;
                    const mover = (ev) => {
                        const px = clamp(sa + (this.h ? ev.clientX : ev.clientY) - ini, 40, sa + sb - 40);
                        na = W * px / (sa + sb);
                        pa.style.flexGrow = na;
                        pb.style.flexGrow = W - na;
                    };
                    const soltar = () => {
                        if (fin) return;
                        fin = true;
                        r.removeEventListener('pointermove', mover);
                        r.classList.remove('activo');
                        this.store.dispatch(acciones.grupoTamanos({ [aId]: na, [bId]: W - na }));
                    };
                    r.addEventListener('pointermove', mover);
                    r.addEventListener('pointerup', soltar, { once: true });
                    r.addEventListener('pointercancel', soltar, { once: true });
                }

                prepararSeparador() {
                    const r = this.sep;
                    this.en(r, 'pointerdown', (e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        r.setPointerCapture(e.pointerId);
                        r.classList.add('activo');
                        const main = this.el.closest('.as-main').getBoundingClientRect();
                        let t = this.store.getState().sizes[this.lado];
                        let fin = false;
                        const mover = (ev) => {
                            const rect = this.el.getBoundingClientRect();
                            t = this.lado === 'left' ? ev.clientX - rect.left
                                : this.lado === 'right' ? rect.right - ev.clientX
                                    : this.lado === 'top' ? ev.clientY - rect.top
                                        : rect.bottom - ev.clientY;
                            t = this.h ? clamp(Math.round(t), 80, Math.max(120, main.height * 0.8)) : clamp(Math.round(t), 120, Math.max(200, main.width * 0.6));
                            this.el.style[this.h ? 'height' : 'width'] = `${t}px`;
                        };
                        const soltar = () => {
                            if (fin) return;
                            fin = true;
                            r.removeEventListener('pointermove', mover);
                            r.classList.remove('activo');
                            this.store.dispatch(acciones.muelleTamano(this.lado, t));
                        };
                        r.addEventListener('pointermove', mover);
                        r.addEventListener('pointerup', soltar, { once: true });
                        r.addEventListener('pointercancel', soltar, { once: true });
                    });
                }

                destruir() { this.marcos.forEach((m) => m.destruir()); super.destruir(); }
            }

            // Pestañas laterales de los paneles con "ocultar automáticamente".
            class BarraLateral extends Componente {
                constructor(deps, { lado, el }) {
                    super(deps, { el });
                    this.lado = lado;
                    this.delegar('click', '[data-flyout]', (e, b) => {
                        e.stopPropagation();
                        const id = b.dataset.flyout;
                        this.store.dispatch(this.store.getState().ui.flyout === id ? acciones.flyoutOcultar() : acciones.flyoutMostrar(id));
                    });
                    this.observar((s) => [s.ui.flyout, ...sel.panelesOcultos(s, lado).map((p) => `${p}${SEP}${s.panels[p].title}${SEP}${s.panels[p].icono || ''}`)], () => this.pintar());
                }
                pintar() {
                    const s = this.store.getState();
                    const lista = sel.panelesOcultos(s, this.lado);
                    this.el.classList.toggle('con-items', lista.length > 0);
                    this.el.innerHTML = lista.map((pid) => {
                        const a = s.ui.flyout === pid;
                        const p = s.panels[pid];
                        return `<button type="button" class="as-edge-tab ${this.lado === 'left' ? 'izq' : ''} ${a ? 'activo' : ''}" data-flyout="${esc(pid)}" aria-pressed="${a}" title="${esc(p.title)}">${p.icono ? `<span class="as-icono-panel" aria-hidden="true">${esc(p.icono)}</span>` : ''}${esc(p.title)}</button>`;
                    }).join('');
                }
            }

            // Panel desplegado sobre el área de trabajo (auto-ocultar).
            class Desplegable extends Componente {
                constructor(deps, { root, anfitriones }) {
                    super(deps);
                    this.root = root;
                    this.anfitriones = anfitriones;
                    this.wrap = null;
                    this.liberarCuerpo = null;
                    this.observar((s) => {
                        const pid = s.ui.flyout;
                        const g = pid && grupoDe(s, pid);
                        if (!g || (g.pinned && !s.ui.compacto) || s.panels[pid].closed) return null;
                        const lado = zonaDe(s, g.id);
                        return LADOS.includes(lado) ? [pid, lado, s.panels[pid].title, s.panels[pid].icono || ''] : null;
                    }, (v) => this.pintar(v));
                    this.en(document, 'pointerdown', (e) => {
                        if (!this.wrap || this.wrap.contains(e.target)) return;
                        const barra = e.target.closest?.('.as-edge');
                        if (barra && esPropio(this.root, barra)) return;
                        this.store.dispatch(acciones.flyoutOcultar());
                    }, true);
                    this.en(root, 'keydown', (e) => {
                        if (e.key !== 'Escape' || !this.wrap) return;
                        e.stopPropagation();   // solo cierra el panel desplegado, no un off-canvas/modal contenedor
                        this.store.dispatch(acciones.flyoutOcultar());
                    });
                }
                pintar(v) {
                    if (this.wrap) { this.servicios.ubicacion.estacionar(this.wrap.querySelector('.as-group-body')); this.wrap.remove(); }
                    this.fondo?.remove();
                    this.fondo = null;
                    this.liberarCuerpo?.();
                    this.wrap = null;
                    if (!v) return;
                    const [pid, lado, titulo, icono] = v;
                    const g = grupoDe(this.store.getState(), pid);
                    this.wrap = html(`
                        <div class="as-flyout as-flyout-${lado}" data-no-drop tabindex="-1">
                            <section class="as-group">
                                <header class="as-group-header" draggable="true" data-drag="panel:${esc(pid)}">
                                    <span class="as-group-title">${icono ? `<span class="as-icono-panel" aria-hidden="true">${esc(icono)}</span>` : ''}${esc(titulo)}</span>
                                    <span class="as-controls">
                                        <button type="button" class="as-icon" data-c="panel.flotar" title="Hacer flotante" aria-label="Hacer flotante">⧉</button>
                                        <button type="button" class="as-icon as-unpin" data-c="grupo.ocultar" title="Acoplar (desactivar ocultar automáticamente)" aria-label="Acoplar">📌</button>
                                        <button type="button" class="as-icon" data-c="panel.cerrar" title="Cerrar" aria-label="Cerrar">✕</button>
                                    </span>
                                </header>
                                <div class="as-group-body"></div>
                            </section>
                        </div>`);
                    this.wrap.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', (e) => {
                        e.stopPropagation();
                        this.servicios.comandos.ejecutar(b.dataset.c, b.dataset.c.startsWith('grupo') ? g.id : pid);
                    }));
                    this.liberarCuerpo = this.servicios.ubicacion.registrarCuerpo('flyout', this.wrap.querySelector('.as-group-body'));
                    if (this.store.getState().ui.compacto) {
                        // Celular: fondo que oscurece el resto; tocarlo cierra el panel desplegado.
                        this.fondo = html('<div class="as-flyout-fondo" aria-hidden="true"></div>');
                        this.anfitriones[lado].appendChild(this.fondo);
                    }
                    this.anfitriones[lado].appendChild(this.wrap);
                    const w = this.wrap;
                    requestAnimationFrame(() => { if (this.wrap === w) w.focus({ preventScroll: true }); });
                }
                destruir() { this.pintar(null); super.destruir(); }
            }

            // Guías de acople al mover una ventana flotante.
            class Guias {
                constructor(ancla) {
                    this.ancla = ancla;
                    this.el = html(`<div class="as-guias" aria-hidden="true">
                        <div class="as-guia" data-guia="left" style="grid-area:2/1">◧</div>
                        <div class="as-guia" data-guia="right" style="grid-area:2/3">◨</div>
                        <div class="as-guia" data-guia="top" style="grid-area:1/2">⬒</div>
                        <div class="as-guia" data-guia="bottom" style="grid-area:3/2">⬓</div></div>`);
                    this.previa = html('<div class="as-vista-previa" aria-hidden="true"></div>');
                    document.body.append(this.el, this.previa);
                    this.actual = null;
                }
                mostrar() {
                    const r = this.ancla.getBoundingClientRect();
                    Object.assign(this.el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
                    this.el.classList.add('visible');
                }
                ocultar() { this.el.classList.remove('visible'); this.marcar(null); }
                impacto(x, y) {
                    let z = null;
                    for (const g of this.el.querySelectorAll('[data-guia]')) {
                        const r = g.getBoundingClientRect();
                        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { z = g.dataset.guia; break; }
                    }
                    this.marcar(z);
                    return z;
                }
                marcar(z) {
                    if (z === this.actual) return;
                    this.actual = z;
                    this.el.querySelectorAll('[data-guia]').forEach((g) => g.classList.toggle('activa', g.dataset.guia === z));
                    if (!z) { this.previa.classList.remove('visible'); return; }
                    const r = this.ancla.getBoundingClientRect();
                    // Arriba y abajo se acoplan solo sobre la columna central (entre las zonas laterales).
                    const m = (this.ancla.querySelector(':scope > .as-center') || this.ancla).getBoundingClientRect();
                    const c = {
                        left: [r.left, r.top, r.width * 0.25, r.height],
                        right: [r.right - r.width * 0.25, r.top, r.width * 0.25, r.height],
                        bottom: [m.left, m.bottom - m.height * 0.3, m.width, m.height * 0.3],
                        top: [m.left, m.top, m.width, m.height * 0.3],
                    }[z];
                    Object.assign(this.previa.style, { left: `${c[0]}px`, top: `${c[1]}px`, width: `${c[2]}px`, height: `${c[3]}px` });
                    this.previa.classList.add('visible');
                }
                destruir() { this.el.remove(); this.previa.remove(); }
            }

            class VentanaFlotante extends Componente {
                static z = 10;
                constructor(deps, { grupoId, capa }) {
                    super(deps);
                    this.grupoId = grupoId;
                    this.capa = capa;
                    this.el = document.createElement('div');
                    this.el.className = 'as-float-win';
                    this.marco = new MarcoGrupo(deps, { grupoId, modo: 'flotante' });
                    this.marco.montar(this.el);
                    this.cabecera = this.marco.el.querySelector('.as-group-header');
                    this.observar((s) => {
                        const g = s.groups[grupoId];
                        const f = (g && g.float) || flotanteInicial(0);
                        return [f.x, f.y, f.w, f.h, !!(g && g.maximized)];
                    }, ([x, y, w, h, max]) => {
                        this.el.classList.toggle('maximizada', max);
                        Object.assign(this.el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
                    });
                    this.en(this.el, 'pointerdown', () => { this.el.style.zIndex = String(++VentanaFlotante.z); }, true);
                    this.en(this.cabecera, 'pointerdown', (e) => this.arrastrar(e));
                    this.en(this.cabecera, 'dblclick', (e) => { if (!e.target.closest('[data-accion]')) this.store.dispatch(acciones.grupoMaximizar(grupoId)); });
                    const guardarTam = debounce(() => {
                        if (this.destruido || this.el.classList.contains('maximizada') || !this.el.offsetWidth) return;
                        const g = this.store.getState().groups[grupoId];
                        if (g && g.float && (Math.abs(this.el.offsetWidth - g.float.w) > 1 || Math.abs(this.el.offsetHeight - g.float.h) > 1)) {
                            this.store.dispatch(acciones.grupoGeometria(grupoId, { w: this.el.offsetWidth, h: this.el.offsetHeight }));
                        }
                    }, 250);
                    const ro = new ResizeObserver(guardarTam);
                    ro.observe(this.el);
                    this.alLiberar(() => { ro.disconnect(); guardarTam.cancel(); });
                    this.el.style.zIndex = String(++VentanaFlotante.z);
                }
                arrastrar(e) {
                    if (e.button !== 0 || e.target.closest('[data-accion]') || this.el.classList.contains('maximizada') || this.el.closest('.as-compacto')) return;
                    e.preventDefault();
                    const cab = this.cabecera;
                    cab.setPointerCapture(e.pointerId);
                    const guias = this.servicios.guias;
                    guias.mostrar();
                    const capa = this.capa.getBoundingClientRect();
                    const x0 = this.el.offsetLeft;
                    const y0 = this.el.offsetTop;
                    let nx = x0;
                    let ny = y0;
                    let zona = null;
                    let fin = false;
                    const mover = (ev) => {
                        nx = clamp(x0 + ev.clientX - e.clientX, 80 - this.el.offsetWidth, capa.width - 80);
                        ny = clamp(y0 + ev.clientY - e.clientY, 0, capa.height - 30);
                        this.el.style.left = `${nx}px`;
                        this.el.style.top = `${ny}px`;
                        zona = guias.impacto(ev.clientX, ev.clientY);
                    };
                    const soltar = () => {
                        if (fin) return;
                        fin = true;
                        cab.removeEventListener('pointermove', mover);
                        guias.ocultar();
                        if (zona) this.store.dispatch(acciones.grupoMover(this.grupoId, zona));
                        else this.store.dispatch(acciones.grupoGeometria(this.grupoId, { x: Math.round(nx), y: Math.round(ny) }));
                    };
                    cab.addEventListener('pointermove', mover);
                    cab.addEventListener('pointerup', soltar, { once: true });
                    cab.addEventListener('pointercancel', soltar, { once: true });
                }
                destruir() { this.marco.destruir(); super.destruir(); }
            }

            class CapaFlotante extends Componente {
                constructor(deps, { el }) {
                    super(deps, { el });
                    this.ventanas = new Map();
                    this.docVentanas = new Map();
                    this.observar((s) => sel.docsEn(s, 'flotante'), (ids) => {
                        const set = new Set(ids);
                        for (const [id, v] of this.docVentanas) if (!set.has(id)) { v.destruir(); this.docVentanas.delete(id); }
                        ids.forEach((id) => {
                            if (this.docVentanas.has(id)) return;
                            const v = new VentanaDocumento(this.deps, { docId: id, capa: this.el });
                            v.montar(this.el);
                            this.docVentanas.set(id, v);
                        });
                    });
                    this.observar((s) => sel.gruposFlotantes(s).map((g) => g.id), (ids) => {
                        const set = new Set(ids);
                        for (const [id, v] of this.ventanas) if (!set.has(id)) { v.destruir(); this.ventanas.delete(id); }
                        ids.forEach((id) => {
                            if (this.ventanas.has(id)) return;
                            const v = new VentanaFlotante(this.deps, { grupoId: id, capa: this.el });
                            v.montar(this.el);
                            this.ventanas.set(id, v);
                        });
                    });
                }
                destruir() { this.ventanas.forEach((v) => v.destruir()); this.docVentanas.forEach((v) => v.destruir()); super.destruir(); }
            }

            // Contenido central con pestañas: adopta los <article> del maquetado.
            // Hasta dos grupos (editor dividido) y documentos en ventanas flotantes.
            class Documentos extends Componente {
                constructor(deps, { el, articulos, plantillas, inst }) {
                    super(deps, { el });
                    this.inst = inst;
                    this.plantillas = plantillas;
                    this.articulos = new Map(articulos.map((a) => [a.dataset.id, a]));
                    this.split = html('<div class="as-docs-split"></div>');
                    this.grupos = {
                        g1: new GrupoDocs(deps, { grupo: 'g1', inst }),
                        g2: new GrupoDocs(deps, { grupo: 'g2', inst }),
                    };
                    this.sep = html('<div class="as-docs-sep" role="separator" aria-label="Redimensionar grupos del editor"></div>');
                    this.split.append(this.grupos.g1.el, this.sep, this.grupos.g2.el);
                    el.append(this.split);
                    articulos.forEach((a) => this.grupos.g1.cuerpos.appendChild(a));
                    this.alLiberar(() => { this.grupos.g1.destruir(); this.grupos.g2.destruir(); });
                    this.prepararSeparador();

                    this.observar((s) => [s.docs.division, s.docs.proporcion], ([division, p]) => {
                        this.split.classList.toggle('dividido', !!division);
                        this.split.classList.toggle('v', division === 'v');
                        this.grupos.g2.el.hidden = !division;
                        this.sep.hidden = !division;
                        this.grupos.g1.el.style.flex = division ? `${p} 1 0` : '1 1 0';
                        this.grupos.g2.el.style.flex = `${1 - p} 1 0`;
                    });
                    this.observar((s) => [s.ui.docsMax], ([max]) => inst.root.classList.toggle('as-docs-max', !!max));
                    this.observar((s) => [s.docs.active, s.docs.activos.g1, s.docs.activos.g2, ...s.docs.order.map((id) => {
                        const it = s.docs.items[id];
                        return `${id}${SEP}${it.closed ? 1 : 0}${SEP}${it.zona}${SEP}${it.title}`;
                    })], () => this.ubicar());
                }

                // Coloca cada <article> en su grupo o en su ventana flotante (es el mismo nodo: conserva su estado).
                ubicar() {
                    const s = this.store.getState();
                    for (const [id, art] of this.articulos) {
                        if (!s.docs.items[id]) { this.servicios.activador.desactivar(art); art.remove(); this.articulos.delete(id); }
                    }
                    for (const id of s.docs.order) {
                        const it = s.docs.items[id];
                        let art = this.articulos.get(id);
                        if (!art && it.plantillaId && !it.closed) art = this.desdePlantilla(id, it);
                        if (!art) continue;
                        let destino = this.grupos[GRUPOS_DOC.includes(it.zona) ? it.zona : 'g1'].cuerpos;
                        let visible = !it.closed && GRUPOS_DOC.includes(it.zona) && s.docs.activos[it.zona] === id;
                        if (it.zona === 'flotante' && !it.closed) {
                            const cuerpo = this.servicios.ubicacion.cuerpos.get(`doc:${id}`);
                            if (cuerpo) { destino = cuerpo; visible = true; }
                        }
                        if (art.parentElement !== destino) destino.appendChild(art);
                        art.hidden = !visible;
                        art.dataset.title = it.title;
                    }
                }

                desdePlantilla(id, it) {
                    const t = this.plantillas.get(it.plantillaId);
                    if (!t) return null;
                    const art = document.createElement('article');
                    art.dataset.as = 'app-studio-documento';
                    art.dataset.id = id;
                    art.dataset.title = it.title;
                    const cuerpo = document.createElement('div');
                    cuerpo.dataset.as = 'app-studio-documento-cuerpo';
                    cuerpo.append(contenidoDePlantilla(t));
                    art.append(cuerpo);
                    this.articulos.set(id, art);
                    return art;
                }

                prepararSeparador() {
                    const r = this.sep;
                    this.en(r, 'pointerdown', (e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        r.setPointerCapture(e.pointerId);
                        r.classList.add('activo');
                        const v = this.split.classList.contains('v') || this.inst.root.classList.contains('as-compacto');
                        const caja = this.split.getBoundingClientRect();
                        let p = this.store.getState().docs.proporcion;
                        let fin = false;
                        const mover = (ev) => {
                            p = clamp(v ? (ev.clientY - caja.top) / caja.height : (ev.clientX - caja.left) / caja.width, 0.15, 0.85);
                            this.grupos.g1.el.style.flex = `${p} 1 0`;
                            this.grupos.g2.el.style.flex = `${1 - p} 1 0`;
                        };
                        const soltar = () => {
                            if (fin) return;
                            fin = true;
                            r.removeEventListener('pointermove', mover);
                            r.classList.remove('activo');
                            this.store.dispatch(acciones.docProporcion(Math.round(p * 1000) / 1000));
                        };
                        r.addEventListener('pointermove', mover);
                        r.addEventListener('pointerup', soltar, { once: true });
                        r.addEventListener('pointercancel', soltar, { once: true });
                    });
                }
            }

            // Un grupo del editor: pestañas + acciones (dividir, maximizar, lista) + cuerpos.
            class GrupoDocs extends Componente {
                constructor(deps, { grupo, inst }) {
                    super(deps);
                    this.grupo = grupo;
                    this.inst = inst;
                    this.pendienteFoco = null;
                    this.el = html(`
                        <div class="as-docs-grupo" data-grupo-doc="${grupo}">
                            <div class="as-doc-header">
                                <div class="as-tabs" role="tablist" aria-label="Documentos abiertos"></div>
                                <div class="as-tab-actions">
                                    <button type="button" class="as-icon" data-menu-dividir title="Dividir y más acciones (Ctrl+\\)" aria-label="Dividir el editor y más acciones">◫</button>
                                    <button type="button" class="as-icon" data-maximizar title="Maximizar el área de documentos (doble clic en una pestaña)" aria-label="Maximizar el área de documentos">⛶</button>
                                    <button type="button" class="as-icon" data-menu-docs title="Documentos abiertos" aria-label="Lista de documentos">▾</button>
                                </div>
                            </div>
                            <div class="as-doc-bodies"></div>
                        </div>`);
                    this.tabs = this.el.querySelector('.as-tabs');
                    this.cuerpos = this.el.querySelector('.as-doc-bodies');
                    if (grupo === 'g1') {
                        this.vacio = html('<div class="as-vacio-centro"><div>No hay documentos abiertos.</div></div>');
                        this.cuerpos.append(this.vacio);
                    }
                    const menuDocs = new MenuAnclado({ root: inst.root, boton: this.el.querySelector('[data-menu-docs]'), generar: () => this.htmlMenuDocs(), etiqueta: 'Documentos' });
                    const menuDiv = new MenuAnclado({ root: inst.root, boton: this.el.querySelector('[data-menu-dividir]'), generar: () => this.htmlMenuDividir(), etiqueta: 'Dividir y más acciones' });
                    this.alLiberar(() => { menuDocs.destruir(); menuDiv.destruir(); });

                    // Tocar o hacer clic dentro del grupo lo enfoca (los comandos actúan sobre su documento activo).
                    this.en(this.el, 'pointerdown', () => this.enfocar(), true);
                    this.en(this.el, 'focusin', () => this.enfocar());
                    this.delegar('click', '[data-maximizar]', () => this.servicios.comandos.ejecutar('documento.maximizar'));
                    this.delegar('click', '[data-tab]', (e, t) => {
                        const cerrar = e.target.closest('[data-tab-cerrar]');
                        if (cerrar) { e.stopPropagation(); this.servicios.comandos.ejecutar('documento.cerrar', t.dataset.tab); return; }
                        const flotar = e.target.closest('[data-tab-flotar]');
                        if (flotar) { e.stopPropagation(); this.servicios.comandos.ejecutar('documento.flotar', t.dataset.tab); return; }
                        this.store.dispatch(acciones.docActivar(t.dataset.tab));
                    }, this.tabs);
                    this.delegar('dblclick', '[data-tab]', (e) => { if (!e.target.closest('button')) this.servicios.comandos.ejecutar('documento.maximizar'); }, this.tabs);
                    this.delegar('auxclick', '[data-tab]', (e, t) => { if (e.button === 1) { e.preventDefault(); this.servicios.comandos.ejecutar('documento.cerrar', t.dataset.tab); } }, this.tabs);
                    this.delegar('keydown', '[data-tab]', (e, t) => this.teclado(e, t), this.tabs);
                    this.en(this.tabs, 'wheel', (e) => { if (e.deltaY) { e.preventDefault(); this.tabs.scrollBy({ left: e.deltaY }); } }, { passive: false });

                    // El enfoque y el botón maximizar solo cambian clases: así un clic en una pestaña no se pierde por redibujar.
                    this.observar((s) => [s.docs.enfoque === grupo && !!s.docs.division], ([enf]) => this.el.classList.toggle('enfocado', enf));
                    this.observar((s) => [!!s.ui.docsMax], ([max]) => {
                        const b = this.el.querySelector('[data-maximizar]');
                        b.textContent = max ? '🗗' : '⛶';
                        b.title = max ? 'Restaurar el área de documentos' : 'Maximizar el área de documentos (doble clic en una pestaña)';
                        b.setAttribute('aria-pressed', String(max));
                    });
                    this.observar((s) => [s.docs.activos[grupo], sel.docsEn(s, 'g2').length > 0,
                        ...sel.docsEn(s, grupo).map((id) => { const it = s.docs.items[id]; return `${id}${SEP}${it.title}${SEP}${it.modified ? 1 : 0}`; })], () => this.pintar());
                }

                enfocar() {
                    const s = this.store.getState();
                    const id = s.docs.activos[this.grupo];
                    if (id && (s.docs.enfoque !== this.grupo || s.docs.active !== id)) this.store.dispatch(acciones.docActivar(id));
                }

                pintar() {
                    const s = this.store.getState();
                    const ids = sel.docsEn(s, this.grupo);
                    const activo = s.docs.activos[this.grupo];
                    if (this.vacio) this.vacio.hidden = ids.length > 0 || sel.docsEn(s, 'g2').length > 0;
                    const conFoco = this.pendienteFoco || (this.tabs.contains(document.activeElement) ? document.activeElement.closest('[data-tab]')?.dataset.tab : null);
                    this.pendienteFoco = null;
                    // Si solo cambia la pestaña activa se actualizan clases (no se reemplazan nodos: el doble clic sigue funcionando).
                    const firma = ids.map((id) => { const it = s.docs.items[id]; return `${id}${SEP}${it.title}${SEP}${it.modified ? 1 : 0}`; }).join('|');
                    if (firma === this.firma) {
                        this.tabs.querySelectorAll('[data-tab]').forEach((t) => {
                            const a = t.dataset.tab === activo;
                            t.classList.toggle('activo', a);
                            t.setAttribute('aria-selected', String(a));
                            t.tabIndex = a ? 0 : -1;
                        });
                    } else this.tabs.innerHTML = ids.map((id) => {
                        const it = s.docs.items[id];
                        const a = id === activo;
                        const t = esc(it.title);
                        return `<div class="as-tab ${a ? 'activo' : ''} ${it.modified ? 'modificado' : ''}" role="tab" tabindex="${a ? 0 : -1}" aria-selected="${a}" title="${t}"
                                     draggable="true" data-drag="doc:${esc(id)}" data-drop-doc="${esc(id)}" data-tab="${esc(id)}">
                                    ${insigniaLenguaje(it.title)}<span class="as-tab-titulo">${t}</span>
                                    <button type="button" class="as-icon as-tab-flotar" data-tab-flotar tabindex="-1" title="Hacer flotante" aria-label="Hacer flotante ${t}">⧉</button>
                                    <span class="as-tab-cerrar-area"><span class="as-tab-punto" aria-hidden="true">●</span>
                                    <button type="button" class="as-icon as-tab-cerrar" data-tab-cerrar tabindex="-1" title="Cerrar (clic central)" aria-label="Cerrar ${t}">✕</button></span>
                                </div>`;
                    }).join('');
                    this.firma = firma;
                    if (conFoco) this.tabs.querySelector(`[data-tab="${CSS.escape(conFoco)}"]`)?.focus();
                    requestAnimationFrame(() => {
                        const tab = this.tabs.querySelector('.as-tab.activo');
                        if (!tab) return;
                        const izq = tab.offsetLeft - this.tabs.offsetLeft;
                        const der = izq + tab.offsetWidth;
                        if (izq < this.tabs.scrollLeft) this.tabs.scrollLeft = izq;
                        else if (der > this.tabs.scrollLeft + this.tabs.clientWidth) this.tabs.scrollLeft = der - this.tabs.clientWidth;
                    });
                }

                htmlMenuDocs() {
                    const s = this.store.getState();
                    const donde = { g1: '', g2: 'grupo 2', flotante: 'flotante' };
                    const item = (id, cerrado) => {
                        const it = s.docs.items[id];
                        const extra = cerrado ? 'reabrir' : (s.docs.division && it.zona === 'g1' ? 'grupo 1' : donde[it.zona] || '');
                        return `<li role="none"><button type="button" role="menuitem" class="as-menu-item ${id === s.docs.active ? 'activo' : ''}" data-comando="documento.abrir" data-arg="${esc(id)}">${insigniaLenguaje(it.title)}<span>${esc(it.title)}</span>${it.modified ? ' ●' : ''}${extra ? `<span class="as-atajo">${extra}</span>` : ''}</button></li>`;
                    };
                    const abiertos = sel.docsAbiertos(s).map((id) => item(id, false)).join('');
                    const cerrados = s.docs.order.filter((id) => s.docs.items[id].closed).map((id) => item(id, true)).join('');
                    return (abiertos || '<li class="as-menu-texto">No hay documentos abiertos</li>')
                        + (cerrados ? `<li class="as-menu-sep" role="separator"></li><li class="as-menu-titulo">Cerrados</li>${cerrados}` : '');
                }

                htmlMenuDividir() {
                    const s = this.store.getState();
                    const div = s.docs.division;
                    const c = this.servicios.comandos;
                    const it = (cmd, arg, texto, marca = '') => {
                        const def = c.obtener(cmd);
                        const ok = def && def.habilitado(arg);
                        return `<li role="none"><button type="button" role="menuitem" class="as-menu-item" data-comando="${cmd}"${arg ? ` data-arg="${arg}"` : ''}${ok ? '' : ' disabled'}><span class="as-check">${marca}</span><span>${texto}</span>${def?.atajo ? `<span class="as-atajo">${def.atajo}</span>` : ''}</button></li>`;
                    };
                    const sep = '<li class="as-menu-sep" role="separator"></li>';
                    return (div
                        ? it('documento.moverGrupo', '', 'Mover al otro grupo') + it('documento.orientacion', '', div === 'h' ? 'Apilar los grupos (uno arriba del otro)' : 'Grupos lado a lado')
                            + it('documento.sincronizar', '', 'Desplazamiento sincronizado', s.docs.sincronizar ? '✓' : '') + it('documento.unirGrupos', '', 'Unir los grupos')
                        : it('documento.dividir', 'h', 'Dividir a la derecha') + it('documento.dividir', 'v', 'Dividir hacia abajo'))
                        + sep + it('documento.flotar', '', 'Hacer flotante el documento')
                        + it('documento.maximizar', '', s.ui.docsMax ? 'Restaurar el área de documentos' : 'Maximizar el área de documentos');
                }

                teclado(e, t) {
                    const tabs = [...this.tabs.querySelectorAll('[data-tab]')];
                    const i = tabs.indexOf(t);
                    let sig = null;
                    if (e.key === 'ArrowRight') sig = tabs[(i + 1) % tabs.length];
                    else if (e.key === 'ArrowLeft') sig = tabs[(i - 1 + tabs.length) % tabs.length];
                    else if (e.key === 'Home') sig = tabs[0];
                    else if (e.key === 'End') sig = tabs[tabs.length - 1];
                    else if (e.key === 'Delete') { e.preventDefault(); this.servicios.comandos.ejecutar('documento.cerrar', t.dataset.tab); return; }
                    if (!sig) return;
                    e.preventDefault();
                    this.pendienteFoco = sig.dataset.tab;
                    this.store.dispatch(acciones.docActivar(sig.dataset.tab));
                    if (this.pendienteFoco) { sig.focus(); this.pendienteFoco = null; }
                }
            }

            // Documento en ventana flotante (mismo comportamiento que las de paneles).
            class VentanaDocumento extends Componente {
                constructor(deps, { docId, capa }) {
                    super(deps);
                    this.docId = docId;
                    this.capa = capa;
                    this.el = html(`
                        <div class="as-float-win as-float-doc">
                            <section class="as-group">
                                <header class="as-group-header">
                                    <span class="as-group-title"></span>
                                    <span class="as-controls">
                                        <button type="button" class="as-icon" data-accion="maximizar" title="Maximizar" aria-label="Maximizar">🗖</button>
                                        <button type="button" class="as-icon" data-accion="acoplar" title="Volver al editor" aria-label="Volver al editor">◱</button>
                                        <button type="button" class="as-icon" data-accion="cerrar" title="Cerrar" aria-label="Cerrar">✕</button>
                                    </span>
                                </header>
                                <div class="as-group-body"></div>
                            </section>
                        </div>`);
                    this.cabecera = this.el.querySelector('.as-group-header');
                    this.alLiberar(this.servicios.ubicacion.registrarCuerpo(`doc:${docId}`, this.el.querySelector('.as-group-body')));
                    this.delegar('click', '[data-accion]', (e, b) => {
                        e.stopPropagation();
                        const cmd = { maximizar: null, acoplar: 'documento.acoplar', cerrar: 'documento.cerrar' }[b.dataset.accion];
                        if (cmd) this.servicios.comandos.ejecutar(cmd, docId);
                        else this.store.dispatch(acciones.docMaximizarFlotante(docId));
                    });
                    this.observar((s) => {
                        const it = s.docs.items[docId];
                        const f = (it && it.float) || flotanteDoc(0);
                        return [f.x, f.y, f.w, f.h, !!(it && it.maximized), it ? it.title : '', !!(it && it.modified), s.docs.active === docId];
                    }, ([x, y, w, h, max, titulo, mod, activo]) => {
                        this.el.classList.toggle('maximizada', max);
                        Object.assign(this.el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
                        this.cabecera.querySelector('.as-group-title').innerHTML = `${insigniaLenguaje(titulo)} ${esc(titulo)}${mod ? ' ●' : ''}`;
                        this.el.setAttribute('aria-label', titulo);
                        const b = this.el.querySelector('[data-accion="maximizar"]');
                        b.textContent = max ? '🗗' : '🗖';
                        b.title = max ? 'Restaurar' : 'Maximizar';
                        this.el.classList.toggle('enfocada', activo);
                        if (activo) this.el.style.zIndex = String(++VentanaFlotante.z);
                    });
                    this.en(this.el, 'pointerdown', () => {
                        this.el.style.zIndex = String(++VentanaFlotante.z);
                        if (this.store.getState().docs.active !== docId) this.store.dispatch(acciones.docActivar(docId));
                    }, true);
                    this.en(this.cabecera, 'pointerdown', (e) => this.arrastrar(e));
                    this.en(this.cabecera, 'dblclick', (e) => { if (!e.target.closest('[data-accion]')) this.store.dispatch(acciones.docMaximizarFlotante(docId)); });
                    const guardarTam = debounce(() => {
                        if (this.destruido || this.el.classList.contains('maximizada') || !this.el.offsetWidth || this.el.closest('.as-compacto')) return;
                        const it = this.store.getState().docs.items[docId];
                        if (it && it.float && (Math.abs(this.el.offsetWidth - it.float.w) > 1 || Math.abs(this.el.offsetHeight - it.float.h) > 1)) {
                            this.store.dispatch(acciones.docGeometria(docId, { w: this.el.offsetWidth, h: this.el.offsetHeight }));
                        }
                    }, 250);
                    const ro = new ResizeObserver(guardarTam);
                    ro.observe(this.el);
                    this.alLiberar(() => { ro.disconnect(); guardarTam.cancel(); });
                }
                arrastrar(e) {
                    if (e.button !== 0 || e.target.closest('[data-accion]') || this.el.classList.contains('maximizada') || this.el.closest('.as-compacto')) return;
                    e.preventDefault();
                    const cab = this.cabecera;
                    cab.setPointerCapture(e.pointerId);
                    const capa = this.capa.getBoundingClientRect();
                    const x0 = this.el.offsetLeft;
                    const y0 = this.el.offsetTop;
                    let nx = x0;
                    let ny = y0;
                    let fin = false;
                    const mover = (ev) => {
                        nx = clamp(x0 + ev.clientX - e.clientX, 80 - this.el.offsetWidth, capa.width - 80);
                        ny = clamp(y0 + ev.clientY - e.clientY, 0, capa.height - 30);
                        this.el.style.left = `${nx}px`;
                        this.el.style.top = `${ny}px`;
                    };
                    const soltar = () => {
                        if (fin) return;
                        fin = true;
                        cab.removeEventListener('pointermove', mover);
                        this.store.dispatch(acciones.docGeometria(this.docId, { x: Math.round(nx), y: Math.round(ny) }));
                    };
                    cab.addEventListener('pointermove', mover);
                    cab.addEventListener('pointerup', soltar, { once: true });
                    cab.addEventListener('pointercancel', soltar, { once: true });
                }
            }

            // Contenido simple: un solo cuerpo; "nuevo" reemplaza el contenido (el original se conserva).
            class ContenidoSimple extends Componente {
                constructor(deps, { el, inst, estacionamiento }) {
                    super(deps, { el });
                    this.inst = inst;
                    this.estacionamiento = estacionamiento;
                    this.original = document.createElement('div');
                    this.original.className = 'as-simple-cuerpo';
                    this.original.append(...[...el.childNodes].filter((n) => !(n.nodeType === 1 && n.matches('template'))));
                    el.append(this.original);
                    this.actual = null;   // cuerpo creado desde plantilla
                    this.observar((s) => { const it = s.docs.items[SIMPLE]; return [it.plantillaId, it.rev]; }, ([pid]) => this.pintar(pid));
                }
                pintar(plantillaId) {
                    if (this.actual) { this.servicios.activador.desactivar(this.actual); this.actual.remove(); this.actual = null; }
                    const t = plantillaId && this.inst.mapaPlantillas.get(plantillaId);
                    if (!t) { this.el.insertBefore(this.original, this.el.firstChild); return; }
                    this.estacionamiento.appendChild(this.original);   // se conserva para "Restablecer"
                    this.actual = document.createElement('div');
                    this.actual.className = 'as-simple-cuerpo';
                    this.actual.append(contenidoDePlantilla(t));
                    this.el.insertBefore(this.actual, this.el.firstChild);
                }
            }

            // Ubicación: coloca cada <section> del maquetado donde el estado indica y activa lo visible.
            class Ubicacion {
                constructor({ store, root, estacionamiento, activador }) {
                    this.store = store;
                    this.root = root;
                    this.estacionamiento = estacionamiento;
                    this.activador = activador;
                    this.cuerpos = new Map();
                    this.secciones = new Map();
                }
                registrarCuerpo(clave, el) {
                    this.cuerpos.set(clave, el);
                    return () => { if (this.cuerpos.get(clave) === el) this.cuerpos.delete(clave); };
                }
                estacionar(contenedor) {
                    if (!contenedor) return;
                    [...contenedor.children].forEach((c) => { if (c.dataset.as === 'app-studio-panel') this.estacionamiento.appendChild(c); });
                }
                aplicar() {
                    const s = this.store.getState();
                    for (const [pid, sec] of this.secciones) {
                        const p = s.panels[pid];
                        const g = p && !p.closed ? grupoDe(s, pid) : null;
                        let destino = this.estacionamiento;
                        let visible = false;
                        if (g) {
                            if (s.ui.flyout === pid && this.cuerpos.has('flyout')) { destino = this.cuerpos.get('flyout'); visible = true; }
                            else if (this.cuerpos.has(g.id)) { destino = this.cuerpos.get(g.id); visible = g.active === pid; }
                        }
                        if (sec.parentElement !== destino) destino.appendChild(sec);
                        sec.hidden = !visible;
                    }
                    this.activador.activar(this.root);
                }
            }

            // Activa (perezosamente) los data-component visibles y las instancias anidadas.
            class Activador {
                constructor({ root, inst }) { this.root = root; this.inst = inst; this.vivos = new Map(); this.anidadas = new Map(); }
                visible(el) { return !el.closest('[hidden], .as-parking'); }
                activar(contenedor) {
                    if (!contenedor) return;
                    for (const el of contenedor.querySelectorAll('[data-component]')) {
                        if (this.vivos.has(el) || !esPropio(this.root, el) || !this.visible(el)) continue;
                        const Clase = REGISTRO.get(el.dataset.component);
                        if (!Clase) continue;   // se activará cuando se registre
                        const doc = el.closest('[data-as="app-studio-documento"]');
                        const panel = el.closest('[data-as="app-studio-panel"]');
                        const ctx = {
                            el, props: parseJSON(el.dataset.props, {}),
                            docId: doc && esPropio(this.root, doc) ? doc.dataset.id
                                : (el.closest('[data-as="app-studio-contenido-simple"]') && esPropio(this.root, el.closest('[data-as="app-studio-contenido-simple"]')) ? SIMPLE : null),
                            panelId: panel && esPropio(this.root, panel) ? panel.dataset.id : null,
                        };
                        try { this.vivos.set(el, new Clase(this.inst.deps, ctx)); } catch (err) {
                            console.error(`[AppStudio] No se pudo activar "${el.dataset.component}"`, err);
                            this.vivos.set(el, null);
                        }
                    }
                    for (const r of contenedor.querySelectorAll(RAIZ)) {
                        if (this.anidadas.has(r) || !esRaizHija(this.root, r) || !this.visible(r)) continue;
                        const doc = r.closest('[data-as="app-studio-documento"]');
                        this.anidadas.set(r, new Instancia(r, { padre: this.inst, docId: doc?.dataset.id }));
                    }
                }
                desactivar(contenedor) {
                    for (const [el, c] of this.vivos) if (contenedor.contains(el)) { c?.destruir(); this.vivos.delete(el); }
                    for (const [r, i] of this.anidadas) if (contenedor.contains(r)) { i.destruir(); this.anidadas.delete(r); }
                }
                destruir() { this.desactivar(this.root); }
            }

            // Arrastrar y soltar: paneles (pestaña), grupos (cabecera) y documentos (pestaña).
            class Arrastre {
                constructor({ store, root }) { this.store = store; this.root = root; this.origen = null; this.pintado = null; }
                conectar() {
                    const r = this.root;
                    const on = (t, f) => { r.addEventListener(t, f); return () => r.removeEventListener(t, f); };
                    const offs = [
                        on('dragstart', (e) => {
                            const src = e.target.closest?.('[data-drag]');
                            if (!src || !esPropio(r, src)) return;
                            e.stopPropagation();
                            const [tipo, ...resto] = src.dataset.drag.split(':');
                            this.origen = { tipo, id: resto.join(':') };
                            e.dataTransfer.setData('text/plain', src.dataset.drag);
                            e.dataTransfer.effectAllowed = 'move';
                            setTimeout(() => { if (this.origen) r.classList.add('as-arrastrando'); }, 0);
                        }),
                        on('dragover', (e) => {
                            if (!this.origen) return;
                            const t = this.destino(e);
                            this.pintar(t);
                            if (t) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; }
                        }),
                        on('drop', (e) => {
                            if (!this.origen) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const t = this.destino(e);
                            const o = this.origen;
                            this.limpiar();
                            if (!t) return;
                            if (o.tipo === 'doc') this.store.dispatch(t.dividir ? acciones.docDividir(o.id, t.dividir) : acciones.docMover(o.id, t.id, t.antes, t.grupo));
                            else if (o.tipo === 'panel') this.store.dispatch(acciones.panelMover(o.id, t.zona, t.grupo, t.modo));
                            else if (o.tipo === 'grupo') this.store.dispatch(acciones.grupoMover(o.id, t.zona, t.grupo, t.modo));
                        }),
                        on('dragend', () => this.limpiar()),
                    ];
                    return () => offs.forEach((f) => f());
                }
                destino(e) {
                    const el = e.target;
                    if (!el.closest || el.closest('[data-no-drop]')) return null;
                    if (this.origen.tipo === 'doc') {
                        const tab = el.closest('[data-drop-doc]');
                        if (tab && esPropio(this.root, tab)) {
                            if (tab.dataset.dropDoc === this.origen.id) return null;
                            const r = tab.getBoundingClientRect();
                            const antes = e.clientX - r.left < r.width / 2;
                            return { el: tab, id: tab.dataset.dropDoc, antes, grupo: tab.closest('[data-grupo-doc]')?.dataset.grupoDoc, cls: antes ? 'as-drop-antes-h' : 'as-drop-despues-h' };
                        }
                        const zg = el.closest('[data-grupo-doc]');
                        if (!zg || !esPropio(this.root, zg)) return null;
                        const s = this.store.getState();
                        const cuerpo = el.closest('.as-doc-bodies');
                        if (!s.docs.division) {
                            // Sin dividir: soltar en la mitad derecha o inferior del editor lo divide (como VS Code).
                            if (!cuerpo) return null;
                            const r = cuerpo.getBoundingClientRect();
                            if ((e.clientX - r.left) / r.width > 0.6) return { el: cuerpo, dividir: 'h', cls: 'as-drop-dividir-h' };
                            if ((e.clientY - r.top) / r.height > 0.6) return { el: cuerpo, dividir: 'v', cls: 'as-drop-dividir-v' };
                            return null;
                        }
                        return { el: zg.querySelector('.as-doc-bodies') || zg, id: null, grupo: zg.dataset.grupoDoc, cls: 'as-drop-zona' };
                    }
                    const marco = el.closest('[data-drop-grupo]');
                    if (marco && esPropio(this.root, marco)) {
                        const gid = marco.dataset.dropGrupo;
                        if (this.origen.tipo === 'grupo' && gid === this.origen.id) return null;
                        const r = marco.getBoundingClientRect();
                        const h = marco.dataset.orientacion === 'h';
                        const f = h ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
                        const zona = marco.closest('[data-drop-zona]')?.dataset.dropZona || null;
                        if (!zona || (f > 0.3 && f < 0.7)) return { el: marco, zona, grupo: gid, modo: 'unir', cls: 'as-drop-unir' };
                        const antes = f <= 0.3;
                        return { el: marco, zona, grupo: gid, modo: antes ? 'antes' : 'despues', cls: `as-drop-${antes ? 'antes' : 'despues'}${h ? '-h' : ''}` };
                    }
                    const z = el.closest('[data-drop-zona]');
                    if (z && esPropio(this.root, z)) return { el: z, zona: z.dataset.dropZona, grupo: null, modo: null, cls: 'as-drop-zona' };
                    return null;
                }
                pintar(t) {
                    if (this.pintado && (!t || this.pintado.el !== t.el || this.pintado.cls !== t.cls)) this.pintado.el.classList.remove(this.pintado.cls);
                    if (t) { t.el.classList.add(t.cls); this.pintado = t; } else this.pintado = null;
                }
                limpiar() { this.pintar(null); this.origen = null; this.root.classList.remove('as-arrastrando'); }
            }

            /* ------------------------------------------------------------------ */
            /* §8 Instancia (raíz de composición por cada data-as="app-studio")   */
            /* ------------------------------------------------------------------ */
            class Instancia {
                constructor(root, { padre = null, docId = null } = {}) {
                    if (POR_RAIZ.has(root)) return POR_RAIZ.get(root);
                    this.root = root;
                    this.padre = padre;
                    this.clave = root.dataset.id || (padre ? `${padre.clave}/${docId || 'anidado'}` : 'principal');
                    this.componentes = [];
                    this.liberar = [];
                    root.classList.add('as-root');

                    const propios = (selector) => [...root.querySelectorAll(selector)].filter((el) => esPropio(root, el));
                    const vistos = new Set();
                    const secciones = propios('[data-as="app-studio-panel"]').filter((el, i) => {
                        if (!el.dataset.id) el.dataset.id = `panel-${i + 1}`;
                        if (vistos.has(el.dataset.id)) { console.warn(`[AppStudio] Panel duplicado: ${el.dataset.id}`); return false; }
                        vistos.add(el.dataset.id);
                        return true;
                    });
                    const hostDocs = propios('[data-as="app-studio-contenido-documentos"]')[0] || null;
                    const hostSimple = hostDocs ? null : propios('[data-as="app-studio-contenido-simple"]')[0] || null;
                    const articulos = hostDocs ? propios('[data-as="app-studio-documento"]').filter((a) => hostDocs.contains(a)) : [];
                    articulos.forEach((a, i) => { if (!a.dataset.id) a.dataset.id = `doc-${i + 1}`; });
                    this.mapaPlantillas = new Map(propios('template[data-as="app-studio-plantilla"]').map((t) => [t.dataset.id, t]));

                    const num = (v, def) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : def);
                    const maquetado = {
                        paneles: secciones.map((el) => ({
                            id: el.dataset.id,
                            title: el.dataset.title || el.dataset.id,
                            dock: LADOS.includes(el.dataset.dock) ? el.dataset.dock : 'left',
                            grupo: el.dataset.grupo || null,
                            closed: el.hasAttribute('data-cerrado'),
                            autoOcultar: el.dataset.autoOcultar === 'true',
                            icono: el.dataset.icono || '',
                        })),
                        documentos: articulos.map((a) => ({ id: a.dataset.id, title: a.dataset.title || a.dataset.id, closed: a.hasAttribute('data-cerrado') })),
                        docActivo: articulos.find((a) => a.hasAttribute('data-activo'))?.dataset.id || null,
                        tamanos: { left: num(root.dataset.anchoIzquierda, 250), right: num(root.dataset.anchoDerecha, 280), bottom: num(root.dataset.altoInferior, 200), top: num(root.dataset.altoSuperior, 150) },
                        modo: hostDocs ? 'documentos' : hostSimple ? 'simple' : null,
                    };

                    // Estructura del shell alrededor del maquetado
                    const shell = html(`
                        <div class="as-main">
                            <div class="as-edge as-edge-v" data-edge="left"></div>
                            <div class="as-dock" data-drop-zona="left"></div>
                            <div class="as-resizer-h" data-sep="left" role="separator" aria-label="Redimensionar panel izquierdo"></div>
                            <div class="as-center">
                                <div class="as-edge as-edge-h as-edge-top" data-edge="top"></div>
                                <div class="as-dock as-dock-h" data-drop-zona="top"></div>
                                <div class="as-resizer-v" data-sep="top" role="separator" aria-label="Redimensionar panel superior"></div>
                                <div class="as-center-host"></div>
                                <div class="as-resizer-v" data-sep="bottom" role="separator" aria-label="Redimensionar panel inferior"></div>
                                <div class="as-dock as-dock-h" data-drop-zona="bottom"></div>
                                <div class="as-edge as-edge-h" data-edge="bottom"></div>
                            </div>
                            <div class="as-resizer-h" data-sep="right" role="separator" aria-label="Redimensionar panel derecho"></div>
                            <div class="as-dock" data-drop-zona="right"></div>
                            <div class="as-edge as-edge-v" data-edge="right"></div>
                        </div>`);
                    const q = (s) => shell.querySelector(s);
                    const centroHost = q('.as-center-host');
                    const estacionamiento = html('<div class="as-parking" aria-hidden="true"></div>');
                    const capa = html('<div class="as-floating"></div>');
                    root.append(shell, capa, estacionamiento);
                    secciones.forEach((s) => estacionamiento.appendChild(s));
                    if (hostDocs) centroHost.appendChild(hostDocs);
                    if (hostSimple) centroHost.appendChild(hostSimple);

                    // Servicios de la instancia (contenedor DI)
                    const c = new Contenedor()
                        .registrar('bus', () => new EventBus())
                        .registrar('persistencia', () => new Persistencia({ clave: this.clave, activa: root.dataset.persistir !== 'false' }))
                        .registrar('store', (k) => createStore(reducer, k.resolver('persistencia').cargar(estadoDesdeMaquetado(maquetado), this.mapaPlantillas)))
                        .registrar('comandos', (k) => new Comandos({ bus: k.resolver('bus'), esRaiz: !padre }))
                        .registrar('activador', () => new Activador({ root, inst: this }))
                        .registrar('ubicacion', (k) => new Ubicacion({ store: k.resolver('store'), root, estacionamiento, activador: k.resolver('activador') }))
                        .registrar('arrastre', (k) => new Arrastre({ store: k.resolver('store'), root }))
                        .registrar('guias', () => new Guias(shell));
                    this.contenedor = c;
                    this.store = c.resolver('store');
                    this.bus = c.resolver('bus');
                    this.comandos = c.resolver('comandos');
                    this.persistencia = c.resolver('persistencia');
                    this.ubicacion = c.resolver('ubicacion');
                    this.activador = c.resolver('activador');
                    this.inicial = estadoDesdeMaquetado(maquetado);
                    secciones.forEach((s) => this.ubicacion.secciones.set(s.dataset.id, s));

                    // Responsive por CONTENEDOR: compacto si la instancia mide menos que data-compacto (640 px).
                    const umbral = num(root.dataset.compacto, 640);
                    const medir = () => {
                        const ancho = root.clientWidth;
                        if (!ancho) return;   // oculta (display:none): no cambiar
                        const compacto = ancho < umbral;
                        root.classList.toggle('as-compacto', compacto);
                        this.store.dispatch(acciones.compacto(compacto));
                    };
                    const tactil = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
                    root.classList.toggle('as-tactil', tactil);
                    medir();
                    const ro = new ResizeObserver(medir);
                    ro.observe(root);
                    this.liberar.push(() => ro.disconnect());

                    this.deps = Object.freeze({
                        store: this.store,
                        bus: this.bus,
                        servicios: Object.freeze({
                            comandos: this.comandos, ubicacion: this.ubicacion, activador: this.activador,
                            guias: c.resolver('guias'), resaltador: RESALTADOR, dialogo: Dialogo, instancia: this,
                        }),
                    });


                    // Puente opcional con el Bus de la instancia de afuera
                    if (padre) {
                        const lista = (v) => (v || '').split(',').map((x) => x.trim()).filter(Boolean);
                        const subir = lista(root.dataset.puenteSubir);
                        const bajar = lista(root.dataset.puenteBajar);
                        if (subir.length) this.liberar.push(this.bus.conectar(padre.bus, subir));
                        if (bajar.length) this.liberar.push(padre.bus.conectar(this.bus, bajar));
                    }

                    registrarComandos(this);
                    this.comandos.enlazarTeclado(root);
                    // Editor dividido: con "desplazamiento sincronizado", el otro grupo acompaña al que se desplaza.
                    this.liberar.push(this.bus.on('editor:desplazamiento', ({ docId, top, left }) => {
                        const s = this.store.getState();
                        const it = s.docs.items[docId];
                        if (!s.docs.sincronizar || !s.docs.division || !it || !GRUPOS_DOC.includes(it.zona)) return;
                        const otro = s.docs.activos[it.zona === 'g1' ? 'g2' : 'g1'];
                        if (otro && otro !== docId) this.bus.emit('editor:desplazar', { docId: otro, top, left });
                    }));
                    this.liberar.push(c.resolver('arrastre').conectar());
                    this.liberar.push(this.persistencia.conectar(this.store));
                    this.conectarDeclarativo();

                    // Componentes del shell
                    const d = this.deps;
                    LADOS.forEach((lado) => {
                        this.componentes.push(new Muelle(d, { lado, el: shell.querySelector(`.as-dock[data-drop-zona="${lado}"]`), separador: shell.querySelector(`[data-sep="${lado}"]`) }));
                        this.componentes.push(new BarraLateral(d, { lado, el: shell.querySelector(`[data-edge="${lado}"]`) }));
                    });
                    this.componentes.push(new Desplegable(d, { root, anfitriones: { left: shell, right: shell, bottom: q('.as-center'), top: q('.as-center') } }));
                    this.componentes.push(new CapaFlotante(d, { el: capa }));
                    if (hostDocs) {
                        this.componentes.push(new Documentos(d, { el: hostDocs, articulos, plantillas: this.mapaPlantillas, inst: this }));
                    } else if (hostSimple) {
                        this.componentes.push(new ContenidoSimple(d, { el: hostSimple, inst: this, estacionamiento }));
                    }

                    // Lista de paneles para la aplicación: la consulta con paneles() y escucha paneles:cambio.
                    this.liberar.push(this.store.subscribe(
                        (s) => Object.values(s.panels).map((p) => { const g = grupoDe(s, p.id); return `${p.id}${SEP}${p.title}${SEP}${p.closed}${SEP}${g ? zonaDe(s, g.id) : ''}${SEP}${g ? g.pinned : ''}`; }),
                        () => this.bus.emit('paneles:cambio', { paneles: this.paneles() }),
                    ));

                    // Ubicar paneles y activar lo visible tras cada cambio (después de los marcos).
                    this.liberar.push(this.store.subscribe((s) => s, () => this.ubicacion.aplicar(), Object.is));
                    this.ubicacion.aplicar();

                    POR_RAIZ.set(root, this);
                    INSTANCIAS.add(this);
                    root.classList.add('as-listo');
                    this.bus.emit('salida:escribir', {
                        texto: `${padre ? 'Instancia anidada' : 'AppStudio v4'} "${this.clave}" iniciada${this.persistencia.restaurado ? ' (diseño restaurado)' : ''}.`,
                    });
                }

                // Plantillas disponibles (para que la aplicación ofrezca "nuevo" o "cambiar contenido").
                plantillas() {
                    return [...this.mapaPlantillas.values()].map((t) => ({
                        id: t.dataset.id, titulo: t.dataset.title || t.dataset.id, ext: t.dataset.ext || '',
                        tipo: t.dataset.componente ? 'componente' : 'maquetado',
                    }));
                }

                // Estado de los paneles para que la aplicación construya su propio menú.
                paneles() {
                    const s = this.store.getState();
                    return Object.values(s.panels).map((p) => {
                        const g = grupoDe(s, p.id);
                        const zona = g ? zonaDe(s, g.id) : null;
                        return {
                            id: p.id, titulo: p.title, icono: p.icono || '', abierto: !p.closed, zona,
                            autoOcultar: !!g && zona !== 'floating' && !g.pinned,
                            activo: !!g && g.active === p.id,
                        };
                    });
                }

                // data-comando y data-seleccion en cualquier elemento propio de la instancia.
                conectarDeclarativo() {
                    const r = this.root;
                    const manejar = (e) => {
                        const el = e.target.closest?.('[data-comando]');
                        if (el && esPropio(r, el) && (el.dataset.comandoEvento || 'click') === e.type) {
                            this.comandos.ejecutar(el.dataset.comando, el.dataset.arg);
                        }
                        if (e.type !== 'click') return;
                        const s = e.target.closest?.('[data-seleccion]');
                        if (s && esPropio(r, s)) {
                            r.querySelectorAll('.as-seleccionado').forEach((x) => { if (esPropio(r, x)) x.classList.remove('as-seleccionado'); });
                            s.classList.add('as-seleccionado');
                            this.bus.emit('seleccion:cambio', parseJSON(s.dataset.seleccion, {}));
                        }
                    };
                    r.addEventListener('click', manejar);
                    r.addEventListener('dblclick', manejar);
                    this.liberar.push(() => { r.removeEventListener('click', manejar); r.removeEventListener('dblclick', manejar); });
                }

                destruir() {
                    this.persistencia.guardar(this.store.getState());
                    this.activador.destruir();
                    this.componentes.forEach((c) => c.destruir());
                    this.liberar.forEach((f) => f());
                    this.contenedor.resolver('guias').destruir();
                    INSTANCIAS.delete(this);
                    POR_RAIZ.delete(this.root);
                }
            }

            function registrarComandos(inst) {
                const { store, bus, comandos } = inst;
                const st = () => store.getState();
                const titulo = (id) => st().docs.items[id]?.title || (id === SIMPLE ? 'Contenido' : id);
                const guardar = (id) => {
                    bus.emit('documento:guardar', { docId: id });
                    store.dispatch(acciones.docModificado(id, false));
                    bus.emit('documento:guardado', { docId: id, titulo: titulo(id) });
                    bus.emit('salida:escribir', { texto: `Guardado: ${titulo(id)}` });
                };
                const activoGrupo = (gid) => st().groups[gid]?.active;

                comandos.registrar('panel.abrir', { etiqueta: 'Mostrar panel', ejecutar: (id) => store.dispatch(acciones.panelAbrir(id)) });
                comandos.registrar('panel.cerrar', { etiqueta: 'Cerrar panel', ejecutar: (id) => store.dispatch(acciones.panelCerrar(id)) });
                comandos.registrar('panel.flotar', { etiqueta: 'Hacer flotante', ejecutar: (id) => store.dispatch(acciones.panelMover(id, 'floating')) });
                comandos.registrar('grupo.flotar', { etiqueta: 'Hacer flotante', ejecutar: (gid) => store.dispatch(acciones.panelMover(activoGrupo(gid), 'floating')) });
                comandos.registrar('grupo.cerrar', { etiqueta: 'Cerrar', ejecutar: (gid) => store.dispatch(acciones.panelCerrar(activoGrupo(gid))) });
                comandos.registrar('grupo.ocultar', { etiqueta: 'Ocultar automáticamente', ejecutar: (gid) => store.dispatch(acciones.grupoFijar(gid)) });
                comandos.registrar('grupo.acoplar', { etiqueta: 'Acoplar', ejecutar: (gid) => store.dispatch(acciones.grupoAcoplar(gid)) });
                comandos.registrar('grupo.maximizar', { etiqueta: 'Maximizar', ejecutar: (gid) => store.dispatch(acciones.grupoMaximizar(gid)) });

                comandos.registrar('documento.nuevo', {
                    etiqueta: 'Nuevo documento', atajo: 'Ctrl+Alt+N',
                    habilitado: () => inst.mapaPlantillas.size > 0,
                    ejecutar: async (plantillaId) => {
                        const t = inst.mapaPlantillas.get(plantillaId) || inst.mapaPlantillas.values().next().value;
                        const simple = st().docs.items[SIMPLE];
                        if (simple?.modified && !(await Dialogo.confirmar('El contenido actual tiene cambios sin guardar.\n¿Reemplazarlo por el nuevo?', { titulo: 'Reemplazar contenido', ok: 'Reemplazar', contenedor: inst.root }))) return;
                        store.dispatch(acciones.docAgregar(t.dataset.id, t.dataset.title || 'Documento', t.dataset.ext || ''));
                        bus.emit('salida:escribir', { texto: `${simple ? 'Contenido reemplazado por' : 'Documento creado'}: ${titulo(st().docs.active)}` });
                    },
                });
                comandos.registrar('documento.abrir', { etiqueta: 'Abrir documento', ejecutar: (id) => store.dispatch(acciones.docAbrir(id)) });
                const hayDocs = () => !st().docs.items[SIMPLE];
                comandos.registrar('documento.dividir', {
                    etiqueta: 'Dividir el editor', atajo: 'Ctrl+\\',
                    habilitado: () => hayDocs() && (!!st().docs.division || sel.docsEn(st(), 'g1').length >= 2),
                    ejecutar: (orientacion) => store.dispatch(acciones.docDividir(null, orientacion === 'v' ? 'v' : 'h')),
                });
                comandos.registrar('documento.moverGrupo', {
                    etiqueta: 'Mover al otro grupo', habilitado: () => !!st().docs.division,
                    ejecutar: (id) => store.dispatch(acciones.docDividir(id || null)),
                });
                comandos.registrar('documento.orientacion', { etiqueta: 'Cambiar orientación', habilitado: () => !!st().docs.division, ejecutar: () => store.dispatch(acciones.docOrientacion()) });
                comandos.registrar('documento.unirGrupos', { etiqueta: 'Unir los grupos', habilitado: () => !!st().docs.division, ejecutar: () => store.dispatch(acciones.docUnir()) });
                comandos.registrar('documento.sincronizar', { etiqueta: 'Desplazamiento sincronizado', habilitado: () => !!st().docs.division, ejecutar: () => store.dispatch(acciones.docSincronizar()) });
                comandos.registrar('documento.flotar', {
                    etiqueta: 'Hacer flotante el documento', habilitado: (id) => hayDocs() && !!(st().docs.items[id || st().docs.active]),
                    ejecutar: (id) => store.dispatch(acciones.docFlotar(id || st().docs.active)),
                });
                comandos.registrar('documento.acoplar', { etiqueta: 'Volver al editor', ejecutar: (id) => store.dispatch(acciones.docAcoplar(id || st().docs.active)) });
                comandos.registrar('documento.maximizar', { etiqueta: 'Maximizar el área de documentos', ejecutar: () => store.dispatch(acciones.docsMaximizar()) });
                comandos.registrar('documento.cerrar', {
                    etiqueta: 'Cerrar documento',
                    ejecutar: async (id) => {
                        const it = st().docs.items[id];
                        if (!it) return;
                        if (it.modified && !(await Dialogo.confirmar(`"${it.title}" tiene cambios sin guardar.\n¿Cerrar y descartar los cambios?`, { titulo: 'Cambios sin guardar', ok: 'Descartar y cerrar', contenedor: inst.root }))) return;
                        if (it.modified) bus.emit('documento:descartar', { docId: id });
                        store.dispatch(acciones.docCerrar(id));
                    },
                });
                comandos.registrar('documento.guardar', {
                    etiqueta: 'Guardar', atajo: 'Ctrl+S',
                    habilitado: () => !!st().docs.items[st().docs.active]?.modified,
                    ejecutar: () => guardar(st().docs.active),
                });
                comandos.registrar('documento.guardarTodo', {
                    etiqueta: 'Guardar todo', atajo: 'Ctrl+Shift+S',
                    habilitado: () => Object.values(st().docs.items).some((d) => d.modified),
                    ejecutar: () => Object.values(st().docs.items).filter((d) => d.modified).forEach((d) => guardar(d.id)),
                });
                comandos.registrar('vista.restablecer', {
                    etiqueta: 'Restablecer diseño',
                    ejecutar: async () => {
                        if (!(await Dialogo.confirmar('Se restablecerá la disposición del maquetado original.\nLo creado desde plantillas se cerrará.', { titulo: 'Restablecer diseño', ok: 'Restablecer', contenedor: inst.root }))) return;
                        inst.persistencia.limpiar();
                        const inicial = structuredClone(inst.inicial);
                        inicial.ui.compacto = !!st().ui.compacto;
                        store.dispatch(acciones.restablecer(inicial));
                        bus.emit('salida:escribir', { texto: 'Diseño restablecido.' });
                    },
                });
            }

            /* ------------------------------------------------------------------ */
            /* §9 Componentes de ejemplo (se registran como cualquier otro)       */
            /* ------------------------------------------------------------------ */
            class EditorCodigo extends Componente {
                constructor(deps, ctx) {
                    super(deps, ctx);
                    const fuente = this.el.querySelector('script[type="text/plain"]');
                    const inicial = (fuente ? fuente.textContent : this.el.textContent).replace(/^\r?\n/, '');
                    this.lenguaje = this.props.lenguaje || 'plain';
                    this.base = inicial;
                    this.lineas = 0;
                    this.el.innerHTML = `
                        <div class="as-code">
                            <div class="as-code-gutter" aria-hidden="true"><div class="as-code-gutter-inner"></div></div>
                            <div class="as-code-area">
                                <pre class="as-code-hl" aria-hidden="true"><code></code></pre>
                                <textarea class="as-code-input" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off" aria-label="Editor de código" title="Tab inserta 4 espacios · Esc sale del editor"></textarea>
                            </div>
                        </div>`;
                    this.el.style.cssText += ';flex:1;min-height:0;display:flex;';
                    this.ta = this.el.querySelector('textarea');
                    this.pre = this.el.querySelector('pre');
                    this.code = this.el.querySelector('code');
                    this.gutter = this.el.querySelector('.as-code-gutter-inner');
                    this.ta.value = inicial;
                    this.pintar();
                    this.en(this.ta, 'input', () => this.cambio());
                    this.en(this.ta, 'scroll', () => {
                        this.sincronizar();
                        if (!this.moviendo && this.docId) this.bus.emit('editor:desplazamiento', { docId: this.docId, top: this.ta.scrollTop, left: this.ta.scrollLeft });
                    });
                    this.escuchar('editor:desplazar', ({ docId, top, left }) => {
                        if (docId !== this.docId) return;
                        this.moviendo = true;
                        this.ta.scrollTop = top;
                        this.ta.scrollLeft = left;
                        this.sincronizar();
                        requestAnimationFrame(() => { this.moviendo = false; });
                    });
                    this.en(this.ta, 'keydown', (e) => this.tecla(e));
                    this.escuchar('documento:guardar', ({ docId }) => { if (docId === this.docId) this.base = this.ta.value; });
                    this.escuchar('documento:descartar', ({ docId }) => { if (docId === this.docId) { this.ta.value = this.base; this.pintar(); } });
                }
                cambio() {
                    this.pintar();
                    if (this.docId) this.store.dispatch(this.acciones.docModificado(this.docId, this.ta.value !== this.base));
                }
                tecla(e) {
                    const ta = this.ta;
                    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
                        e.preventDefault();
                        ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end');
                        this.cambio();
                    } else if (e.key === 'Enter' && !e.ctrlKey && !e.altKey) {
                        const ini = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
                        const sang = /^[ \t]*/.exec(ta.value.slice(ini, ta.selectionStart))[0];
                        if (!sang) return;
                        e.preventDefault();
                        ta.setRangeText(`\n${sang}`, ta.selectionStart, ta.selectionEnd, 'end');
                        this.cambio();
                    } else if (e.key === 'Escape') {
                        e.stopPropagation();   // primer Escape: salir del editor; el siguiente ya llega al contenedor
                        ta.blur();
                    }
                }
                pintar() {
                    const v = this.ta.value;
                    this.code.innerHTML = this.servicios.resaltador.resaltar(v, this.lenguaje) + (v.endsWith('\n') || !v ? ' ' : '');
                    const n = v.split('\n').length;
                    if (n !== this.lineas) { this.lineas = n; this.gutter.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join(''); }
                    this.sincronizar();
                }
                sincronizar() {
                    this.pre.scrollTop = this.ta.scrollTop;
                    this.pre.scrollLeft = this.ta.scrollLeft;
                    this.gutter.style.transform = `translateY(${-this.ta.scrollTop}px)`;
                }
            }

            class Salida extends Componente {
                constructor(deps, ctx) {
                    super(deps, ctx);
                    this.el.innerHTML = `
                        <div class="as-barra"><span class="text-body-secondary">Mostrar salida de:</span> General
                            <button type="button" class="as-icon ms-auto" data-limpiar title="Borrar todo" aria-label="Borrar la salida">🗑</button></div>
                        <div class="as-salida-log" role="log" aria-live="polite"></div>`;
                    this.el.style.cssText += ';flex:1;min-height:0;display:flex;flex-direction:column;';
                    this.log = this.el.querySelector('.as-salida-log');
                    this.delegar('click', '[data-limpiar]', () => { this.log.innerHTML = ''; });
                    this.escuchar('salida:escribir', ({ texto, nivel = 'info' } = {}) => this.escribir(texto, nivel));
                }
                escribir(texto, nivel) {
                    if (!texto) return;
                    const abajo = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 24;
                    this.log.insertAdjacentHTML('beforeend', `<div class="as-salida-${esc(nivel)}"><span class="as-salida-hora">[${hora()}]</span> ${esc(texto)}</div>`);
                    while (this.log.childElementCount > 500) this.log.firstElementChild.remove();
                    if (abajo) this.log.scrollTop = this.log.scrollHeight;
                }
            }

            class Propiedades extends Componente {
                constructor(deps, ctx) {
                    super(deps, ctx);
                    this.el.innerHTML = '<div class="as-props-titulo" hidden></div><div class="as-props-cuerpo"><div class="as-vacio-texto">Seleccione un elemento.</div></div>';
                    this.titulo = this.el.firstElementChild;
                    this.cuerpo = this.el.lastElementChild;
                    this.escuchar('seleccion:cambio', ({ titulo, propiedades = {} } = {}) => {
                        this.titulo.hidden = !titulo;
                        this.titulo.textContent = titulo || '';
                        const filas = Object.entries(propiedades);
                        this.cuerpo.innerHTML = filas.length
                            ? `<div class="as-props">${filas.map(([k, v]) => `<div class="k" title="${esc(k)}">${esc(k)}</div><div title="${esc(v)}">${esc(v)}</div>`).join('')}</div>`
                            : '<div class="as-vacio-texto">Sin propiedades.</div>';
                    });
                }
            }

            componentes.registrar('editor-codigo', EditorCodigo);
            componentes.registrar('salida', Salida);
            componentes.registrar('propiedades', Propiedades);

            /* ------------------------------------------------------------------ */
            /* API pública y arranque                                             */
            /* ------------------------------------------------------------------ */
            const iniciar = (contexto = document) => {
                const raices = [...contexto.querySelectorAll(RAIZ)].filter((r) => !r.parentElement?.closest(RAIZ));
                if (contexto.matches?.(RAIZ) && !contexto.parentElement?.closest(RAIZ)) raices.unshift(contexto);
                return raices.map((r) => POR_RAIZ.get(r) || new Instancia(r));
            };

            window.AppStudio = Object.freeze({
                version: '4.0.0',
                componentes,
                Componente,
                acciones,
                iniciar,
                instancia: (el) => POR_RAIZ.get(el?.closest?.(RAIZ) || el),
                instancias: () => [...INSTANCIAS],
                html,
                esc,
            });

            iniciar();
        })();
