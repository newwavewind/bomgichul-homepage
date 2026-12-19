const labels = {
  apple: "애플",
  galaxy: "갤럭시",
  android: "안드로이드",
} as const;

type ReportDevice = keyof typeof labels;

export function reportDeviceLabel(device?: string): string {
  return device && Object.hasOwn(labels, device)
    ? labels[device as ReportDevice]
    : "확인 불가";
}

/** 앱 WebView의 요청에서 기기 종류만 추정한다. 모델을 숨기는 Android도 있다. */
export function detectReportDevice(headers: Headers): ReportDevice | null {
  const ua = headers.get("user-agent") ?? "";
  const platform = headers.get("sec-ch-ua-platform")?.replaceAll('"', "");

  if (/\bAndroid\b/i.test(ua) || platform === "Android") {
    const model = headers.get("sec-ch-ua-model") ?? "";
    // 삼성 인터넷은 다른 제조사 기기에도 설치할 수 있다.
    return /\b(?:SM-[A-Z]\d{3}|Galaxy\b)/i.test(`${ua} ${model}`)
      ? "galaxy"
      : "android";
  }
  if (
    /\b(?:iPhone|iPad|iPod)\b/i.test(ua) ||
    platform === "iOS" ||
    headers.get("origin") === "capacitor://localhost"
  ) {
    return "apple";
  }
  return null;
}
