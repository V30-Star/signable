/*
 * ecard-host.js — pengganti window.claude untuk hosting statis (GitHub Pages).
 *
 * Mode:
 *   (biasa)      ?card=nama opsional  → penerima: hanya melihat isi card.json
 *   ?edit        → mode edit: Anda menulis ucapan atas nama siapa saja,
 *                  tersimpan sebagai draf di browser ini
 *   ?preview     → melihat draf seperti penerima (tanpa tombol tanda tangan)
 *
 * Data dibaca dari card.json (atau cards/<nama>.json kalau pakai ?card=<nama>).
 * Bentuk file:
 *   {
 *     "design": "birthday" | "farewell" | "anniversary" | "baby",
 *     "copy": { "headline2": "BUDI", ... },        // teks kartu (opsional)
 *     "signers": { "<id>": { "name": "Budi", "items": [...] } }
 *   }
 */
(function () {
  "use strict";
  var P = new URLSearchParams(location.search);
  var EDIT = P.has("edit");
  var PREVIEW = P.has("preview");
  var CARD = (P.get("card") || "card").replace(/[^a-z0-9_-]/gi, "") || "card";
  var SRC = CARD === "card" ? "card.json" : "cards/" + CARD + ".json";
  var DRAFT_KEY = "ecard.draft." + CARD;
  var PERSONA_KEY = "ecard.persona." + CARD;

  window.ECARD_READONLY = !EDIT;

  function norm(d) {
    d = d && typeof d === "object" ? d : {};
    if (!d.signers || typeof d.signers !== "object") d.signers = {};
    if (!d.copy || typeof d.copy !== "object") d.copy = {};
    return d;
  }
  function readDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      return d ? norm(d) : null;
    } catch (e) {
      return null;
    }
  }
  function fetchRepo() {
    return fetch(SRC, { cache: "no-cache" })
      .then(function (r) {
        return r.ok ? r.json() : {};
      })
      .catch(function () {
        return {};
      })
      .then(norm);
  }

  var data = null;
  var ready = ((EDIT || PREVIEW) && readDraft()
    ? Promise.resolve(readDraft())
    : fetchRepo()
  ).then(function (d) {
    data = d;
    if (Object.keys(d.copy).length) window.__ECARD_COPY = d.copy;
    return d;
  });

  function slug(s) {
    return (
      "s_" +
      (String(s)
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "anon")
    );
  }
  var personaName = (function () {
    try {
      return localStorage.getItem(PERSONA_KEY) || "Saya";
    } catch (e) {
      return "Saya";
    }
  })();
  var uid = EDIT ? slug(personaName) : "viewer";

  function persist() {
    if (!EDIT) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (e) {}
    renderPanel();
  }
  function denied() {
    var e = new Error("read only");
    e.code = "permission_denied";
    return Promise.reject(e);
  }
  function snap(id, obj) {
    return {
      id: id,
      exists: !!obj,
      data: function () {
        return obj ? JSON.parse(JSON.stringify(obj)) : undefined;
      },
    };
  }

  var db = {
    doc: function (path) {
      var parts = String(path).split("/");
      var col = parts[0],
        id = parts[1];
      return {
        get: function () {
          return ready.then(function () {
            if (col === "card" && id === "config")
              return snap(id, data.design ? { design: data.design } : null);
            if (col === "notes") {
              var s = data.signers[id];
              return snap(id, s ? { v: 1, items: s.items || [] } : null);
            }
            return snap(id, null);
          });
        },
        set: function (obj) {
          if (!EDIT) return denied();
          return ready.then(function () {
            if (col === "card" && id === "config") data.design = obj.design;
            else if (col === "notes") {
              var s = data.signers[id] || (data.signers[id] = {});
              if (!s.name) s.name = id === uid ? personaName : id;
              s.items = obj.items || [];
            }
            persist();
          });
        },
        delete: function () {
          if (!EDIT) return denied();
          return ready.then(function () {
            if (col === "notes") delete data.signers[id];
            persist();
          });
        },
      };
    },
    collection: function () {
      return {
        onSnapshot: function (cb) {
          ready.then(function () {
            var changes = Object.keys(data.signers).map(function (id) {
              var s = data.signers[id];
              return {
                type: "added",
                doc: snap(id, { v: 1, items: s.items || [] }),
              };
            });
            cb({
              docChanges: function () {
                return changes;
              },
              metadata: { fromCache: false },
            });
          });
          return function () {};
        },
      };
    },
  };

  var user = {
    id: function () {
      return Promise.resolve(uid);
    },
    can: function () {
      return Promise.resolve(EDIT);
    },
    isOwner: function () {
      return Promise.resolve(EDIT);
    },
    canEdit: function () {
      return Promise.resolve(EDIT);
    },
    profiles: function (ids) {
      return ready.then(function () {
        var out = {};
        ids.forEach(function (id) {
          var s = data.signers[id];
          out[id] = { name: (s && s.name) || (id === uid ? personaName : "") };
        });
        return out;
      });
    },
  };

  window.claude = {
    use: function (what) {
      return ready.then(function () {
        return what === "db" ? db : what === "user" ? user : null;
      });
    },
  };

  /* ---------------- Panel mode edit ---------------- */
  if (!EDIT && !PREVIEW) {
    document.documentElement.classList.add("ecard-viewer");
    return;
  }
  var css =
    "#ecp{position:fixed;z-index:40;left:10px;top:10px;width:min(340px,calc(100% - 20px));max-height:calc(100% - 20px);overflow:auto;background:#191630;color:#f6ead0;border:1px solid #3a3566;border-radius:14px;font:500 13px/1.4 'Josefin Sans',system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6);-webkit-user-select:text;user-select:text;box-sizing:border-box}" +
    "#ecp.min .b{display:none}#ecp h4{margin:0;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;font-size:14px;color:#e9c46a;letter-spacing:.04em}" +
    "#ecp .b{padding:0 12px 12px;display:grid;gap:10px}#ecp label{display:grid;gap:4px;font-size:12px;color:#b9b2d6}" +
    "#ecp input{font:inherit;padding:7px 9px;border-radius:8px;border:1px solid #3a3566;background:#0d0b14;color:#f6ead0}" +
    "#ecp button{font:inherit;cursor:pointer;padding:7px 10px;border-radius:8px;border:1px solid #3a3566;background:#231f42;color:#f6ead0}" +
    "#ecp button.p{background:#e9c46a;color:#2a1606;border-color:#e9c46a;font-weight:600}" +
    "#ecp .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}#ecp .row input{flex:1;min-width:0}" +
    "#ecp ul{margin:0;padding:0;list-style:none;display:grid;gap:4px}#ecp li{display:flex;justify-content:space-between;gap:6px;align-items:center;padding:5px 8px;background:#0d0b14;border-radius:8px}" +
    "#ecp li.on{outline:1.5px solid #e9c46a}#ecp li small{color:#b9b2d6}#ecp .hint{color:#b9b2d6;font-size:12px;margin:0}" +
    "#top.signing~#ecp .b{display:none}#top.signing~#ecp{width:auto}#top.signing~#ecp h4 span{display:none}" +
    "#ecp details{border-top:1px solid #3a3566;padding-top:8px}#ecp summary{cursor:pointer;color:#e9c46a}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  var panel;
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "on") for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]);
      else if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) {
      if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }
  function go(params) {
    var q = new URLSearchParams();
    if (CARD !== "card") q.set("card", CARD);
    params.forEach(function (p) {
      q.set(p, "");
    });
    location.search = q.toString().replace(/=(&|$)/g, "$1");
  }
  function download() {
    var out = {
      design: data.design || "birthday",
      copy: data.copy || {},
      signers: data.signers,
    };
    var blob = new Blob([JSON.stringify(out, null, 1)], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: CARD + ".json" });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }
  function importFile() {
    var inp = el("input", { type: "file", accept: "application/json,.json" });
    inp.onchange = function () {
      var f = inp.files[0];
      if (!f) return;
      f.text().then(function (t) {
        try {
          data = norm(JSON.parse(t));
          localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
          location.reload();
        } catch (e) {
          alert("File JSON tidak valid.");
        }
      });
    };
    inp.click();
  }
  function renderPanel() {
    if (!panel || !data) return;
    var minimized = panel.classList.contains("min");
    panel.innerHTML = "";
    var head = el("h4", { on: { click: function () { panel.classList.toggle("min"); } } }, [
      PREVIEW ? "Pratinjau (seperti penerima)" : "Mode edit kartu",
      el("span", { text: minimized ? "▸" : "▾" }),
    ]);
    var body = el("div", { class: "b" });
    panel.append(head, body);
    if (PREVIEW) {
      body.append(
        el("p", { class: "hint", text: "Ini draf Anda, ditampilkan persis seperti yang dilihat penerima." }),
        el("button", { class: "p", on: { click: function () { go(["edit"]); } } }, ["Kembali ke mode edit"])
      );
      return;
    }
    var nameIn = el("input", { value: personaName, placeholder: "Nama penanda tangan" });
    body.append(
      el("label", {}, [
        "Menandatangani sebagai",
        el("div", { class: "row" }, [
          nameIn,
          el("button", {
            on: {
              click: function () {
                var n = nameIn.value.trim();
                if (!n || n === personaName) return;
                localStorage.setItem(PERSONA_KEY, n);
                location.reload();
              },
            },
          }, ["Ganti"]),
        ]),
      ]),
      el("p", {
        class: "hint",
        text: "Buka kartu → Tanda tangani kartu → tulis ucapan untuk orang ini. Lalu ganti nama untuk penanda tangan berikutnya.",
      })
    );
    var ids = Object.keys(data.signers);
    var list = el("ul");
    ids.forEach(function (id) {
      var s = data.signers[id];
      var nameInput = el("input", { value: s.name || "", style: "flex:1;min-width:0;padding:4px 6px" });
      nameInput.addEventListener("change", function () {
        s.name = nameInput.value.trim() || s.name;
        if (id === uid) {
          personaName = s.name;
          localStorage.setItem(PERSONA_KEY, s.name);
        }
        persist();
      });
      list.append(
        el("li", { class: id === uid ? "on" : "" }, [
          nameInput,
          el("small", { text: (s.items || []).length + " catatan" }),
          el("button", {
            title: "Tulis sebagai orang ini",
            on: {
              click: function () {
                localStorage.setItem(PERSONA_KEY, s.name || id);
                if (slug(s.name || id) !== id) {
                  data.signers[slug(s.name || id)] = s;
                  delete data.signers[id];
                  localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
                }
                location.reload();
              },
            },
          }, ["✎"]),
        ])
      );
    });
    body.append(
      el("label", {}, [
        "Penanda tangan (" + ids.length + ")",
        ids.length ? list : el("p", { class: "hint", text: "Belum ada." }),
      ])
    );

    // Teks kartu (judul, nama penerima, dll.)
    var defs = window.__ECARD_COPY_DEFAULTS;
    if (defs) {
      var det = el("details");
      det.append(el("summary", { text: "Teks di kartu (judul, nama penerima…)" }));
      var keys = Object.keys(defs);
      var inputs = {};
      keys.forEach(function (k) {
        if (typeof defs[k] !== "string") return;
        var v = data.copy[k] != null ? data.copy[k] : defs[k];
        inputs[k] = el("input", { value: v });
        det.append(el("label", {}, [k, inputs[k]]));
      });
      det.append(
        el("div", { class: "row" }, [
          el("button", {
            class: "p",
            on: {
              click: function () {
                var c = {};
                Object.keys(inputs).forEach(function (k) {
                  if (inputs[k].value !== defs[k]) c[k] = inputs[k].value;
                });
                data.copy = c;
                localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
                location.reload();
              },
            },
          }, ["Terapkan teks"]),
          el("button", {
            on: {
              click: function () {
                data.copy = {};
                localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
                location.reload();
              },
            },
          }, ["Kembalikan asli"]),
        ])
      );
      body.append(det);
    }

    body.append(
      el("div", { class: "row" }, [
        el("button", { class: "p", on: { click: download } }, ["Unduh " + CARD + ".json"]),
        el("button", { on: { click: function () { go(["preview"]); } } }, ["Pratinjau"]),
      ]),
      el("p", {
        class: "hint",
        text: "Selesai? Unggah file " + CARD + ".json ke repo (ganti yang lama). Link untuk dibagikan: halaman ini tanpa ?edit.",
      }),
      el("div", { class: "row" }, [
        el("button", { on: { click: importFile } }, ["Impor JSON"]),
        el("button", {
          on: {
            click: function () {
              if (!confirm("Hapus draf di browser ini dan muat ulang isi dari repo?")) return;
              localStorage.removeItem(DRAFT_KEY);
              location.reload();
            },
          },
        }, ["Muat ulang dari repo"]),
      ])
    );
  }

  ready.then(function (d) {
    if (EDIT && !readDraft()) {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch (e) {}
    }
    function mount() {
      panel = el("div", { id: "ecp" });
      document.body.appendChild(panel);
      renderPanel();
      // teks bawaan desain baru tersedia setelah kartu memilih desain
      var tries = 0;
      var t = setInterval(function () {
        if (window.__ECARD_COPY_DEFAULTS || ++tries > 60) {
          clearInterval(t);
          renderPanel();
        }
      }, 250);
    }
    document.body ? mount() : addEventListener("DOMContentLoaded", mount);
  });
})();
