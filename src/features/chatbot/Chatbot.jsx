
import "./Chatbot.css";
import { Send, Info, Sigma, X, Plus } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import "mathlive";

function Chatbot() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const [mathEditorOpen, setMathEditorOpen] = useState(false);
  const [mathLatex, setMathLatex] = useState("");
  const [mathError, setMathError] = useState("");

  const messageInputRef = useRef(null);
  const mathFieldRef = useRef(null);

  const selectionRef = useRef({
    start: 0,
    end: 0,
  });

  useEffect(() => {
    try {
      const savedMessages = localStorage.getItem("chatMessages");

      if (savedMessages) {
        const parsedMessages = JSON.parse(savedMessages);

        if (Array.isArray(parsedMessages)) {
          setMessages(parsedMessages);
        } else {
          localStorage.removeItem("chatMessages");
        }
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
      localStorage.removeItem("chatMessages");
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("chatMessages", JSON.stringify(messages));
    } catch (error) {
      console.error("Failed to save chat history:", error);
    }
  }, [messages]);

  useEffect(() => {
    if (!mathEditorOpen) return;

    const field = mathFieldRef.current;

    if (!field) return;

    field.defaultMode = "math";
    field.smartFence = true;
    field.smartSuperscript = true;
    field.mathVirtualKeyboardPolicy = "auto";
    field.placeholder = "Type...";

    const handleMathInput = () => {
      setMathLatex(field.value);
      setMathError("");
    };

    field.addEventListener("input", handleMathInput);

    requestAnimationFrame(() => field.focus());

    return () => {
      field.removeEventListener("input", handleMathInput);
    };
  }, [mathEditorOpen]);

  const rememberSelection = (event) => {
    const input = event.currentTarget;

    selectionRef.current = {
      start: input.selectionStart ?? message.length,
      end: input.selectionEnd ?? message.length,
    };
  };

  const clearChat = () => {
    setMessages([]);

    try {
      localStorage.removeItem("chatMessages");
    } catch (error) {
      console.error("Failed to clear chat history:", error);
    }
  };

  const toggleMathEditor = () => {
    if (!mathEditorOpen) {
      const input = messageInputRef.current;

      if (input) {
        selectionRef.current = {
          start: input.selectionStart ?? message.length,
          end: input.selectionEnd ?? message.length,
        };
      }

      setMathLatex("");
      setMathError("");
    }

    setMathEditorOpen((previous) => !previous);
  };

  const insertMath = () => {
    const latex = (
      mathFieldRef.current?.value ?? mathLatex
    ).trim();

    if (!latex) {
      setMathError("Enter a mathematical expression first.");
      return;
    }

    if (/\\placeholder\b/.test(latex)) {
      setMathError("Complete the unfinished parts of your equation.");
      return;
    }

    const start = Math.min(
      selectionRef.current.start,
      message.length
    );

    const end = Math.min(
      Math.max(start, selectionRef.current.end),
      message.length
    );

    const before = message.slice(0, start);
    const after = message.slice(end);

    const prefix =
      before.length && !/\s$/.test(before) ? " " : "";

    const suffix =
      after.length && !/^[\s.,;:!?)}\]]/.test(after)
        ? " "
        : "";

    const formula = `$${latex}$`;
    const insertion = `${prefix}${formula}${suffix}`;

    const nextMessage =
      before + insertion + after;

    const cursorPosition =
      before.length + insertion.length;

    setMessage(nextMessage);
    setMathLatex("");
    setMathError("");
    setMathEditorOpen(false);

    requestAnimationFrame(() => {
      const input = messageInputRef.current;

      if (!input) return;

      input.focus();
      input.setSelectionRange(
        cursorPosition,
        cursorPosition
      );

      selectionRef.current = {
        start: cursorPosition,
        end: cursorPosition,
      };
    });
  };

  const addErrorMessage = (text) => {
    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: "bot",
        text,
        isError: true,
      },
    ]);
  };

  const getErrorMessage = (data, status) => {
    const serverMessage =
      typeof data?.reply === "string" && data.reply.trim()
        ? data.reply
        : typeof data?.error === "string" && data.error.trim()
          ? data.error
          : typeof data?.error?.message === "string"
            ? data.error.message
            : typeof data?.message === "string"
              ? data.message
              : null;

    if (serverMessage) return serverMessage;

    switch (status) {
      case 400:
        return "Your request could not be processed. Please check your message and try again.";

      case 401:
      case 403:
        return "The chatbot service rejected the request. Please check the server configuration.";

      case 404:
        return "The chatbot API endpoint was not found. Make sure the backend server is running correctly.";

      case 408:
        return "The request timed out. Please try again.";

      case 429:
        return "The chatbot is receiving too many requests. Please wait a moment and try again.";

      default:
        if (status >= 500) {
          return "The chatbot server encountered an internal error. Please try again later.";
        }

        return `Something went wrong (HTTP ${status}). Please try again.`;
    }
  };

  const handleSend = async () => {
    const userMessage = message.trim();

    if (!userMessage || isLoading) return;

    setIsLoading(true);

    setMessages((prevMessages) => [
      ...prevMessages,
      {
        sender: "user",
        text: userMessage,
      },
    ]);

    setMessage("");

    selectionRef.current = {
      start: 0,
      end: 0,
    };

    const controller = new AbortController();

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 30000);

    try {
      const response = await fetch("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userMessage,
        }),
        signal: controller.signal,
      });

      const responseText = await response.text();

      let data = null;

      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        addErrorMessage(getErrorMessage(data, response.status));
        return;
      }

      const reply =
        typeof data?.reply === "string"
          ? data.reply.trim()
          : "";

      if (!reply) {
        addErrorMessage(
          "The chatbot returned an invalid response. Please try again."
        );
        return;
      }

      setMessages((prevMessages) => [
        ...prevMessages,
        {
          sender: "bot",
          text: reply,
        },
      ]);
    } catch (error) {
      console.error("Chatbot error:", error);

      if (error.name === "AbortError") {
        addErrorMessage(
          "The chatbot took too long to respond. Please try again."
        );
      } else if (error instanceof TypeError) {
        addErrorMessage(
          "Unable to connect to the chatbot server. Make sure your backend is running and try again."
        );
      } else {
        addErrorMessage(
          "An unexpected error occurred. Please try again later."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  return (
    <>
      <div
        className={`chatbotPAGE ${messages.length === 0 ? "empty-chat" : "active-chat"
          }`}
      >
        {messages.length === 0 && (
          <h1>Hello, How can I help you?</h1>
        )}

        <div className="chatMessages">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`message ${msg.sender} ${msg.isError ? "errorMessage" : ""
                }`}
            >
              {msg.isError ? (
                <div className="errorContent" role="alert">
                  <Info size={17} className="errorIcon" />
                  <div className="errorText">
                    {msg.text}
                  </div>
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

          {isLoading && (
            <div
              className="message bot typingMessage"
              role="status"
              aria-label="Chatbot is thinking"
            >
              <span className="typingLabel">
                Thinking
              </span>

              <span className="typingDots" aria-hidden="true">
                <span></span>
                <span></span>
                <span></span>
              </span>
            </div>
          )}
        </div>

        {mathEditorOpen && (
          <div className="mathEditorPanel">
            <div className="mathEditorHeader">
              <div className="mathEditorTitle">
                <Sigma size={18} />
                <span>Equation editor</span>
              </div>

              <button
                type="button"
                className="mathEditorClose"
                onClick={() => setMathEditorOpen(false)}
                aria-label="Close equation editor"
              >
                <X size={17} />
              </button>
            </div>

            <math-field
              ref={mathFieldRef}
              className="chatMathField"
              aria-label="Mathematical expression editor"
            />

            {mathError && (
              <div className="mathEditorError" role="alert">
                <Info size={14} />
                {mathError}
              </div>
            )}

            <div className="mathEditorActions">
              <button
                type="button"
                className="mathCancelBUTT"
                onClick={() => setMathEditorOpen(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="mathInsertBUTT"
                onClick={insertMath}
                disabled={
                  !mathLatex.trim() ||
                  /\\placeholder\b/.test(mathLatex)
                }
              >
                <Plus size={16} />
                Insert equation
              </button>
            </div>
          </div>
        )}

        <div className="messageInput">
          <button
            type="button"
            className={`mathBUTT ${mathEditorOpen ? "active" : ""
              }`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleMathEditor}
            title="Insert mathematical expression"
            aria-label="Insert mathematical expression"
            aria-expanded={mathEditorOpen}
          >
            <Sigma size={20} />
          </button>

          <input
            ref={messageInputRef}
            type="text"
            placeholder="Ask your question..."
            id="msgInput"
            className="msgINPUT"
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              rememberSelection(event);
            }}
            onSelect={rememberSelection}
            onKeyUp={rememberSelection}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSend();
              }
            }}
          />

          <button
            onClick={clearChat}
            className="clearBUTT"
            type="button"
          >
            Clear conversation
          </button>

          <button
            className="sendBUTT"
            onClick={handleSend}
            disabled={isLoading || !message.trim()}
            type="button"
          >
            <Send size={20} className="sendICON" />
          </button>
        </div>

        <p>
          Chatbot can make mistakes. Check importants informations.
        </p>
      </div>
    </>
  );
}

export default Chatbot;
