import React, { createContext, useContext, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallContextValue {
  canInstallPrompt: boolean;
  isInstalled: boolean;
  installModalOpen: boolean;
  setInstallModalOpen: (open: boolean) => void;
  triggerAppInstall: () => Promise<"prompted" | "accepted" | "dismissed" | "modal">;
}

const InstallContext = createContext<InstallContextValue>({
  canInstallPrompt: false,
  isInstalled: false,
  installModalOpen: false,
  setInstallModalOpen: () => {},
  triggerAppInstall: async () => "modal",
});

export const InstallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    return window.matchMedia?.("(display-mode: standalone)").matches || false;
  });
  const [installModalOpen, setInstallModalOpen] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerAppInstall = async (): Promise<"prompted" | "accepted" | "dismissed" | "modal"> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        return "accepted";
      }
      return "dismissed";
    }
    setInstallModalOpen(true);
    return "modal";
  };

  return (
    <InstallContext.Provider
      value={{
        canInstallPrompt: Boolean(deferredPrompt),
        isInstalled,
        installModalOpen,
        setInstallModalOpen,
        triggerAppInstall,
      }}
    >
      {children}
    </InstallContext.Provider>
  );
};

export const useInstall = () => useContext(InstallContext);
