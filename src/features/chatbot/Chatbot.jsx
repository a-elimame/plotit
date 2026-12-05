import "./Chatbot.css";
import { Send, Info } from "lucide-react";
import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import * as Dialog from "@radix-ui/react-dialog";

function Chatbot() {
  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  useEffect(() => {
    const savedMessages = localStorage.getItem("chatMessages");

    if (savedMessages) {
      setMessages(JSON.parse(savedMessages));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("chatMessages", JSON.stringify(messages));
  }, [messages]);

  const clearChat = () => {
    setMessages([]);
    localStorage.removeItem("chatMessages");
  };

  const handleSend = async () => {
    if (!message.trim() || isLoading) return;
    setIsLoading(true);
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: "user",
        text: message,
      },
    ]);
    setMessage("");
    try {
      const response = await fetch("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: message }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessages((prevMessages) => [
          ...prevMessages,
          {
            sender: "bot",
            text: data.reply,
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: "bot",
          text: data.reply,
        },
      ]);
    } catch (error) {
      console.error("Chatbot error: ", error);
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: "bot",
          text: "Unable to connect. Please try again later.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <>
      <div
        className={`chatbotPAGE ${messages.length === 0 ? "empty-chat" : "active-chat"}`}
      >
        {messages.length === 0 && <h1>Hello, How can I help you?</h1>}

        <div className="chatMessages">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`message ${msg.sender} ${msg.isError ? "errorMessage" : ""}`}
            >
              {msg.isError ? (
                <div className="errorContent">
                  <Info size={17} className="errorIcon" />
                  <div className="errorText">{msg.text}</div>
                </div>
              ) : (
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                >
                  {msg.text}
                </ReactMarkdown>
              )}
            </div>
          ))}
          {isLoading && <div className="message bot">...</div>}
        </div>

        <div className="messageInput">
          <input
            type="text"
            placeholder="Ask your question..."
            id="msgInput"
            className="msgINPUT"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSend();
              }
            }}
          />

          <button onClick={clearChat} className="clearBUTT">
            Clear conversation
          </button>
          <button
            className="sendBUTT"
            onClick={handleSend}
            disabled={isLoading}
          >
            <Send size={20} className="sendICON" />
          </button>
        </div>
        <p>Chatbot can make mistakes. Check importants informations.</p>
      </div>
    </>
  );
}

export default Chatbot;
