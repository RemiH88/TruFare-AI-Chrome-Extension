/******/ (() => { // webpackBootstrap
/*!********************************!*\
  !*** ./dashboard/dashboard.js ***!
  \********************************/
console.log("Dashboard script loaded.");
document.addEventListener('DOMContentLoaded', function () {
  var statusText = document.getElementById('status-text');
  var signInButton = document.getElementById('sign-in-button');
  var signOutButton = document.getElementById('sign-out-button');
  if (statusText) {
    statusText.textContent = "Not Authenticated (Placeholder)";
  }
  if (signInButton) {
    signInButton.onclick = function () {
      console.log("Sign In button clicked - placeholder");
      // Actual sign-in logic will be implemented in Phase 3
      alert("Sign-in functionality to be implemented.");
    };
  }
  if (signOutButton) {
    signOutButton.onclick = function () {
      console.log("Sign Out button clicked - placeholder");
      // Actual sign-out logic will be implemented in Phase 3
      alert("Sign-out functionality to be implemented.");
    };
  }

  // In Phase 3, we will request auth status from background.js
  // and update the UI accordingly.
});
/******/ })()
;
//# sourceMappingURL=dashboard.js.map