/**
 * 브라우저에서 쓰는 UUID(v4) 만들기.
 * crypto.randomUUID 는 보안 맥락(https)에서만 있다. http 로 열린 화면에서 부르면
 * 「crypto.randomUUID is not a function」으로 화면 전체가 깨졌다(12-10 검수). 없으면 getRandomValues(http 에도 있음)로,
 * 그것도 없으면 Math.random 으로 같은 꼴을 만든다.
 */
export function randomId(): string {
  const cryptoObject = typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (typeof cryptoObject?.randomUUID === "function") {
    try {
      return cryptoObject.randomUUID();
    } catch {
      // 아래 대체로
    }
  }
  const bytes = new Uint8Array(16);
  if (typeof cryptoObject?.getRandomValues === "function") cryptoObject.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index++) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
