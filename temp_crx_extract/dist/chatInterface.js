/******/ (() => { // webpackBootstrap
/*!*************************************!*\
  !*** ./components/chatInterface.js ***!
  \*************************************/
console.log("Chat interface script loaded.");
document.addEventListener('DOMContentLoaded', function () {
  var messagesDiv = document.getElementById('messages');
  var chatInput = document.getElementById('chat-input');
  var sendButton = document.getElementById('send-button');
  function addMessageToChat(text, sender) {
    var messageElement = document.createElement('div');
    messageElement.classList.add('message');
    messageElement.classList.add(sender === 'user' ? 'user-message' : 'ai-message');
    messageElement.textContent = text;
    if (messagesDiv) {
      messagesDiv.appendChild(messageElement);
      messagesDiv.scrollTop = messagesDiv.scrollHeight; // Scroll to bottom
    }
  }
  if (sendButton && chatInput) {
    sendButton.onclick = function () {
      var messageText = chatInput.value.trim();
      if (messageText) {
        addMessageToChat(messageText, 'user');
        chatInput.value = '';
        // Placeholder: Send message to AI backend and display response
        setTimeout(function () {
          addMessageToChat("AI: Thinking... (Placeholder Response)", 'ai');
        }, 1000);
      }
    };
    chatInput.addEventListener('keypress', function (event) {
      if (event.key === 'Enter') {
        sendButton.click();
      }
    });
  }

  // Later, this script will handle communication with background.js for AI responses.
});
/******/ })()
;
//# sourceMappingURL=chatInterface.js.map