import { Route, Switch, Redirect } from 'wouter';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { isAuthenticated } from './lib/auth';
import { AppSidebar } from './components/AppSidebar';
import { AuthForm } from './components/AuthForm';
import { Chat } from './pages/Chat';
import { History } from './pages/History';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Toast } from './components/ui/Toast';
import { useToast } from './hooks/use-toast';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) {
    return <Redirect to="/" />;
  }
  return <>{children}</>;
}

function App() {
  const { toasts, removeToast } = useToast();
  const authenticated = isAuthenticated();

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-gray-50">
        {authenticated && <AppSidebar />}
        
        <Switch>
          <Route path="/">
            {authenticated ? <Redirect to="/chat" /> : <AuthForm />}
          </Route>
          
          <Route path="/chat">
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          </Route>
          
          <Route path="/history">
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          </Route>
          
          <Route path="/analytics">
            <ProtectedRoute>
              <Analytics />
            </ProtectedRoute>
          </Route>
          
          <Route path="/settings">
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          </Route>
        </Switch>

        {/* Toast Notifications */}
        <div className="fixed bottom-4 right-4 z-50 space-y-2">
          {toasts.map((toast) => (
            <Toast key={toast.id} toast={toast} onRemove={removeToast} />
          ))}
        </div>
      </div>
    </QueryClientProvider>
  );
}

export default App;

