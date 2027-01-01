const encoder = new TextEncoder();

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function equalHex(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

async function hmacSha256(keyBytes, messageBytes) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, messageBytes));
}

/**
 * Validate Eitaa WebApp initData using the official WebAppData HMAC procedure.
 * Returns only a small allow-listed user profile; never returns the raw initData.
 */
export async function validateEitaaInitData(
  initData,
  appToken,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxAgeSeconds = 3600,
) {
  if (typeof initData !== "string" || initData.length === 0 || initData.length > 8192) {
    return { valid: false, reason: "invalid_init_data" };
  }
  if (typeof appToken !== "string" || appToken.length === 0) {
    return { valid: false, reason: "not_configured" };
  }

  const params = new URLSearchParams(initData);
  const entries = Array.from(params.entries());
  const seen = new Set();
  for (const [key] of entries) {
    if (seen.has(key)) return { valid: false, reason: "duplicate_parameter" };
    seen.add(key);
  }

  const receivedHashes = params.getAll("hash");
  if (receivedHashes.length !== 1 || !/^[a-f0-9]{64}$/i.test(receivedHashes[0])) {
    return { valid: false, reason: "invalid_hash" };
  }

  const dataCheckString = entries
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => key + "=" + value)
    .join("\n");

  const secretKey = await hmacSha256(encoder.encode("WebAppData"), encoder.encode(appToken));
  const calculatedHash = toHex(await hmacSha256(secretKey, encoder.encode(dataCheckString)));
  if (!equalHex(calculatedHash, receivedHashes[0].toLowerCase())) {
    return { valid: false, reason: "hash_mismatch" };
  }

  const authDateText = params.get("auth_date");
  const authDate = Number(authDateText);
  if (!authDateText || !Number.isSafeInteger(authDate)) {
    return { valid: false, reason: "invalid_auth_date" };
  }
  if (authDate > nowSeconds + 30 || nowSeconds - authDate > maxAgeSeconds) {
    return { valid: false, reason: "expired_init_data" };
  }

  const userText = params.get("user");
  if (!userText) return { valid: false, reason: "missing_user" };

  let user;
  try {
    user = JSON.parse(userText);
  } catch {
    return { valid: false, reason: "invalid_user" };
  }

  const userId = Number(user?.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return { valid: false, reason: "invalid_user_id" };
  }

  return {
    valid: true,
    authDate,
    user: {
      id: userId,
      first_name: typeof user.first_name === "string" ? user.first_name.slice(0, 128) : "",
      last_name: typeof user.last_name === "string" ? user.last_name.slice(0, 128) : "",
      username: typeof user.username === "string" ? user.username.slice(0, 64) : null,
      language_code: typeof user.language_code === "string" ? user.language_code.slice(0, 16) : null,
    },
  };
}
