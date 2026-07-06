import { useState } from "react";

import { Login } from "./Login";
import { Shell } from "./Shell";
import { clearTokens, getToken } from "./api";

export function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));

  if (!authed) return <Login onAuthed={() => setAuthed(true)} />;

  return (
    <Shell
      onLogout={() => {
        clearTokens();
        setAuthed(false);
      }}
    />
  );
}
