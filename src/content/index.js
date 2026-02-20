"use strict";

// ============================================================
//  YouTube DJ Tool — Content Script
//  Injected into youtube.com pages.
//  Handles playback rate messages from the popup.
// ============================================================

const VIDEO_SELECTOR = "video.video-stream.html5-main-video";

const Actions = Object.freeze({
  SET_SPEED: "SET_SPEED",
  GET_SPEED: "GET_SPEED",
});

// ---- Helpers ----

function getVideo() {
  return document.querySelector(VIDEO_SELECTOR);
}

// ---- Handlers ----

function handleSetSpeed(speed) {
  const video = getVideo();
  if (!video) return { success: false, error: "No video element found on this page." };

  // YouTube enforces a max playback rate of 16x; clamp defensively.
  const clamped = Math.min(Math.max(speed, 0.0625), 16);
  video.playbackRate = clamped;

  return { success: true, speed: video.playbackRate };
}

function handleGetSpeed() {
  const video = getVideo();
  if (!video) return { success: false, error: "No video element found on this page." };

  return { success: true, speed: video.playbackRate };
}

// ---- Message Listener ----

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  let result;

  switch (message.action) {
    case Actions.SET_SPEED:
      result = handleSetSpeed(message.speed);
      break;
    case Actions.GET_SPEED:
      result = handleGetSpeed();
      break;
    default:
      result = { success: false, error: `Unknown action: "${message.action}"` };
  }

  sendResponse(result);
  // Return true to keep the message channel open for async compatibility.
  return true;
});
