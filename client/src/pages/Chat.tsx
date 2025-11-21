import { useState, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ChatMessage } from '../components/ChatMessage';
import { DraftCard } from '../components/DraftCard';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { apiService, DraftsResponse } from '../lib/api';
import { getUserId } from '../lib/auth';
import { useToast } from '../hooks/use-toast';
import { Send, Loader2 } from 'lucide-react';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export function Chat() {
  const userId = getUserId();
  const { showToast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [numDrafts, setNumDrafts] = useState<number>(3);
  const [drafts, setDrafts] = useState<DraftsResponse | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [pollingProgress, setPollingProgress] = useState({ attempt: 0, max: 12 });
  const chatEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userId) {
      window.location.href = '/';
      return;
    }
  }, [userId]);

  useEffect(() => {
    // Auto-scroll to bottom when new messages or drafts appear
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, drafts]);

  const generateMutation = useMutation({
    mutationFn: ({ topic, numDrafts }: { topic: string; numDrafts: number }) => 
      apiService.generateContent({ userId: userId!, topic, numDrafts }),
    onSuccess: () => {
      setIsPolling(true);
      setPollingProgress({ attempt: 0, max: 12 });
      
      // Start polling
      apiService
        .pollForDrafts(userId!, (attempt, maxAttempts) => {
          setPollingProgress({ attempt, max: maxAttempts });
        })
        .then((draftsData) => {
          setDrafts(draftsData);
          setIsPolling(false);
          showToast('Drafts generated successfully!', 'success');
        })
        .catch((error) => {
          setIsPolling(false);
          showToast(error.message || 'Failed to get drafts', 'error');
        });
    },
    onError: (error: Error) => {
      showToast(error.message || 'Failed to generate content', 'error');
    },
  });

  const approveMutation = useMutation({
    mutationFn: (choice: number) => apiService.approve({ userId: userId!, choice }),
    onSuccess: (data) => {
      showToast('Tweet posted successfully!', 'success');
      setDrafts(null);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          text: `✅ Tweet posted! View it here: ${data.url || 'N/A'}`,
          isUser: false,
          timestamp: new Date(),
        },
      ]);
    },
    onError: (error: Error) => {
      showToast(error.message || 'Failed to post tweet', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || generateMutation.isPending) return;

    const topic = input.trim();
    setInput('');

    // Add user message
    const userMessage: Message = {
      id: crypto.randomUUID(),
      text: topic,
      isUser: true,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);

    // Clear previous drafts
    setDrafts(null);

    // Generate content
    generateMutation.mutate({ topic, numDrafts });
  };

  const handlePostDraft = (index: number) => {
    approveMutation.mutate(index);
  };

  return (
    <div className="flex-1 flex flex-col h-screen ml-64">
      {/* Messages Container */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-8 bg-gray-50"
      >
        <div className="max-w-4xl mx-auto">
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message.text}
              isUser={message.isUser}
              timestamp={message.timestamp}
            />
          ))}

          {/* Typing Indicator */}
          {(generateMutation.isPending || isPolling) && (
            <div className="flex justify-start mb-4">
              <div className="bg-gray-100 rounded-2xl px-6 py-4">
                <div className="flex items-center gap-2">
                  <Loader2 className="animate-spin text-gray-600" size={20} />
                  <span className="text-gray-600">
                    {isPolling
                      ? `Generating drafts... (${pollingProgress.attempt}/${pollingProgress.max})`
                      : 'Processing your request...'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Draft Cards */}
          {drafts && drafts.drafts.length > 0 && (
            <div className="space-y-4 mb-4">
              {drafts.drafts.map((draft, index) => (
                <DraftCard
                  key={index}
                  draft={draft}
                  index={index}
                  articleLink={drafts.articleLink}
                  onPost={() => handlePostDraft(index)}
                  loading={approveMutation.isPending}
                />
              ))}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-200 bg-white/80 backdrop-blur-lg p-6">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} noValidate className="single-form">
            <div className="flex gap-3 items-end">
              <div className="flex-1">
            <Input
                  type="text"
                  name="topic"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your topic or prompt here..."
              disabled={generateMutation.isPending || isPolling}
                  className="w-full"
                  aria-label="Topic or prompt input"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="num-drafts-select" className="text-sm text-gray-600 whitespace-nowrap">
                  Drafts:
                </label>
                <Select
                  id="num-drafts-select"
                  name="numDrafts"
                  value={numDrafts}
                  onChange={(e) => setNumDrafts(Number(e.target.value))}
                  disabled={generateMutation.isPending || isPolling}
                  className="w-24"
                  aria-label="Number of tweet drafts to generate"
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                </Select>
              </div>
            <Button
              type="submit"
              variant="primary"
              disabled={!input.trim() || generateMutation.isPending || isPolling}
                aria-label="Generate tweet drafts"
            >
              <Send size={20} />
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}

