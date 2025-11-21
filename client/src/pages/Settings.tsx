import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { apiService } from '../lib/api';
import { getUserId } from '../lib/auth';
import { useToast } from '../hooks/use-toast';
import { CheckCircle2, XCircle } from 'lucide-react';

export function Settings() {
  const userId = getUserId();
  const { showToast } = useToast();
  const [credentials, setCredentials] = useState({
    apiKey: '',
    apiSecret: '',
    accessToken: '',
    accessSecret: '',
    bearerToken: '',
  });
  const [isConnected, setIsConnected] = useState(false);

  const connectMutation = useMutation({
    mutationFn: () =>
      apiService.connectX({
        userId: userId!,
        ...credentials,
      }),
    onSuccess: () => {
      setIsConnected(true);
      showToast('X account connected successfully!', 'success');
    },
    onError: (error: Error) => {
      showToast(error.message || 'Failed to connect X account', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentials.apiKey || !credentials.apiSecret || !credentials.accessToken || !credentials.accessSecret) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    connectMutation.mutate();
  };

  return (
    <div className="flex-1 ml-64 p-8 bg-gray-50 min-h-screen">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Settings</h1>
        <p className="text-gray-600 mb-8">Connect your X (Twitter) account to post tweets</p>

        <Card>
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-xl font-semibold text-gray-900">X Account Connection</h2>
              {isConnected ? (
                <CheckCircle2 className="text-green-500" size={20} />
              ) : (
                <XCircle className="text-gray-400" size={20} />
              )}
            </div>
            <p className="text-sm text-gray-600">
              {isConnected
                ? 'Your X account is connected and ready to post tweets.'
                : 'Enter your X API credentials to connect your account.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="API Key *"
              type="text"
              value={credentials.apiKey}
              onChange={(e) =>
                setCredentials({ ...credentials, apiKey: e.target.value })
              }
              placeholder="Enter your X API Key"
              required
            />

            <Input
              label="API Secret *"
              type="password"
              value={credentials.apiSecret}
              onChange={(e) =>
                setCredentials({ ...credentials, apiSecret: e.target.value })
              }
              placeholder="Enter your X API Secret"
              autoComplete="new-password"
              required
            />

            <Input
              label="Access Token *"
              type="text"
              value={credentials.accessToken}
              onChange={(e) =>
                setCredentials({ ...credentials, accessToken: e.target.value })
              }
              placeholder="Enter your Access Token"
              required
            />

            <Input
              label="Access Token Secret *"
              type="password"
              value={credentials.accessSecret}
              onChange={(e) =>
                setCredentials({ ...credentials, accessSecret: e.target.value })
              }
              placeholder="Enter your Access Token Secret"
              autoComplete="new-password"
              required
            />

            <Input
              label="Bearer Token (Optional)"
              type="text"
              value={credentials.bearerToken}
              onChange={(e) =>
                setCredentials({ ...credentials, bearerToken: e.target.value })
              }
              placeholder="Enter your Bearer Token (optional)"
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={connectMutation.isPending}
            >
              {connectMutation.isPending ? 'Connecting...' : 'Connect X Account'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

