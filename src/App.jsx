import { useEffect, useState } from "react";
import {
  Plus,
  Home as HomeIcon,
  BarChart2,
  Sparkles,
  UserRound,
} from "lucide-react";
import Home from "./pages/Home";
import Overview from "./pages/Overview";
import AddTransaction from "./pages/AddTransaction";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import AiChat from "./pages/AiChat";
import InstallPwa from "./components/InstallPwa";
import { apiFetch } from "./api";
import "./App.css";

function App() {
  const [activeScreen, setActiveScreen] = useState("home");
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [aiMessages, setAiMessages] = useState([]);

  useEffect(() => {
    let isCancelled = false;

    apiFetch("/api/auth/me")
      .then((result) => {
        if (!isCancelled) setUser(result.data);
      })
      .catch(() => {
        if (!isCancelled) setUser(null);
      })
      .finally(() => {
        if (!isCancelled) setIsCheckingAuth(false);
      });

    const handleExpired = () => {
      setUser(null);
      setActiveScreen("home");
      setAiMessages([]);
    };

    window.addEventListener("auth:expired", handleExpired);

    return () => {
      isCancelled = true;
      window.removeEventListener("auth:expired", handleExpired);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      alert("Gagal logout: " + error.message);
      return;
    }

    setUser(null);
    setActiveScreen("home");
    setAiMessages([]);
  };

  if (isCheckingAuth) {
    return (
      <div className="app-container">
        <div className="auth-loading">Memuat...</div>
        <InstallPwa />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-container">
        <Auth onAuth={setUser} />
        <InstallPwa />
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* AREA HALAMAN */}
      <div className="main-content">
        {activeScreen === "home" && <Home user={user} />}
        {activeScreen === "overview" && <Overview />}
        {activeScreen === "ai" && (
          <AiChat messages={aiMessages} setMessages={setAiMessages} />
        )}
        {activeScreen === "profile" && (
          <Profile
            user={user}
            onUserUpdate={setUser}
            onLogout={handleLogout}
            onBack={() => setActiveScreen("home")}
          />
        )}

        {/* Pass parameter onClose agar form bisa kembali ke home */}
        {activeScreen === "add" && (
          <AddTransaction
            user={user}
            onClose={() => setActiveScreen("home")}
          />
        )}
      </div>

      {/* BOTTOM NAVIGATION (Disembunyikan saat activeScreen === 'add') */}
      {activeScreen !== "add" && (
        <nav className="bottom-nav">
          <div className="nav-container">
            <div
              className="nav-item"
              onClick={() => setActiveScreen("home")}
              style={{
                backgroundColor:
                  activeScreen === "home" ? "white" : "transparent",
                color: activeScreen === "home" ? "black" : "white",
              }}
              aria-label="Home"
            >
              <HomeIcon size={26} />
            </div>
            <div
              className="nav-item"
              onClick={() => setActiveScreen("overview")}
              style={{
                backgroundColor:
                  activeScreen === "overview" ? "white" : "transparent",
                color: activeScreen === "overview" ? "black" : "white",
              }}
              aria-label="Overview"
            >
              <BarChart2 size={26} />
            </div>
            <div
              className="nav-item"
              onClick={() => setActiveScreen("add")}
              style={{
                backgroundColor:
                  activeScreen === "add" ? "white" : "transparent",
                color: activeScreen === "add" ? "black" : "white",
              }}
              aria-label="Tambah transaksi"
            >
              <Plus size={30} />
            </div>
            <div
              className="nav-item"
              onClick={() => setActiveScreen("ai")}
              style={{
                backgroundColor:
                  activeScreen === "ai" ? "white" : "transparent",
                color: activeScreen === "ai" ? "black" : "white",
              }}
              aria-label="AI Assistant"
            >
              <Sparkles size={26} />
            </div>
            <div
              className="nav-item nav-profile"
              onClick={() => setActiveScreen("profile")}
              aria-label="Profile"
            >
              <span
                className={`nav-profile-badge ${
                  activeScreen === "profile" ? "active" : ""
                }`}
              >
                {user.avatar ? (
                  <img className="nav-avatar" src={user.avatar} alt="" />
                ) : (
                  <UserRound size={24} />
                )}
              </span>
            </div>
          </div>
        </nav>
      )}

      <InstallPwa />
    </div>
  );
}

export default App;
