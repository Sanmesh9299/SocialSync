import { ExternalLink, Hash, AtSign } from 'lucide-react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { TweetDraft } from '../lib/api';

interface DraftCardProps {
  draft: TweetDraft;
  index: number;
  articleLink?: string;
  onPost: () => void;
  loading?: boolean;
}

export function DraftCard({
  draft,
  index,
  articleLink,
  onPost,
  loading = false,
}: DraftCardProps) {
  return (
    <Card hover className="mb-4" data-testid={`draft-card-${index}`}>
      <div className="space-y-4">
        <p className="text-gray-900 whitespace-pre-wrap">{draft.content}</p>

        <div className="flex flex-wrap gap-2">
          {draft.hashtags.map((tag, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-700"
            >
              <Hash size={14} />
              {tag}
            </span>
          ))}
          {draft.mentions.map((mention, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-3 py-1 text-sm text-purple-700"
            >
              <AtSign size={14} />
              {mention}
            </span>
          ))}
        </div>

        {articleLink && (
          <a
            href={articleLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 transition-colors"
          >
            <ExternalLink size={16} />
            Read article
          </a>
        )}

        <Button
          variant="primary"
          onClick={onPost}
          disabled={loading}
          className="w-full"
        >
          {loading ? 'Posting...' : 'Post This'}
        </Button>
      </div>
    </Card>
  );
}










