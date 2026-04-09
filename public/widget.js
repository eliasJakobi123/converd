(function () {
  "use strict";
  if (window.__converdWidgetLoaded) return;
  window.__converdWidgetLoaded = true;

  var script =
    document.currentScript ||
    document.querySelector("script[data-converd-site-id]");
  if (!script) return;

  var SITE_ID = script.getAttribute("data-converd-site-id");
  if (!SITE_ID || SITE_ID === "YOUR_SITE_ID") return;

  var ORG_ID = (script.getAttribute("data-converd-org-id") || "").trim();

  var BASE =
    script.getAttribute("data-converd-host") ||
    script.src.replace(/\/widget\.js(\?.*)?$/, "");

  var CONFIG_URL =
    BASE +
    "/api/embed/config?id=" +
    encodeURIComponent(SITE_ID) +
    (ORG_ID ? "&org=" + encodeURIComponent(ORG_ID) : "");
  var CHAT_URL = BASE + "/api/embed/chat";

  /* ── helpers ─────────────────────────────────────────────── */
  function hexLum(hex) {
    var h = hex.replace("#", "");
    var r = parseInt(h.slice(0, 2), 16) / 255;
    var g = parseInt(h.slice(2, 4), 16) / 255;
    var b = parseInt(h.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }
  function uid() {
    return (
      "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    );
  }

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Failed to encode file"));
      };
      reader.onerror = function () {
        reject(new Error("Failed to read file"));
      };
      reader.readAsDataURL(file);
    });
  }

  /* ── simple markdown → HTML ─────────────────────────────── */
  function md(text) {
    var s = esc(text);
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
    s = s.replace(/`(.+?)`/g, '<code style="background:rgba(0,0,0,.08);padding:1px 4px;border-radius:3px;font-size:12px">$1</code>');
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener" style="text-decoration:underline;text-underline-offset:2px">$1</a>'
    );
    s = s.replace(/^[-*] (.+)$/gm, "<li>$1</li>");
    s = s.replace(/(<li>.*<\/li>)/gs, "<ul style='margin:4px 0 4px 16px;padding:0'>$1</ul>");
    s = s.replace(/\n/g, "<br>");
    return s;
  }

  /* ── session helpers ────────────────────────────────────── */
  var SESSION_ID = uid();
  var SESSION_START = Date.now();
  var PAGES_VISITED = [location.pathname];

  function timeLabel() {
    return Math.max(0, Math.round((Date.now() - SESSION_START) / 1000)) + "s";
  }
  function visitedLabel() {
    return PAGES_VISITED.join(", ");
  }
  function trackPage() {
    var p = location.pathname;
    if (PAGES_VISITED.indexOf(p) === -1) PAGES_VISITED.push(p);
  }

  /* ── fetch config then boot ─────────────────────────────── */
  fetch(CONFIG_URL)
    .then(function (r) {
      if (!r.ok) throw new Error("config " + r.status);
      return r.json();
    })
    .then(boot)
    .catch(function (e) {
      console.warn("[Converd] widget failed to load:", e);
    });

  function boot(cfg) {
    var br = cfg.branding;
    var triggers = cfg.triggers;
    var welcomeMsg = cfg.welcomeMessage;

    var isDark = br.agentTheme === "dark";
    var headerLight = hexLum(br.accent) > 0.55;
    var headerFg = headerLight ? "#141413" : "#fafaf8";
    var dockLight = hexLum(br.collapsedLauncherBg) > 0.55;
    var dockFg = dockLight ? "#141413" : "#fafaf8";
    var shellBg = isDark ? "#121212" : "#fffffc";
    var lineColor = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)";
    var textPrimary = isDark ? "#fff" : "#2c2c29";
    var textMuted = isDark ? "rgba(255,255,255,0.45)" : "rgba(44,44,41,0.5)";
    var bubbleBg = shellBg;
    var sendBg = isDark ? "#404045" : br.accent;
    var sendFg = headerFg;

    /* ── state ──────────────────────────────────────────── */
    var expanded = false;
    var loading = false;
    var messages = [{ id: "welcome", role: "assistant", content: welcomeMsg }];
    var pendingImages = [];
    var firedRules = {};
    var triggerOpened = false;
    var triggerBannerTimer = null;

    /* ── speech-to-text ─────────────────────────────────── */
    var voiceRec = null;
    var voiceStream = null;
    var voiceListening = false;

    function stopVoiceStream() {
      if (voiceStream) {
        voiceStream.getTracks().forEach(function (t) { t.stop(); });
        voiceStream = null;
      }
    }

    function toggleVoice(inputEl, micBtnEl, errorCallback) {
      if (voiceListening) {
        if (voiceRec) voiceRec.stop();
        stopVoiceStream();
        return;
      }

      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (errorCallback) errorCallback("Voice input is not supported in this browser.");
        return;
      }

      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        voiceStream = stream;

        var rec = new SR();
        rec.lang = navigator.language || "en-US";
        rec.interimResults = true;
        rec.continuous = true;
        rec.maxAlternatives = 1;
        voiceRec = rec;

        var finalText = "";

        rec.onresult = function (e) {
          var interim = "";
          for (var i = e.resultIndex; i < e.results.length; i++) {
            var t = e.results[i][0].transcript;
            if (e.results[i].isFinal) {
              finalText += t;
            } else {
              interim += t;
            }
          }
          var base = inputEl.value.replace(/\u200B[\s\S]*$/, "");
          var sep = base && base.charAt(base.length - 1) !== " " ? " " : "";
          var pending = interim ? "\u200B" + interim : "";
          inputEl.value = base + sep + finalText + pending;
        };

        function stopUI() {
          voiceListening = false;
          voiceRec = null;
          stopVoiceStream();
          inputEl.value = inputEl.value.replace(/\u200B[\s\S]*$/, "");
          micBtnEl.style.background = "transparent";
          micBtnEl.style.color = isDark ? "#9ca3af" : "#6b7280";
          var pulse = micBtnEl.querySelector(".cvd-mic-pulse");
          if (pulse) pulse.remove();
        }

        rec.onerror = function (ev) {
          var err = ev && ev.error;
          if (err === "not-allowed" || err === "service-not-allowed") {
            if (errorCallback) errorCallback("Microphone access denied. Please allow microphone in your browser settings.");
          } else if (err === "no-speech") {
            if (errorCallback) errorCallback("No speech detected — try again.");
          } else if (err !== "aborted") {
            if (errorCallback) errorCallback("Voice input error. Please try again.");
          }
          stopUI();
        };

        rec.onend = stopUI;

        try {
          rec.start();
          voiceListening = true;
          micBtnEl.style.background = isDark ? "rgba(239,68,68,.2)" : "rgba(239,68,68,.12)";
          micBtnEl.style.color = isDark ? "#f87171" : "#ef4444";
          var pulseEl = document.createElement("span");
          pulseEl.className = "cvd-mic-pulse";
          micBtnEl.appendChild(pulseEl);
        } catch (ex) {
          stopUI();
          if (errorCallback) errorCallback("Could not start voice input.");
        }
      }).catch(function () {
        if (errorCallback) errorCallback("Microphone access denied. Please allow microphone in your browser settings.");
      });
    }

    /* ── DOM ────────────────────────────────────────────── */
    var host = document.createElement("div");
    host.id = "converd-widget-host";
    host.style.cssText =
      "position:fixed;bottom:16px;right:16px;z-index:2147483647;font-family:'Codec Pro',system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;";
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: "open" });

    function render() {
      shadow.innerHTML = "";

      var style = document.createElement("style");
      style.textContent = css();
      shadow.appendChild(style);

      if (expanded) {
        shadow.appendChild(buildPanel());
      } else {
        shadow.appendChild(buildLauncher());
      }
    }

    function css() {
      var fontBase = BASE.replace(/\/$/, "");
      var fontFace =
        '@font-face{font-family:"Codec Pro";src:url("' +
        fontBase +
        '/fonts/CodecPro-Variable.woff2") format("woff2-variations");font-weight:100 900;font-style:normal;font-display:swap}';
      return (
        fontFace +
        '*{box-sizing:border-box;margin:0;padding:0}' +
        '@keyframes cvd-fade-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}' +
        '@keyframes cvd-dot{0%,100%{opacity:.25}50%{opacity:1}}' +
        '@keyframes cvd-pulse{0%,100%{transform:scale(1);opacity:.4}50%{transform:scale(1.35);opacity:0}}' +
        '.cvd-fade{animation:cvd-fade-in .18s ease-out both}' +
        '.cvd-dot{width:5px;height:5px;border-radius:50%;background:currentColor;display:inline-block;animation:cvd-dot 1.1s ease-in-out infinite}' +
        '.cvd-dot:nth-child(2){animation-delay:.18s}' +
        '.cvd-dot:nth-child(3){animation-delay:.36s}' +
        '.cvd-mic-pulse{position:absolute;inset:0;border-radius:6px;border:2px solid currentColor;animation:cvd-pulse 1.5s ease-in-out infinite;pointer-events:none}' +
        'ul{list-style:disc;margin:4px 0 4px 16px}' +
        'a{color:inherit}'
      );
    }

    /* ── panel (expanded) ──────────────────────────────── */
    function buildPanel() {
      var wrap = document.createElement("div");
      wrap.style.cssText =
        "width:360px;max-width:calc(100vw - 32px);border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.18);border:1px solid " +
        lineColor +
        ";background:" +
        shellBg +
        ";display:flex;flex-direction:column;height:min(600px,85vh);";

      /* header */
      var hdr = document.createElement("div");
      hdr.style.cssText =
        "display:flex;align-items:center;gap:10px;padding:12px 14px;background:" +
        br.accent +
        ";color:" +
        headerFg +
        ";border-bottom:1px solid " +
        lineColor +
        ";min-height:56px;";

      var logoWrap = document.createElement("div");
      logoWrap.style.cssText =
        "width:38px;height:38px;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:" +
        (headerLight ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.12)") +
        ";";
      if (br.logoDataUrl) {
        var img = document.createElement("img");
        img.src = br.logoDataUrl;
        img.style.cssText = "width:100%;height:100%;object-fit:cover;";
        logoWrap.appendChild(img);
      } else {
        logoWrap.textContent = (br.agentName || "A").charAt(0).toUpperCase();
        logoWrap.style.fontSize = "15px";
        logoWrap.style.fontWeight = "600";
      }
      hdr.appendChild(logoWrap);

      var nameCol = document.createElement("div");
      nameCol.style.cssText = "flex:1;min-width:0;";
      var nameEl = document.createElement("div");
      nameEl.textContent = br.agentName || "Assistant";
      nameEl.style.cssText =
        "font-size:16px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      var statusEl = document.createElement("div");
      statusEl.textContent = "Online";
      statusEl.style.cssText =
        "font-size:11px;font-weight:500;opacity:" +
        (headerLight ? ".62" : ".78") +
        ";margin-top:2px;";
      nameCol.appendChild(nameEl);
      nameCol.appendChild(statusEl);
      hdr.appendChild(nameCol);

      var closeBtn = document.createElement("button");
      closeBtn.innerHTML =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>';
      closeBtn.style.cssText =
        "background:none;border:none;cursor:pointer;color:" +
        headerFg +
        ";opacity:.85;padding:4px;border-radius:6px;display:flex;align-items:center;justify-content:center;";
      closeBtn.onclick = function () {
        expanded = false;
        render();
      };
      hdr.appendChild(closeBtn);
      wrap.appendChild(hdr);

      /* messages */
      var msgArea = document.createElement("div");
      msgArea.style.cssText =
        "flex:1;overflow-y:auto;padding:16px 14px;display:flex;flex-direction:column;gap:10px;background:" +
        shellBg +
        ";min-height:200px;max-height:min(52vh,380px);";

      var today = document.createElement("div");
      today.textContent = "Today";
      today.style.cssText =
        "text-align:center;font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:.06em;color:" +
        textMuted +
        ";";
      msgArea.appendChild(today);

      messages.forEach(function (m) {
        var row = document.createElement("div");
        row.className = "cvd-fade";
        row.style.cssText =
          "display:flex;" +
          (m.role === "user" ? "justify-content:flex-end" : "justify-content:flex-start") +
          ";";
        var bubble = document.createElement("div");
        bubble.style.cssText =
          "max-width:88%;border-radius:12px;padding:10px 13px;font-size:14px;line-height:1.45;user-select:text;-webkit-user-select:text;border:1px solid " +
          lineColor +
          ";color:" +
          textPrimary +
          ";background:" +
          (m.role === "user"
            ? isDark
              ? "rgba(255,255,255,.08)"
              : "rgba(0,0,0,.06)"
            : bubbleBg) +
          ";" +
          (m.role === "user"
            ? "border-bottom-right-radius:4px"
            : "border-bottom-left-radius:4px") +
          ";word-break:break-word;";
        if (m.role === "assistant") {
          bubble.innerHTML = md(m.content);
        } else {
          bubble.textContent = m.content;
        }
        row.appendChild(bubble);
        msgArea.appendChild(row);
      });

      if (loading) {
        var lRow = document.createElement("div");
        lRow.style.cssText = "display:flex;justify-content:flex-start;";
        var lBubble = document.createElement("div");
        lBubble.style.cssText =
          "border-radius:12px;border-bottom-left-radius:4px;padding:12px 14px;border:1px solid " +
          lineColor +
          ";background:" +
          bubbleBg +
          ";color:" +
          textMuted +
          ";display:flex;gap:4px;align-items:center;";
        lBubble.innerHTML =
          '<span class="cvd-dot"></span><span class="cvd-dot"></span><span class="cvd-dot"></span>';
        lRow.appendChild(lBubble);
        msgArea.appendChild(lRow);
      }

      wrap.appendChild(msgArea);

      /* scroll to bottom */
      requestAnimationFrame(function () {
        msgArea.scrollTop = msgArea.scrollHeight;
      });

      /* composer */
      var comp = document.createElement("div");
      comp.style.cssText =
        "border-top:1px solid " +
        lineColor +
        ";padding:10px 14px;display:flex;gap:8px;align-items:flex-end;background:" +
        shellBg +
        ";";

      var input = document.createElement("textarea");
      input.placeholder = "Ask a question\u2026";
      input.rows = 1;
      input.style.cssText =
        "flex:1;resize:none;border:1px solid " +
        lineColor +
        ";border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.4;outline:none;background:" +
        shellBg +
        ";color:" +
        textPrimary +
        ";font-family:inherit;max-height:72px;";
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          send();
        }
      });
      comp.appendChild(input);

      var imageInput = document.createElement("input");
      imageInput.type = "file";
      imageInput.accept = "image/*";
      imageInput.multiple = true;
      imageInput.style.display = "none";
      imageInput.onchange = function (e) {
        var files = (e.target && e.target.files) ? Array.from(e.target.files) : [];
        files.forEach(function (f) {
          if (!f.type || f.type.indexOf("image/") !== 0) return;
          if (f.size > 5 * 1024 * 1024) return;
          if (pendingImages.length >= 3) return;
          fileToDataUrl(f).then(function (dataUrl) {
            pendingImages.push({
              name: f.name,
              contentType: f.type,
              sizeBytes: f.size,
              dataUrl: dataUrl
            });
            attachInfo.textContent = pendingImages.length
              ? pendingImages.length + " image" + (pendingImages.length > 1 ? "s" : "") + " attached"
              : "";
            attachInfo.style.display = pendingImages.length ? "block" : "none";
          }).catch(function () {});
        });
        imageInput.value = "";
      };
      comp.appendChild(imageInput);

      var attachInfo = document.createElement("div");
      attachInfo.style.cssText =
        "display:none;padding:0 14px 6px;font-size:11px;color:" + textMuted + ";";

      /* mic error banner */
      var micErrEl = document.createElement("div");
      micErrEl.style.cssText =
        "display:none;padding:6px 12px;text-align:center;font-size:11px;line-height:1.4;color:" +
        (isDark ? "#f87171" : "#dc2626") + ";background:" +
        (isDark ? "rgba(239,68,68,.1)" : "rgba(239,68,68,.06)") + ";border-top:1px solid " +
        lineColor + ";";

      function showMicError(msg) {
        micErrEl.textContent = msg;
        micErrEl.style.display = "block";
        setTimeout(function () { micErrEl.style.display = "none"; }, 4000);
      }

      var attachBtn = document.createElement("button");
      attachBtn.setAttribute("aria-label", "Attach image");
      attachBtn.style.cssText =
        "width:34px;height:34px;border-radius:8px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:transparent;color:" +
        (isDark ? "#9ca3af" : "#6b7280") + ";transition:background .15s,color .15s;font-size:16px;";
      attachBtn.textContent = "📎";
      attachBtn.onclick = function () { imageInput.click(); };
      comp.appendChild(attachBtn);

      /* mic button */
      var hasSpeech = !!(
        (window.SpeechRecognition || window.webkitSpeechRecognition) &&
        navigator.mediaDevices && navigator.mediaDevices.getUserMedia
      );
      if (hasSpeech) {
        var micBtn = document.createElement("button");
        micBtn.setAttribute("aria-label", "Voice input");
        micBtn.style.cssText =
          "position:relative;width:34px;height:34px;border-radius:8px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:transparent;color:" +
          (isDark ? "#9ca3af" : "#6b7280") + ";transition:background .15s,color .15s;";
        micBtn.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3M8 22h8"/></svg>';
        micBtn.onclick = function () {
          toggleVoice(input, micBtn, showMicError);
        };
        comp.appendChild(micBtn);
      }

      var sendBtn = document.createElement("button");
      sendBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
      sendBtn.style.cssText =
        "width:34px;height:34px;border-radius:8px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:" +
        sendBg +
        ";color:" +
        sendFg +
        ";";
      sendBtn.onclick = send;
      comp.appendChild(sendBtn);
      wrap.appendChild(attachInfo);
      wrap.appendChild(comp);
      wrap.appendChild(micErrEl);

      /* powered by */
      if (br.showPoweredByConverd) {
        var foot = document.createElement("div");
        foot.style.cssText =
          "text-align:center;padding:8px 0 12px;font-size:11px;color:" +
          textMuted +
          ";";
        foot.innerHTML =
          'Powered by <a href="https://converd.app" target="_blank" rel="noopener" style="font-weight:600;text-decoration:none;color:inherit">Converd</a>';
        wrap.appendChild(foot);
      }

      function send() {
        if (voiceRec) voiceRec.stop();
        stopVoiceStream();
        var txt = input.value.replace(/\u200B[\s\S]*$/, "").trim();
        if (!txt || loading) return;
        var imageAttachments = pendingImages.slice(0, 3);
        pendingImages = [];
        attachInfo.textContent = "";
        attachInfo.style.display = "none";
        input.value = "";
        messages.push({ id: uid(), role: "user", content: txt });
        loading = true;
        render();

        var history = messages.map(function (m) {
          return { role: m.role, content: m.content };
        });

        trackPage();

        fetch(CHAT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: SITE_ID,
            organizationId: ORG_ID || undefined,
            sessionId: SESSION_ID,
            messages: history,
            imageAttachments: imageAttachments,
            pageUrl: location.href,
            timeOnPage: timeLabel(),
            pagesVisited: visitedLabel(),
            language: navigator.language || "en",
          }),
        })
          .then(function (r) {
            return r.json();
          })
          .then(function (data) {
            loading = false;
            var reply = (data.message || "").trim();
            if (reply) {
              messages.push({ id: uid(), role: "assistant", content: reply });
            }
            render();
          })
          .catch(function () {
            loading = false;
            render();
          });
      }

      return wrap;
    }

    /* ── launcher (collapsed) ──────────────────────────── */
    function buildLauncher() {
      var wrap = document.createElement("div");
      wrap.style.cssText =
        "display:flex;flex-direction:column;align-items:flex-end;gap:8px;";

      /* trigger banner */
      var bannerEl = null;
      if (triggerBannerTimer !== null) {
        bannerEl = document.createElement("div");
        bannerEl.className = "cvd-fade";
        bannerEl.style.cssText =
          "max-width:min(92vw,280px);padding:8px 12px;border-radius:12px;font-size:13px;line-height:1.4;box-shadow:0 6px 20px rgba(0,0,0,.16);cursor:pointer;background:" +
          (isDark ? "rgba(20,20,22,.94)" : "rgba(255,255,252,.96)") +
          ";color:" +
          (isDark ? "rgba(255,255,255,.9)" : "rgba(20,20,19,.88)") +
          ";border:1px solid " +
          (isDark ? "rgba(255,255,255,.13)" : "rgba(0,0,0,.09)") +
          ";";
        bannerEl.textContent = triggerBannerTimer;
        bannerEl.onclick = function () {
          expanded = true;
          render();
        };
        wrap.appendChild(bannerEl);
      }

      /* FAB */
      var fab;
      if (br.showNameWhenCollapsed) {
        fab = document.createElement("button");
        fab.style.cssText =
          "display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;border:none;cursor:pointer;max-width:min(100%,280px);background:" +
          br.collapsedLauncherBg +
          ";color:" +
          dockFg +
          ";box-shadow:0 0 0 1px " +
          (isDark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.08)") +
          ";font-family:inherit;transition:transform .12s;";

        var fabLogo = document.createElement("div");
        fabLogo.style.cssText =
          "width:38px;height:38px;border-radius:8px;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:" +
          (dockLight ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.12)") +
          ";";
        if (br.logoDataUrl) {
          var fImg = document.createElement("img");
          fImg.src = br.logoDataUrl;
          fImg.style.cssText = "width:100%;height:100%;object-fit:cover;";
          fabLogo.appendChild(fImg);
        } else {
          fabLogo.textContent = (br.agentName || "A").charAt(0).toUpperCase();
          fabLogo.style.fontSize = "15px";
          fabLogo.style.fontWeight = "600";
        }
        fab.appendChild(fabLogo);

        var fabName = document.createElement("span");
        fabName.textContent = br.agentName || "Assistant";
        fabName.style.cssText =
          "font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        fab.appendChild(fabName);

        var chevron = document.createElement("span");
        chevron.innerHTML =
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 15l-6-6-6 6"/></svg>';
        chevron.style.cssText = "flex-shrink:0;opacity:.9;display:flex;";
        fab.appendChild(chevron);
      } else {
        fab = document.createElement("button");
        fab.style.cssText =
          "width:52px;height:52px;border-radius:14px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;background:" +
          br.collapsedLauncherBg +
          ";color:" +
          dockFg +
          ";box-shadow:0 0 0 1px " +
          (isDark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.08)") +
          ";transition:transform .12s;";
        if (br.logoDataUrl) {
          var fImg2 = document.createElement("img");
          fImg2.src = br.logoDataUrl;
          fImg2.style.cssText =
            "width:44px;height:44px;border-radius:10px;object-fit:cover;";
          fab.appendChild(fImg2);
        } else {
          fab.textContent = (br.agentName || "A").charAt(0).toUpperCase();
          fab.style.fontSize = "22px";
          fab.style.fontWeight = "600";
        }
      }
      fab.onmouseenter = function () {
        fab.style.transform = "scale(1.04)";
      };
      fab.onmouseleave = function () {
        fab.style.transform = "";
      };
      fab.onclick = function () {
        expanded = true;
        render();
      };
      wrap.appendChild(fab);

      return wrap;
    }

    /* ── trigger engine ────────────────────────────────── */
    function normPath(p) {
      if (!p) return "/";
      if (/^https?:\/\//i.test(p)) {
        try {
          return new URL(p).pathname || "/";
        } catch (e) {
          return "/";
        }
      }
      return p.charAt(0) === "/" ? p : "/" + p;
    }

    function matchScore(rulePath, currentPath) {
      var rp = normPath(rulePath);
      if (rp === currentPath) return 3;
      if (currentPath.indexOf(rp + "/") === 0 && rp !== "/") return 2;
      if (rp === "/") return 1;
      return 0;
    }

    function showBanner(text) {
      if (triggerBannerTimer !== null) clearTimeout(triggerBannerTimer.__tid);
      triggerBannerTimer = text;
      render();
      var tid = setTimeout(function () {
        triggerBannerTimer = null;
        render();
      }, 5600);
      triggerBannerTimer.__tid = tid;
    }

    function runTriggers() {
      if (expanded || !triggers) return;

      var isMobile =
        window.matchMedia && window.matchMedia("(max-width:767px)").matches;
      if (triggers.dontOpenOnMobile && isMobile) return;
      if (triggers.oncePerSession && triggerOpened) return;

      var currentPath = location.pathname || "/";
      var rules = (triggers.pageRules || [])
        .map(function (r) {
          return { rule: r, score: matchScore(r.path, currentPath) };
        })
        .filter(function (x) {
          return x.score > 0;
        })
        .sort(function (a, b) {
          return b.score - a.score;
        })
        .map(function (x) {
          return x.rule;
        });

      if (!rules.length) return;

      var fired = false;

      function fireRule(rule) {
        if (fired) return;
        if (triggers.oncePerSession && firedRules[rule.id]) return;
        fired = true;
        firedRules[rule.id] = true;
        if (triggers.oncePerSession) triggerOpened = true;
        var txt = (rule.firstMessage || "").trim() || "Need help? I am here.";
        showBanner(txt);
      }

      var timeouts = [];
      rules.forEach(function (rule) {
        if (triggers.oncePerSession && firedRules[rule.id]) return;
        var ms = Math.max(1, rule.seconds || 5) * 1000;
        timeouts.push(setTimeout(function () { fireRule(rule); }, ms));
      });

      /* scroll depth */
      function onScroll() {
        if (fired || expanded) return;
        var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        var docEl = document.documentElement;
        var maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
        var percent = Math.round((scrollTop / maxScroll) * 100);
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i];
          if (!r.scrollDepthEnabled) continue;
          if (triggers.oncePerSession && firedRules[r.id]) continue;
          if (percent >= r.scrollDepthPercent) {
            fireRule(r);
            break;
          }
        }
      }
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      /* exit intent (desktop only) */
      if (triggers.exitIntentEnabled && !isMobile) {
        var exitFired = false;
        function onMouseLeave(e) {
          if (exitFired || fired || expanded) return;
          if (e.clientY > 5) return;
          exitFired = true;
          var exitMsg =
            (triggers.exitIntentMessage || "").trim() ||
            "Before you go \u2014 what was missing?";
          showBanner(exitMsg);
        }
        document.addEventListener("mouseleave", onMouseLeave);
      }
    }

    /* ── init ──────────────────────────────────────────── */
    render();
    setTimeout(runTriggers, 300);
  }
})();
