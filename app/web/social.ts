type SocialCredential = {
  provider: "google" | "apple";
  idToken: string;
  nonce?: string;
};

type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    callback: (result: { credential?: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string>): void;
};
type AppleAuth = {
  init(options: Record<string, string | boolean>): void;
  signIn(): Promise<{ authorization: { id_token: string } }>;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
    AppleID?: { auth: AppleAuth };
  }
}

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string) {
  const existing = scripts.get(src);
  if (existing) return existing;
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scripts.delete(src);
      reject(
        new Error(
          "The sign-in service could not load. Try again or continue with email.",
        ),
      );
    };
    document.head.append(script);
  });
  scripts.set(src, pending);
  return pending;
}

export async function getGoogleCredential(): Promise<SocialCredential | null> {
  const clientId =
    process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
    "935024827942-es3a0g21v9jh1fh3i98qupbn73696cqa.apps.googleusercontent.com";
  if (!clientId) throw new Error("Google sign-in is unavailable.");
  await loadScript("https://accounts.google.com/gsi/client");
  const identity = window.google?.accounts.id;
  if (!identity) throw new Error("Google sign-in could not start.");
  return new Promise((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "Continue with Google");
    const button = document.createElement("div");
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      resolve(null);
    };
    dialog.append(button, cancel);
    document.body.append(dialog);
    try {
      identity.initialize({
        client_id: clientId,
        callback: ({ credential }) => {
          if (credential) resolve({ provider: "google", idToken: credential });
          else reject(new Error("Google did not return a sign-in token."));
          dialog.close();
        },
      });
      dialog.showModal();
      identity.renderButton(button, { theme: "outline", size: "large" });
    } catch (error) {
      dialog.remove();
      reject(error);
    }
  });
}

export async function getAppleCredential(): Promise<SocialCredential | null> {
  const clientId = process.env.NEXT_PUBLIC_APPLE_SERVICE_ID;
  if (!clientId) throw new Error("Apple sign-in is unavailable.");
  await loadScript(
    "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js",
  );
  const apple = window.AppleID?.auth;
  if (!apple) throw new Error("Apple sign-in could not start.");
  const nonce = crypto.randomUUID();
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(nonce),
  );
  const digest = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  apple.init({
    clientId,
    scope: "name email",
    redirectURI: window.location.origin + "/auth/login",
    nonce: digest,
    usePopup: true,
  });
  const response = await apple.signIn();
  return { provider: "apple", idToken: response.authorization.id_token, nonce };
}
