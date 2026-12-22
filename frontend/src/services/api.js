// quick lil note: web api helper lives here, keeping backend calls in one chill spot.
import axios from "axios";

// This creates one shared axios object for the whole frontend.
// All pages can use: api.post(...), api.get(...), etc.
const api = axios.create({
  // This is your ASP.NET backend URL.
  // Your Swagger was running on https://localhost:7187
  baseURL: (process.env.REACT_APP_API_BASE_URL || "https://localhost:7187/api").replace(/\/+$/, ""),
  timeout: 310000,

  // This tells the backend we are sending JSON.
  headers: {
    "Content-Type": "application/json",
  },
});

// first the learner sends a message to Lina, the front-end calls ai/practice-reply 
// it sends the sessionToken, scenarioId, and the learner's message to the backend, 
// backend check the session + scenario --> build a prompt --> send to Ollama 
// Ollama returns Lina's reply 
// backend returns reply, correction, and feedback to the front-end. 

export async function getAiPracticeReply(sessionToken, scenarioId, learnerMessage) {
  const response = await api.post("/ai/practice-reply", {
    sessionToken: sessionToken,
    scenarioId: scenarioId,
    learnerMessage: learnerMessage,
  });

  return response.data;
}

// This function sends a general learner chatbot message to Lina Coach.
export async function getAiChatbotReply(sessionToken, message, conversationHistory = [], mode = "help") {
  const response = await api.post("/ai/chatbot", {
    sessionToken,
    message,
    conversationHistory,
    mode,
  });

  return response.data;
}

// This is very important.
// Your other frontend pages import api as the default export.
export default api;
