console.log("Chat interface script loaded.");

document.addEventListener('DOMContentLoaded', () => {
  const messagesDiv = document.getElementById('messages');
  const chatInput = document.getElementById('chat-input');
  const sendButton = document.getElementById('send-button');

  function addMessageToChat(text, sender) {
    const messageElement = document.createElement('div');
    messageElement.classList.add('message');
    messageElement.classList.add(sender === 'user' ? 'user-message' : 'ai-message');
    messageElement.textContent = text;
    if (messagesDiv) {
        messagesDiv.appendChild(messageElement);
        messagesDiv.scrollTop = messagesDiv.scrollHeight; // Scroll to bottom
    }
  }

  if (sendButton && chatInput) {
    sendButton.onclick = () => {
      const messageText = chatInput.value.trim();
      if (messageText) {
        addMessageToChat(messageText, 'user');
        chatInput.value = '';
        // Placeholder: Send message to AI backend and display response
        setTimeout(() => {
          addMessageToChat("AI: Thinking... (Placeholder Response)", 'ai');
        }, 1000);
      }
    };

    chatInput.addEventListener('keypress', (event) => {
      if (event.key === 'Enter') {
        sendButton.click();
      }
    });
  }

  // Later, this script will handle communication with background.js for AI responses.
}); 