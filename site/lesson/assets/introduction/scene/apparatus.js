(function () {
  "use strict";

  const modes = {
    opaque: "صُنْدُوقٌ مُغْلَقٌ",
    predictive: "اِخْتِبَارُ التَّوَقُّعِ",
    transparent: "ذَاكِرَةُ الصُّنْدُوقِ",
    executable: "ذَاكِرَةُ التَّنْفِيذِ"
  };
  const actions = [
    "قَبْلَ قِرَاءَةِ الْعَدَدِ",
    "قَرَأْنَا الْعَدَدَ وَحَفِظْنَاهُ فِي الذَّاكِرَةِ",
    "حَسَبْنَا الضِّعْفَ وَحَفِظْنَاهُ فِي الذَّاكِرَةِ",
    "أَظْهَرْنَا النَّتِيجَةَ عَلَى الشَّاشَةِ"
  ];

  function mount(host) {
    const doc = host.ownerDocument;
    const root = doc.createElement("div");
    root.className = "apparatus";
    root.lang = "ar";
    root.dir = "rtl";
    root.innerHTML = `
      <div class="apparatus__bench">
        <div class="apparatus__port apparatus__port--input" data-motion="input">
          <span class="apparatus__label">الْمُدْخَلُ</span>
          <div class="apparatus__socket"></div>
        </div>
        <svg class="apparatus__flow apparatus__flow--in" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
          <path data-motion="in-path" d="M 100 16 H 6" />
          <path d="M 23 6 L 6 16 L 23 26" />
        </svg>
        <div class="apparatus__core" data-motion="core">
          <div class="apparatus__mode"></div>
          <div class="apparatus__seal">
            <svg viewBox="0 0 96 96" aria-hidden="true">
              <circle cx="48" cy="48" r="45" class="apparatus__dial-rim" />
              <circle cx="48" cy="48" r="38" class="apparatus__dial-ticks" />
              <path d="M48 1v9 M48 86v9 M1 48h9 M86 48h9" class="apparatus__dial-cross" />
            </svg>
            <span>؟</span>
          </div>
          <div class="apparatus__interior"></div>
        </div>
        <svg class="apparatus__flow apparatus__flow--out" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
          <path data-motion="out-path" d="M 100 16 H 6" />
          <path d="M 23 6 L 6 16 L 23 26" />
        </svg>
        <div class="apparatus__port apparatus__port--output" data-motion="output">
        </div>
      </div>
    `;

    const inputSocket = root.querySelector(".apparatus__port--input .apparatus__socket");
    const outputPort = root.querySelector(".apparatus__port--output");
    const modeLabel = root.querySelector(".apparatus__mode");
    const seal = root.querySelector(".apparatus__seal");
    const interior = root.querySelector(".apparatus__interior");
    const selector = doc.createElement("select");
    selector.className = "apparatus__selector";
    selector.dir = "rtl";
    selector.setAttribute("aria-label", "اخْتَرْ قِيمَةَ الْمُدْخَلِ");

    let onTrial;
    let choices = [];

    function handleTrial() {
      if (selector.selectedIndex >= 0) onTrial?.(Number(selector.value));
    }
    selector.addEventListener("change", handleTrial);

    function renderValue(socket, value) {
      if (value == null) {
        socket.replaceChildren();
        return;
      }
      let number = socket.firstElementChild;
      if (number?.localName !== "bdi") {
        number = doc.createElement("bdi");
        number.dir = "ltr";
        socket.replaceChildren(number);
      }
      number.textContent = String(value);
    }

    function update({ mode = "opaque", input = null, output = null, phase = 0, trialChoices = [], onTrial: callback } = {}) {
      const open = mode === "transparent" || mode === "executable";
      root.dataset.mode = mode;
      root.dataset.phase = String(phase);
      modeLabel.textContent = open ? actions[phase] : modes[mode];
      seal.hidden = open;
      interior.hidden = !open;

      onTrial = mode === "predictive" ? callback : undefined;
      if (mode === "predictive") {
        if (choices.length !== trialChoices.length || choices.some((value, index) => value !== trialChoices[index])) {
          choices = [...trialChoices];
          selector.replaceChildren(...choices.map((value) => {
            const option = doc.createElement("option");
            option.dir = "ltr";
            option.value = String(value);
            option.textContent = String(value);
            return option;
          }));
        }
        selector.value = String(input);
        if (selector.parentNode !== inputSocket) inputSocket.replaceChildren(selector);
      } else {
        renderValue(inputSocket, input);
      }

      const values = { X: phase >= 1 ? input : null, Y: phase >= 2 ? output : null };
      const before = phase === 1 ? { X: null } : phase === 2 ? { Y: null } : {};
      interior.replaceChildren(...(open ? [studioMemory(values, { X: 'INTEGER', Y: 'INTEGER' }, before)] : []));
      outputPort.replaceChildren(studioMonitor(phase === 3 ? [output] : [], 1, phase === 3));
    }

    update();
    host.append(root);

    return {
      update,
      destroy() {
        selector.removeEventListener("change", handleTrial);
        onTrial = undefined;
        root.remove();
      }
    };
  }

  window.Apparatus = { mount };
}());
