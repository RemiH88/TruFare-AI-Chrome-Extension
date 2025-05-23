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
/*!*******************************!*\
  !*** ./scripts/background.js ***!
  \*******************************/
__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./shared/sharedModule.js */ "./scripts/shared/sharedModule.js");


// Placeholder for background script logic
console.log("Background script loaded.");
console.log("Message from shared module (background script):", (0,_shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__.getSharedMessage)());
console.log("Shared data version (background script):", _shared_sharedModule_js__WEBPACK_IMPORTED_MODULE_0__.sharedData.version);

// --- Messaging Contract with contentScript.js ---
// Types of messages received BY background.js FROM contentScript.js:
// 1. { type: "ANNOUNCE_PLATFORM", payload: { platform: string } }
//    - Received when content script detects a platform.
// 2. { type: "GET_AUTH_STATUS" }
//    - Received when content script requests auth status.
// 3. { type: "OPEN_CHAT_UI" }
//    - Received when the floating button is clicked.
//
// Types of messages sent FROM background.js TO contentScript.js:
// 1. { type: "AUTH_STATUS_RESPONSE", payload: { isAuthenticated: boolean, user?: object } }
//    - Sent in response to GET_AUTH_STATUS.
// --- End Messaging Contract ---

chrome.runtime.onInstalled.addListener(function () {
  console.log("TruFare AI Extension installed.");
});
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  console.log("Message received in background script:", message, "from sender:", sender);
  if (message.type === "ANNOUNCE_PLATFORM") {
    console.log("Platform announced:", message.payload.platform);
    // Store this information or act on it later
    sendResponse({
      status: "Platform announcement received",
      platform: message.payload.platform
    });
    return true; // Indicates that the response will be sent asynchronously or synchronously
  }

  // Handle other message types later (GET_AUTH_STATUS, OPEN_CHAT_UI)

  // Default response if message type is not handled
  // sendResponse({ status: "Message received, but no specific handler for type: " + message.type });
  // return false; // No asynchronous response if not returning true for async
});
})();

/******/ })()
;
//# sourceMappingURL=background.js.map