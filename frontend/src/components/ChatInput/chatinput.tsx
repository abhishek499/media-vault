import React from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Loader2, Send } from 'lucide-react';

interface ChatInputProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmit: (e: React.FormEvent | React.KeyboardEvent) => void;
  loading?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  containerClassName?: string;
  textareaClassName?: string;
  buttonClassName?: string;
  height?: string;
  maxWidth?: string;
}

const ChatInput: React.FC<ChatInputProps> = ({
  value,
  onChange,
  onSubmit,
  loading = false,
  placeholder = "Start typing your questions...",
  disabled = false,
  className = "",
  containerClassName = "",
  textareaClassName = "",
  buttonClassName = "",
  height = "140px",
  maxWidth = "max-w-2xl"
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !loading && !disabled) {
      if (e.shiftKey) {
        // Allow default behavior for Shift+Enter (new line)
        return;
      } else {
        e.preventDefault(); // Prevent default to avoid newline
        onSubmit(e);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {
    if (!loading && !disabled && onSubmit) {
      onSubmit(e);
    }
  };

  return (
    <div 
      className={`rounded-2xl border m-2  sticky z-[5] w-full bg-slate-100 ${maxWidth} ${containerClassName}`}
      style={{ height }}
    >
      <div className="m-2">
        <Textarea 
          disabled={disabled || loading}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          value={value}
          onChange={onChange}   
          className={`overflow-y-auto resize-none ${textareaClassName}`}
        />
      </div>
      
      <div className=" mx-4 float-right">
        <Button  
          onClick={handleSubmit} 
          disabled={disabled || loading}
          className={`rounded-2xl bg-purple-gradient ${buttonClassName}`}
        >
          {loading ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Send />
          )}
        </Button>
      </div>
    </div>
  );
};

export default ChatInput;