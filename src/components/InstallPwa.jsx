import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";

const DISMISS_KEY = "pwaInstallDismissedUntil";
const INSTALLED_KEY = "pwaInstalled";
const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1200;

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Penyimpanan bisa diblokir di mode privat; abaikan.
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // abaikan
  }
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function getPlatform() {
  const userAgent = window.navigator.userAgent || "";
  const isIos =
    /iphone|ipad|ipod/i.test(userAgent) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);

  if (isIos) return "ios";
  if (/android/i.test(userAgent)) return "android";
  return "desktop";
}

function getInstallHint(platform) {
  if (platform === "ios") {
    return "Di Safari, ketuk ikon Bagikan, lalu pilih Tambahkan ke Layar Utama.";
  }

  if (platform === "android") {
    return "Buka menu browser (⋮), lalu pilih Install app atau Tambahkan ke layar utama.";
  }

  return "Klik ikon Install di address bar, atau buka menu browser dan pilih Install Keuangan. Jika tidak tersedia, gunakan Chrome atau Edge.";
}

function markInstalledStorage() {
  writeStorage(INSTALLED_KEY, "1");
  removeStorage(DISMISS_KEY);
  window.dispatchEvent(new Event("pwa:installed"));
}

export default function InstallPwa() {
  const [isOpen, setIsOpen] = useState(false);
  const [isInstalled, setIsInstalled] = useState(
    () => readStorage(INSTALLED_KEY) === "1"
  );
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => window.__pwaInstallPrompt || null
  );
  const [isPrompting, setIsPrompting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleShow = () => {
      if (readStorage(INSTALLED_KEY) === "1" || isStandalone()) return;
      setIsOpen(true);
    };

    const handleAvailable = () => {
      setDeferredPrompt(window.__pwaInstallPrompt || null);
    };

    const handleInstalled = () => {
      markInstalledStorage();
      setIsInstalled(true);
      setIsOpen(false);
    };

    window.addEventListener("pwa:show-install", handleShow);
    window.addEventListener("pwa:install-available", handleAvailable);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("pwa:show-install", handleShow);
      window.removeEventListener("pwa:install-available", handleAvailable);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (isInstalled || isStandalone()) {
      return;
    }

    const dismissedUntil = Number(readStorage(DISMISS_KEY) || 0);
    if (Date.now() < dismissedUntil) {
      return;
    }

    const timer = setTimeout(() => setIsOpen(true), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isInstalled]);

  const dismiss = () => {
    writeStorage(
      DISMISS_KEY,
      String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000)
    );
    setIsOpen(false);
  };

  const activePrompt = deferredPrompt || window.__pwaInstallPrompt || null;

  const handleInstall = async () => {
    if (!activePrompt) return;

    setIsPrompting(true);
    setError("");

    try {
      await activePrompt.prompt();
      const choice = await activePrompt.userChoice;
      setDeferredPrompt(null);
      window.__pwaInstallPrompt = null;

      if (choice.outcome === "accepted") {
        markInstalledStorage();
        setIsInstalled(true);
        setIsOpen(false);
      } else {
        dismiss();
      }
    } catch {
      setDeferredPrompt(null);
      window.__pwaInstallPrompt = null;
      setError("Dialog install tidak bisa dibuka. Coba lewat menu browser.");
    } finally {
      setIsPrompting(false);
    }
  };

  if (!isOpen || isInstalled) return null;

  const platform = getPlatform();
  const canInstall = Boolean(activePrompt);
  const hint = getInstallHint(platform);

  return (
    <div
      className="custom-popup-overlay pwa-install-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div
        className="custom-popup pwa-install-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-install-title"
      >
        <button
          className="pwa-install-close"
          type="button"
          onClick={dismiss}
          aria-label="Tutup penawaran install"
        >
          <X size={18} />
        </button>

        <img
          className="pwa-install-icon"
          src="/pwa-192x192.png"
          alt=""
        />
        <span className="pwa-install-eyebrow">PWA</span>
        <h3 id="pwa-install-title" className="pwa-install-title">
          Pasang Keuangan di Perangkat
        </h3>
        <p className="pwa-install-desc">
          Aplikasi ini dibuat sebagai PWA. Pasang ke home screen untuk akses
          cepat, tampilan penuh, dan pengalaman seperti aplikasi native.
        </p>

        {canInstall ? (
          <div className="custom-popup-actions">
            <button
              className="popup-btn cancel"
              type="button"
              onClick={dismiss}
              disabled={isPrompting}
            >
              Nanti Saja
            </button>
            <button
              className="popup-btn confirm"
              type="button"
              onClick={handleInstall}
              disabled={isPrompting}
            >
              {isPrompting ? (
                "Membuka..."
              ) : (
                <>
                  <Download size={16} /> Install Sekarang
                </>
              )}
            </button>
          </div>
        ) : (
          <>
            <div className="pwa-install-hint">
              <Share2 size={18} />
              <p>{hint}</p>
            </div>
            <div className="custom-popup-actions">
              <button
                className="popup-btn confirm"
                type="button"
                onClick={dismiss}
              >
                Mengerti
              </button>
            </div>
          </>
        )}

        {error && <p className="pwa-install-error">{error}</p>}
        <p className="pwa-install-note">
          Tidak perlu Play Store atau App Store. Setelah dipasang, aplikasi bisa
          dibuka langsung dari home screen.
        </p>
      </div>
    </div>
  );
}
