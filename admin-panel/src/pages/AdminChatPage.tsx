import { FormEvent, useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { adminApi } from '../api/adminApi';

interface Props {
  conversations: any[];
  onRefresh: () => void;
}

export function AdminChatPage({ conversations, onRefresh }: Props) {
  const [activeId, setActiveId] = useState<string | null>(
    conversations[0]?.id || null,
  );
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!activeId && conversations.length > 0) {
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId]);

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    const load = () => {
      adminApi
        .getChatMessages(activeId)
        .then((res) => {
          if (mounted) setMessages(res.messages || []);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 4000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [activeId]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    setSending(true);
    try {
      await adminApi.sendChatMessage(activeId, text.trim());
      setText('');
      const res = await adminApi.getChatMessages(activeId);
      setMessages(res.messages || []);
      onRefresh();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white rounded-[6px] border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-3 h-[560px] overflow-hidden">
      {/* Left Conversation List */}
      <div className="border-r border-slate-200 overflow-y-auto">
        <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold text-slate-700 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#078F91]" />
          All B2B Conversations ({conversations.length})
        </div>
        {conversations.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No Buyer-Vendor conversations yet.
          </div>
        ) : (
          conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`w-full text-left px-4 py-3.5 border-b border-slate-100 transition ${
                activeId === c.id ? 'bg-teal-50/80' : 'hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-bold text-slate-900 truncate">
                {c.buyerName} ↔ {c.vendorName}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                {c.lastMessage || c.subject}
              </div>
            </button>
          ))
        )}
      </div>

      {/* Right Thread */}
      <div className="md:col-span-2 flex flex-col">
        <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-slate-50/50">
          {messages.length === 0 ? (
            <div className="py-20 text-center text-xs text-slate-400">
              Select a conversation to view live messages.
            </div>
          ) : (
            messages.map((m) => {
              const isAdmin = m.senderRole === 'admin';
              const isBuyer = m.senderRole === 'buyer';
              return (
                <div
                  key={m.id}
                  className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] px-3.5 py-2.5 rounded-[6px] text-xs shadow-sm ${
                      isAdmin
                        ? 'bg-[#102746] text-white'
                        : isBuyer
                          ? 'bg-cyan-50 border border-cyan-200 text-slate-900'
                          : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="text-[10px] font-bold opacity-75 mb-0.5 uppercase">
                      {m.senderName} · {m.senderRole}
                    </div>
                    <div>{m.content}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-slate-200 bg-white flex gap-2"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Send an Admin support message to this thread..."
            className="flex-1 px-3 py-2 rounded-[6px] border border-slate-200 text-xs focus:border-[#078F91] outline-none"
          />
          <button
            type="submit"
            disabled={!activeId || !text.trim() || sending}
            className="px-4 py-2 rounded-[6px] bg-[#078F91] hover:bg-[#056C6E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 btn-press"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
