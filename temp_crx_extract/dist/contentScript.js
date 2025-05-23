/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./scripts/shared/sharedModule.js":
/*!****************************************!*\
  !*** ./scripts/shared/sharedModule.js ***!
  \****************************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   getSharedMessage: () => (/* binding */ getSharedMessage),
/* harmony export */   sharedData: () => (/* binding */ sharedData)
/* harmony export */ });
function getSharedMessage() {
  return "Hello from the shared module!";
}
var sharedData = {
  version: "1.0-poc"
};

/***/ })

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	/* webpack/runtime/define property getters */
/******/ 	(() => {
/******/ 		// define getter functions for harmony exports
/******/ 		__webpack_require__.d = (exports, definition) => {
/******/ 			for(var key in definition) {
/******/ 				if(__webpack_require__.o(definition, key) && !__webpack_require__.o(exports, key)) {
/******/ 					Object.defineProperty(exports, key, { enumerable: true, get: definition[key] });
/******/ 				}
/******/ 			}
/******/ 		};
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/hasOwnProperty shorthand */
/******/ 	(() => {
/******/ 		__webpack_require__.o = (obj, prop) => (Object.prototype.hasOwnProperty.call(obj, prop))
/******/ 	})();
/******/ 	
/******/ 	/* webpack/runtime/make namespace object */
/******/ 	(() => {
/******/ 		// define __esModule on exports
/******/ 		__webpack_require__.r = (exports) => {
/******/ 			if(typeof Symbol !== 'undefined' && Symbol.toStringTag) {
/******/ 				Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
/******/ 			}
/******/ 			Object.defineProperty(exports, '__esModule', { value: true });
/******/ 		};
/******/ 	})();
/******/ 	
/************************************************************************/
var __webpack_exports__ = {};
// This entry needs to be wrapped in an IIFE because it needs to be isolated against other modules in the chunk.
(() => {
/*!**********************************!*\
  !*** ./scripts/contentScript.js ***!
  \**********************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./shared/sharedModule.js */ "./scripts/shared/sharedModule.js");


// Placeholder for content script logic
console.log("Content script loaded.");
console.log("Message from shared module (content script):", (0,_shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__.getSharedMessage)());
console.log("Shared data version (content script):", _shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__.sharedData.version);

// --- Messaging Contract with background.js ---
// Types of messages sent FROM contentScript TO background.js:
// 1. { type: "ANNOUNCE_PLATFORM", payload: { platform: string } }
//    - Sent when a platform (e.g., SeatGeek) is detected.
// 2. { type: "GET_AUTH_STATUS" }
//    - Sent to request the current authentication status.
// 3. { type: "OPEN_CHAT_UI" }
//    - Sent when the floating button is clicked to signal opening the chat.
//
// Types of messages received BY contentScript FROM background.js:
// 1. { type: "AUTH_STATUS_RESPONSE", payload: { isAuthenticated: boolean, user?: object } }
//    - Response to GET_AUTH_STATUS.
// --- End Messaging Contract ---

function injectFloatingButton() {
  var button = document.createElement('div');
  button.id = 'trufare-floating-button';
  button.style.position = 'fixed';
  button.style.bottom = '20px';
  button.style.right = '20px';
  button.style.width = '50px';
  button.style.height = '50px';
  button.style.backgroundColor = 'yellow'; // Placeholder, will use logo
  button.style.borderRadius = '50%';
  button.style.zIndex = '9999';
  button.style.cursor = 'pointer';
  button.innerHTML = '<img src="' + chrome.runtime.getURL("logos/icon48.png") + '" alt="TruFare" style="width:100%; height:100%;">'; // Using icon48 for now
  button.onclick = function () {
    console.log("Floating button clicked!");
    // Later, this will open the chat interface
  };
  document.body.appendChild(button);
  console.log("Floating button injected.");
}
function detectPlatform() {
  var hostname = window.location.hostname;
  var platform = "Unknown";
  if (hostname.includes("seatgeek.com")) {
    platform = "SeatGeek";
  } else if (hostname.includes("ticketmaster.com")) {
    platform = "Ticketmaster";
  }
  // Add more platforms later
  console.log("Detected platform:", platform);
  // Send platform info to background script
  chrome.runtime.sendMessage({
    type: "ANNOUNCE_PLATFORM",
    payload: {
      platform: platform
    }
  }, function (response) {
    if (chrome.runtime.lastError) {
      console.warn("Error sending ANNOUNCE_PLATFORM:", chrome.runtime.lastError.message);
    } else {
      console.log("Background script responded to ANNOUNCE_PLATFORM:", response);
    }
  });
  return platform;
}

// Run on page load
injectFloatingButton();
detectPlatform();
})();

/******/ })()
;
//# sourceMappingURL=contentScript.js.map