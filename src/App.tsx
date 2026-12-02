import { useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { ChatWorkspace } from './components/ChatWorkspace';
import { PublicUser } from './types';

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  if (!token || !currentUser) {
    return (
      <AuthView
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onAuthenticated={(newToken, user) => {
          setToken(newToken);
          setCurrentUser(user);
        }}
      />
    );
  }

  return (
    <ChatWorkspace
      token={token}
      currentUser={currentUser}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      onUserUpdated={(updated) => setCurrentUser(updated)}
      onLogout={() => {
        setToken(null);
        setCurrentUser(null);
      }}
    />
  );
}
