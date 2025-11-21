import { useQuery } from '@tanstack/react-query';
import { Card } from '../components/ui/Card';
import { apiService } from '../lib/api';
import { getUserId } from '../lib/auth';
import { Heart, Repeat2, Eye, MessageCircle } from 'lucide-react';
// Format date helper
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric'
  });
};

export function Analytics() {
  const userId = getUserId();

  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics', userId],
    queryFn: () => apiService.getAnalytics(userId!),
    enabled: !!userId,
  });

  if (!userId) {
    return (
      <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen flex items-center justify-center">
        <p className="text-gray-600">Please log in to view analytics.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Analytics</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-40 bg-gray-200 rounded"></div>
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
        <div className="max-w-6xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Analytics</h1>
          <Card>
            <p className="text-red-500">Failed to load analytics. Please try again.</p>
          </Card>
        </div>
      </div>
    );
  }

  const analytics = data?.analytics || [];

  return (
    <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Analytics</h1>
        <p className="text-gray-600 mb-8">Track your tweet performance</p>

        {analytics.length === 0 ? (
          <Card>
            <p className="text-gray-600 text-center py-8">
              No analytics data available yet. Post some tweets to see metrics!
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {analytics.map((item) => (
              <Card key={item.tweetId} hover>
                <div className="space-y-4">
                  <p className="text-gray-900 text-sm line-clamp-2">{item.content}</p>
                  <p className="text-xs text-gray-500">
                    {formatDate(item.postedAt)}
                  </p>
                  
                  {item.metrics ? (
                    <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                      <div className="flex items-center gap-2">
                        <Heart className="text-red-500" size={20} />
                        <div>
                          <p className="text-2xl font-bold text-gray-900">
                            {item.metrics.likes}
                          </p>
                          <p className="text-xs text-gray-500">Likes</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Repeat2 className="text-blue-500" size={20} />
                        <div>
                          <p className="text-2xl font-bold text-gray-900">
                            {item.metrics.retweets}
                          </p>
                          <p className="text-xs text-gray-500">Retweets</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Eye className="text-purple-500" size={20} />
                        <div>
                          <p className="text-2xl font-bold text-gray-900">
                            {item.metrics.impressions}
                          </p>
                          <p className="text-xs text-gray-500">Impressions</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <MessageCircle className="text-green-500" size={20} />
                        <div>
                          <p className="text-2xl font-bold text-gray-900">
                            {item.metrics.replies}
                          </p>
                          <p className="text-xs text-gray-500">Replies</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Metrics unavailable</p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

