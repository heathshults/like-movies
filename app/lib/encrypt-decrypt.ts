const ec = new TextEncoder();
const dec = new TextDecoder();

// 1. Generate a secure 256-bit AES-GCM Key
export async function generateKey(): Promise<CryptoKey> {
  return await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true, // extractable
    ["encrypt", "decrypt"],
  );
}

// 2. Encrypt plaintext into a portable Uint8Array
export async function encrypt(
  key: CryptoKey,
  plaintext: string,
): Promise<Uint8Array> {
  // GCM requires a fresh 12-byte random IV for every encryption
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encodedText = ec.encode(plaintext);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv },
    key,
    encodedText,
  );

  // Combine IV + Ciphertext (Web Crypto appends the Auth Tag to the ciphertext)
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return combined;
}

// 3. Decrypt the Uint8Array back to plaintext
export async function decrypt(
  key: CryptoKey,
  combinedData: Uint8Array<ArrayBuffer>,
): Promise<string> {
  // Extract the 12-byte IV from the front
  const iv = combinedData.subarray(0, 12);
  const ciphertext = combinedData.subarray(12);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv },
    key,
    ciphertext,
  );

  return dec.decode(decrypted);
}

// --- Example Usage ---
/**
void (async () => {
  const secretKey = await generateKey();
  localStorage.setItem("secretKey", JSON.stringify(await crypto.subtle.exportKey("jwk", secretKey)));

  // Encrypt
  const encryptedBlob = await encrypt(secretKey, "Top secret data!");
  console.log("Encrypted Binary Length:", encryptedBlob.length);
  
  // Decrypt
  const originalText = await decrypt(secretKey, encryptedBlob);
  console.log("Decrypted Text:", originalText); // "Top secret data!"
})();
*/
