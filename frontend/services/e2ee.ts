const HKDF_INFO = new TextEncoder().encode("ilmora-e2ee-v1");

interface ClientE2EESession {
  sessionId: string;
  uid: string;
  aesKey: CryptoKey;
  expiresAt: number;
}

let activeSession: ClientE2EESession | null = null;
let handshakePromise: Promise<ClientE2EESession> | null = null;

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function clearE2EESession(): void {
  activeSession = null;
  handshakePromise = null;
}

export async function getOrCreateE2EESession(
  apiBaseUrl: string,
  uid: string,
  idToken: string
): Promise<ClientE2EESession> {
  const now = Date.now();
  if (activeSession && activeSession.uid === uid && activeSession.expiresAt - 15_000 > now) {
    return activeSession;
  }

  if (handshakePromise) {
    return handshakePromise;
  }

  handshakePromise = (async () => {
    const keyPair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveBits"]
    );

    const clientSpki = await crypto.subtle.exportKey("spki", keyPair.publicKey);
    const response = await fetch(`${apiBaseUrl}/api/crypto/handshake`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ clientPublicKey: toBase64(clientSpki) }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `E2EE handshake failed (${response.status})`);
    }

    const serverPubKey = await crypto.subtle.importKey(
      "spki",
      fromBase64(data.serverPublicKey),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      []
    );

    const sharedBits = await crypto.subtle.deriveBits(
      { name: "ECDH", public: serverPubKey },
      keyPair.privateKey,
      256
    );

    const hkdfKey = await crypto.subtle.importKey("raw", sharedBits, "HKDF", false, ["deriveKey"]);
    const encoder = new TextEncoder();
    const aesKey = await crypto.subtle.deriveKey(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: encoder.encode(data.sessionId),
        info: HKDF_INFO,
      },
      hkdfKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );

    const session: ClientE2EESession = {
      sessionId: data.sessionId,
      uid,
      aesKey,
      expiresAt: data.expiresAt,
    };
    activeSession = session;
    return session;
  })();

  try {
    return await handshakePromise;
  } finally {
    handshakePromise = null;
  }
}

export async function encryptRequestPayload(
  session: ClientE2EESession,
  bodyString: string,
  method: string,
  path: string
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const aad = encoder.encode(`${session.sessionId}:REQ:${method.toUpperCase()}:${path}`);
  const plaintext = encoder.encode(bodyString);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    session.aesKey,
    plaintext
  );

  return JSON.stringify({
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  });
}

export async function decryptResponsePayload(
  session: ClientE2EESession,
  envelope: { iv: string; ciphertext: string },
  method: string,
  path: string
): Promise<string> {
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const aad = new TextEncoder().encode(`${session.sessionId}:RES:${method.toUpperCase()}:${path}`);

  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    session.aesKey,
    ciphertext
  );

  return new TextDecoder().decode(plaintext);
}
