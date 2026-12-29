import React from 'react';
import { Send } from 'lucide-react';
import { ChatMessage } from '../types';
import { formatTime } from '../utils/format';

interface ChatPanelProps {
  messages: ChatMessage[];
  currentUserId: string;
  onSend: (text: string) => void;
}

export function ChatPanel({ messages, currentUserId, onSend }: ChatPanelProps) {
  const [draft, setDraft] = React.useState('');
  const endRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setDraft('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-10 px-4">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No messages yet</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Drop links, notes, or questions for everyone in the room.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.userId === currentUserId;
            return (
              <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                  {mine ? 'You' : msg.userName} · {formatTime(msg.createdAt)}
                </span>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-lg text-sm leading-relaxed break-words ${
                    mine
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder="Write a message..."
          aria-label="Chat message"
          className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shrink-0"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
