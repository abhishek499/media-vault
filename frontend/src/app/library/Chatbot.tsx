import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, Minimize2, Maximize2, RefreshCw, Trash2 } from 'lucide-react';
import ChatInput from '@/components/ChatInput/chatinput';
// import { chatWithAI } from '@/lib/redux/slices/mediaSlice';
import { chatWithAI } from '@/lib/redux/Actions/media.Actions';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import ReactMarkdown from 'react-markdown';
import { clearChat } from '@/lib/redux/slices/mediaSlice';

const ChatbotDrawer = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState([
    { 
      id: 1, 
      text: "👋 Hi there! I'm your AI assistant. How can I help you today?", 
      sender: 'bot', 
      timestamp: new Date() 
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const dispatch = useAppDispatch();
  const chats = useAppSelector((state) => state.media.chats);

  // Auto scroll to bottom when new messages are added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when drawer opens
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen, isMinimized]);

  const toggleDrawer = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setUnreadCount(0);
      setIsMinimized(false);
    }
  };

  const toggleMinimize = () => {
    setIsMinimized(!isMinimized);
    if (isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  };

  const clearChats = () => {
    setMessages([
      { 
        id: 1, 
        text: "👋 Hi there! I'm your AI assistant. How can I help you today?", 
        sender: 'bot', 
        timestamp: new Date() 
      }
    ]);
    dispatch(clearChat())
  };

  const sendMessage = () => {
    if (inputMessage.trim() === '') return;

    const newMessage = {
      id: Date.now(),
      text: inputMessage,
      sender: 'user',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newMessage]);
    setInputMessage('');
    setIsTyping(true);

    // Simulate realistic bot response with typing indicator
    setTimeout(() => {
      const responses = [
        "That's a great question! Let me help you with that. 🤔",
        "I understand what you're looking for. Here's what I can suggest... ✨",
        "Thanks for asking! Based on what you've shared, I'd recommend... 💡",
        "Interesting! Here's my take on that... 🎯",
        "I'm here to help! Let me provide you with some information... 📚"
      ];
      
      const botResponse = {
        id: Date.now() + 1,
        text: responses[Math.floor(Math.random() * responses.length)],
        sender: 'bot',
        timestamp: new Date()
      };
      
      setIsTyping(false);
      setMessages(prev => [...prev, botResponse]);
      
      // Add unread count if drawer is closed or minimized
      if (!isOpen || isMinimized) {
        setUnreadCount(prev => prev + 1);
      }
    }, 1500 + Math.random() * 1000);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickReplies = [
    "How can you help me?",
    "What services do you offer?",
    "I need support",
    "Tell me more"
  ];

  const handleQuickReply = (reply: string) => {
    setInputMessage(reply);
    setTimeout(sendMessage, 100);
  };
 const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    console.log('Custom submit:', inputText);
    dispatch(chatWithAI(inputText));
    setInputText('');
  };
  return (
    <div className="relative ">
      
   

      {/* Floating Chat Button */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={toggleDrawer}
          className={`relative bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white p-4 rounded-full shadow-xl transition-all duration-300 transform hover:scale-110 ${
            isOpen ? 'scale-0 rotate-180' : 'scale-100 rotate-0'
          } group`}
        >
          <MessageCircle size={24} className="group-hover:animate-pulse" />
          
          {/* Unread badge */}
          {unreadCount > 0 && (
            <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold animate-bounce">
              {unreadCount > 9 ? '9+' : unreadCount}
            </div>
          )}
          
          {/* Floating help text */}
          <div className="absolute bottom-full right-0 mb-2 bg-gray-800 text-white px-3 py-1 rounded-lg text-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap">
            Chat with AI Assistant
          </div>
        </button>
      </div>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-30 z-50 transition-opacity duration-300 backdrop-blur-sm"
          onClick={toggleDrawer}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed top-0 right-0 h-[100vh] w-2/5 min-w-96 bg-white shadow-2xl z-50 transform transition-all duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        } ${isMinimized ? 'h-16' : 'h-full'} overflow-hidden`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
              <Bot size={18} />
            </div>
            <div>
              <h2 className="text-lg font-semibold">AI Assistant</h2>
              {isTyping && !isMinimized && (
                <p className="text-xs opacity-80 flex items-center">
                  <RefreshCw size={12} className="animate-spin mr-1" />
                  Typing...
                </p>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={clearChats}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
              title="Clear chat"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={toggleMinimize}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
              title={isMinimized ? "Maximize" : "Minimize"}
            >
              {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
            </button>
            <button
              onClick={toggleDrawer}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-colors"
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Chat Content */}
        {!isMinimized && (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 h-[calc(100vh-200px)] bg-gray-50">
              <div className="space-y-4">
                {chats.map((message, index) => (
                  <div
                    key={message.id}
                    className={`flex animate-fadeIn ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    <div
                      className={`flex items-end space-x-2 max-w-md ${
                        message.sender === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          message.sender === 'user' 
                            ? 'bg-gradient-to-r from-blue-600 to-purple-600' 
                            : 'bg-white border-2 border-gray-200'
                        }`}
                      >
                        {message.sender === 'user' ? (
                          <User size={14} className="text-white" />
                        ) : (
                          <Bot size={14} className="text-gray-600" />
                        )}
                      </div>
                      <div
                        className={`px-4 py-3 rounded-2xl shadow-sm ${
                          message.sender === 'user'
                            ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-br-md'
                            : 'bg-white text-gray-800 rounded-bl-md border border-gray-200'
                        }`}
                      >
                        <p className="text-sm leading-relaxed">

                                    <ReactMarkdown>{message.text}</ReactMarkdown>

                        </p>
                        <p className="text-xs opacity-70 mt-1">
                          {message.timestamp.toLocaleTimeString([], { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex justify-start animate-fadeIn">
                    <div className="flex items-end space-x-2 max-w-xs">
                      <div className="w-8 h-8 bg-white border-2 border-gray-200 rounded-full flex items-center justify-center">
                        <Bot size={14} className="text-gray-600" />
                      </div>
                      <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-md border border-gray-200 shadow-sm">
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Quick Replies */}
            {/* {messages.length === 1 && (
              <div className="px-4 py-2 bg-white border-t border-gray-200">
                <p className="text-xs text-gray-500 mb-2">Quick replies:</p>
                <div className="flex flex-wrap gap-2">
                  {quickReplies.map((reply, index) => (
                    <button
                      key={index}
                      onClick={() => handleQuickReply(reply)}
                      className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-full transition-colors"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              </div>
            )} */}

            {/* Input */}
            {/* <div className="p-4 bg-white border-t border-gray-200">
              <div className="flex space-x-3">
                <div className="flex-1 relative">
                  <textarea
                    ref={inputRef}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type your message... (Press Enter to send)"
                    className="w-full p-3 pr-12 border border-gray-300 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 focus:bg-white"
                    rows="1"
                  />
                  <div className="absolute right-3 top-3 text-xs text-gray-400">
                    {inputMessage.length}/500
                  </div>
                </div>
                <button
                  onClick={sendMessage}
                  disabled={inputMessage.trim() === ''}
                  className="px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed transition-all transform hover:scale-105 disabled:hover:scale-100 shadow-lg"
                >
                  <Send size={16} />
                </button>
              </div>
            </div> */}
            {/* <div></div> */}
                <ChatInput
      value={inputText}
      onChange={handleInputChange}
      onSubmit={handleSubmit}
      loading={loading}
      placeholder="Ask me anything..."
      height="120px"
      maxWidth="w-[97%]"
      containerClassName="bg-blue-50 shadow-lg"
      textareaClassName="min-h-[50px] border-blue-200"
      buttonClassName="bg-blue-500 hover:bg-blue-600"
    />
          </>
        )}
      </div>

      {/* Custom CSS for animations */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default ChatbotDrawer;