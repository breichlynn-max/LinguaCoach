// quick lil note: small web helper stuff lives here so pages do not repeat themselves.
// This file handles browser voice features:
// 1. Speech-to-text: user speaks and browser converts it to text.
// 2. Text-to-speech: browser reads the AI reply aloud.

export function getSpeechRecognition() {
  if (typeof window === "undefined") {
    return null;
  }

  // Some browsers use SpeechRecognition.
  // Chrome usually uses webkitSpeechRecognition.
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  // If the browser does not support speech recognition, return null.
  if (!SpeechRecognition) {
    return null;
  }

  // Create the speech recognition object.
  const recognition = new SpeechRecognition();

  // Listen for one sentence only.
  recognition.continuous = false;

  // Only return the final result, not live partial words.
  recognition.interimResults = false;

  return recognition;
}

export function speakText(text, languageCode = "fr-FR") {
  // If there is no text, do nothing.
  if (!text || !text.trim()) {
    return;
  }

  if (typeof window === "undefined" || !window.speechSynthesis) {
    return;
  }

  // Stop any previous speaking voice.
  window.speechSynthesis.cancel();

  // Create a new speech message.
  const utterance = new SpeechSynthesisUtterance(text);

  // Set the language voice.
  utterance.lang = languageCode;

  // Set voice speed.
  utterance.rate = 0.9;

  // Set normal pitch.
  utterance.pitch = 1;

  // Speak the text.
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return;
  }

  // Stop current voice.
  window.speechSynthesis.cancel();
}
