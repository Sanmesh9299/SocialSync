import { useQuery } from '@tanstack/react-query';
import { Card } from '../components/ui/Card';
import { apiService } from '../lib/api';
import { getUserId } from '../lib/auth';
import { ExternalLink, Calendar } from 'lucide-react';
// Format date helper
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export function History() {
  const userId = getUserId();

  const { data, isLoading, error } = useQuery({
    queryKey: ['history', userId],
    queryFn: () => apiService.getHistory(userId!),
    enabled: !!userId,
  });

  if (!userId) {
    return (
      <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen flex items-center justify-center">
        <p className="text-gray-600">Please log in to view your history.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Posting History</h1>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-20 bg-gray-200 rounded"></div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Posting History</h1>
          <Card>
            <p className="text-red-500">Failed to load history. Please try again.</p>
          </Card>
        </div>
      </div>
    );
  }

  const history = data?.history || [];

  return (
    <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Posting History</h1>
        <p className="text-gray-600 mb-8">View all your posted tweets</p>

        {history.length === 0 ? (
          <Card>
            <p className="text-gray-600 text-center py-8">
              No tweets posted yet. Start generating content in the Chat page!
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {history.map((item) => (
              <Card key={item.tweetId} hover>
                <div className="space-y-3">
                  <p className="text-gray-900 whitespace-pre-wrap">{item.content}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} />
                      <span>{formatDate(item.postedAt)}</span>
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors"
                      >
                        <ExternalLink size={16} />
                        View on X
                      </a>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

