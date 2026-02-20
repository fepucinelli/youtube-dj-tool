"use strict";

// ============================================================
//  YouTube DJ Tool — Popup Controller
// ============================================================

const Actions = Object.freeze({
  SET_SPEED: "SET_SPEED",
  GET_SPEED: "GET_SPEED",
});

const Config = Object.freeze({
  DEFAULT_PITCH:  0,
  DEFAULT_RANGE:  16,
  MIN_BPM:        40,
  MAX_BPM:        300,
  STEP:           1,
});

// ---- Messaging ----

/**
 * Sends a message to the content script in the active YouTube tab.
 * Returns a Promise that resolves with the response (or an error object).
 */
function sendToActiveTab(message) {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (!tab?.id) {
        resolve({ success: false, error: "No active tab found." });
        return;
      }
      try {
        chrome.tabs.sendMessage(tab.id, message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ success: false, error: chrome.runtime.lastError.message });
          } else {
            resolve(response ?? { success: false, error: "Empty response." });
          }
        });
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    });
  });
}

/**
 * Converts a percentage pitch offset to a playback rate multiplier
 * and dispatches it to the active tab.
 */
async function applyPitch(pitchPercent) {
  const speed = 1 + pitchPercent / 100;
  const response = await sendToActiveTab({ action: Actions.SET_SPEED, speed });

  // Signal error state on LED if content script is unreachable
  const errorLed = document.getElementById("errorLed");
  if (errorLed) {
    errorLed.classList.toggle("error", !response.success);
  }
}

// ---- BPM Calculation ----

/**
 * Returns the shifted BPM given a native BPM and a pitch offset in percent.
 * Returns null if the native BPM is not set or invalid.
 *
 * @param {number|null} nativeBpm
 * @param {number} pitchPercent
 * @returns {number|null}
 */
function calculateOutputBpm(nativeBpm, pitchPercent) {
  if (nativeBpm === null || isNaN(nativeBpm)) return null;
  return nativeBpm * (1 + pitchPercent / 100);
}

// ---- UI Controller ----

const DJController = {
  state: {
    range:     Config.DEFAULT_RANGE,
    pitch:     Config.DEFAULT_PITCH,
    nativeBpm: null,
  },

  el: null,

  // ---- Init ----

  init() {
    this.el = {
      slider:      document.getElementById("speedSlider"),
      pitchDisp:   document.getElementById("pitchDisplay"),
      bpmDisp:     document.getElementById("bpmDisplay"),
      nativeBpm:   document.getElementById("nativeBpm"),
      resetBtn:    document.getElementById("resetBtn"),
      faderCenter: document.querySelector(".fader-center"),
      rangeBtns:   document.querySelectorAll(".range-btn"),
    };

    this._bindRangeButtons();
    this._bindSlider();
    this._bindReset();
    this._bindBpmInput();

    this._applyRange(Config.DEFAULT_RANGE);
    this._applyPitch(Config.DEFAULT_PITCH, /* sendMessage */ false);

    // Restore speed from the active tab on open
    this._syncFromTab();
  },

  // ---- Binding ----

  _bindRangeButtons() {
    this.el.rangeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.el.rangeBtns.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        this._applyRange(Number(btn.dataset.range));
        this._applyPitch(Config.DEFAULT_PITCH);
      });
    });
  },

  _bindSlider() {
    this.el.slider.addEventListener("input", () => {
      const pitch = Number(this.el.slider.value);
      this._applyPitch(pitch);
    });
  },

  _bindReset() {
    this.el.resetBtn.addEventListener("click", () => {
      this._applyPitch(Config.DEFAULT_PITCH);
    });
  },

  _bindBpmInput() {
    this.el.nativeBpm.addEventListener("input", () => {
      const raw = parseFloat(this.el.nativeBpm.value);
      const valid = raw >= Config.MIN_BPM && raw <= Config.MAX_BPM;
      this.state.nativeBpm = valid ? raw : null;
      this._updateBpmDisplay(this.state.pitch);
    });
  },

  // ---- State Mutations ----

  _applyRange(range) {
    this.state.range      = range;
    this.el.slider.min    = -range;
    this.el.slider.max    =  range;
    this.el.slider.setAttribute("aria-valuemin", -range);
    this.el.slider.setAttribute("aria-valuemax",  range);
  },

  _applyPitch(pitch, send = true) {
    this.state.pitch      = pitch;
    this.el.slider.value  = pitch;
    this.el.slider.setAttribute("aria-valuenow", pitch);

    this._updatePitchDisplay(pitch);
    this._updateBpmDisplay(pitch);
    this._updateFaderState(pitch);

    if (send) applyPitch(pitch);
  },

  // ---- Display Updates ----

  _updatePitchDisplay(pitch) {
    const sign = pitch > 0 ? "+" : "";
    this.el.pitchDisp.textContent = `${sign}${pitch}%`;

    this.el.pitchDisp.classList.remove("positive", "negative");
    if (pitch > 0) this.el.pitchDisp.classList.add("positive");
    if (pitch < 0) this.el.pitchDisp.classList.add("negative");
  },

  _updateBpmDisplay(pitch) {
    const outputBpm = calculateOutputBpm(this.state.nativeBpm, pitch);

    if (outputBpm !== null) {
      this.el.bpmDisp.textContent = outputBpm.toFixed(1);
      this.el.bpmDisp.classList.remove("dim");
    } else {
      this.el.bpmDisp.textContent = "—";
      this.el.bpmDisp.classList.add("dim");
    }
  },

  _updateFaderState(pitch) {
    // CSS class to pulse the center-line when fader is at zero
    this.el.faderCenter.classList.toggle("at-zero", pitch === 0);
  },

  // ---- Tab Sync ----

  /**
   * Reads the current playback speed from the active tab on popup open,
   * so the UI reflects any speed already set this session.
   */
  async _syncFromTab() {
    const response = await sendToActiveTab({ action: Actions.GET_SPEED });
    if (!response.success || response.speed === undefined) return;

    // Convert playback rate → percent offset, clamped to current range
    const rawPercent = Math.round((response.speed - 1) * 100);
    const clamped = Math.min(
      Math.max(rawPercent, -this.state.range),
      this.state.range
    );

    if (clamped !== Config.DEFAULT_PITCH) {
      // Only update UI — don't re-send to tab (it already has this value)
      this.state.pitch       = clamped;
      this.el.slider.value   = clamped;
      this.el.slider.setAttribute("aria-valuenow", clamped);
      this._updatePitchDisplay(clamped);
      this._updateBpmDisplay(clamped);
      this._updateFaderState(clamped);
    }
  },
};

document.addEventListener("DOMContentLoaded", () => DJController.init());
