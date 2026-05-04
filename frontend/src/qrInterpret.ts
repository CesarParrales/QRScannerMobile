// Interprets QR code content into a structured type with action info

export type QRType =
  | "url"
  | "wifi"
  | "vcard"
  | "email"
  | "tel"
  | "sms"
  | "geo"
  | "calendar"
  | "text";

export interface WifiData {
  ssid: string;
  password?: string;
  encryption?: string; // WPA, WEP, nopass
  hidden?: boolean;
}

export interface VCardData {
  name?: string;
  org?: string;
  title?: string;
  tel?: string;
  email?: string;
  url?: string;
  raw: string;
}

export interface InterpretedQR {
  type: QRType;
  raw: string;
  // Optional parsed fields
  url?: string;
  domain?: string;
  email?: string;
  phone?: string;
  smsBody?: string;
  geo?: { lat: number; lon: number };
  wifi?: WifiData;
  vcard?: VCardData;
  text?: string;
}

export function interpretQR(raw: string): InterpretedQR {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  // URL
  if (/^https?:\/\//i.test(trimmed)) {
    let domain = "";
    try {
      const u = new URL(trimmed);
      domain = u.hostname;
    } catch {
      domain = trimmed.replace(/^https?:\/\//i, "").split("/")[0];
    }
    return { type: "url", raw, url: trimmed, domain };
  }

  // WiFi: WIFI:T:WPA;S:MySSID;P:MyPass;H:false;;
  if (lower.startsWith("wifi:")) {
    const body = trimmed.substring(5);
    const parts = body.split(";");
    const wifi: WifiData = { ssid: "" };
    for (const p of parts) {
      const [k, ...rest] = p.split(":");
      const v = rest.join(":");
      if (!k) continue;
      switch (k.toUpperCase()) {
        case "S":
          wifi.ssid = v;
          break;
        case "P":
          wifi.password = v;
          break;
        case "T":
          wifi.encryption = v;
          break;
        case "H":
          wifi.hidden = v.toLowerCase() === "true";
          break;
      }
    }
    return { type: "wifi", raw, wifi };
  }

  // vCard
  if (/^begin:vcard/i.test(trimmed)) {
    const lines = trimmed.split(/\r?\n/);
    const vc: VCardData = { raw: trimmed };
    for (const line of lines) {
      const [keyPart, ...valParts] = line.split(":");
      if (!keyPart) continue;
      const value = valParts.join(":");
      const key = keyPart.split(";")[0].toUpperCase();
      switch (key) {
        case "FN":
          vc.name = value;
          break;
        case "ORG":
          vc.org = value;
          break;
        case "TITLE":
          vc.title = value;
          break;
        case "TEL":
          vc.tel = value;
          break;
        case "EMAIL":
          vc.email = value;
          break;
        case "URL":
          vc.url = value;
          break;
      }
    }
    return { type: "vcard", raw, vcard: vc };
  }

  // mailto
  if (lower.startsWith("mailto:")) {
    return { type: "email", raw, email: trimmed.substring(7).split("?")[0] };
  }

  // tel
  if (lower.startsWith("tel:")) {
    return { type: "tel", raw, phone: trimmed.substring(4) };
  }

  // sms
  if (lower.startsWith("sms:") || lower.startsWith("smsto:")) {
    const body = trimmed.replace(/^sms(to)?:/i, "");
    const [phone, ...rest] = body.split(":");
    return { type: "sms", raw, phone, smsBody: rest.join(":") || undefined };
  }

  // geo
  if (lower.startsWith("geo:")) {
    const coords = trimmed.substring(4).split(",");
    const lat = parseFloat(coords[0]);
    const lon = parseFloat(coords[1] || "0");
    if (!isNaN(lat) && !isNaN(lon)) {
      return { type: "geo", raw, geo: { lat, lon } };
    }
  }

  // calendar
  if (/^begin:vcalendar/i.test(trimmed) || /^begin:vevent/i.test(trimmed)) {
    return { type: "calendar", raw, text: trimmed };
  }

  // Plain text fallback
  return { type: "text", raw, text: trimmed };
}

export function typeLabel(type: QRType): string {
  switch (type) {
    case "url":
      return "Enlace";
    case "wifi":
      return "Red WiFi";
    case "vcard":
      return "Contacto";
    case "email":
      return "Correo";
    case "tel":
      return "Teléfono";
    case "sms":
      return "SMS";
    case "geo":
      return "Ubicación";
    case "calendar":
      return "Evento";
    case "text":
      return "Texto";
  }
}

export function typeIcon(type: QRType): string {
  switch (type) {
    case "url":
      return "link-outline";
    case "wifi":
      return "wifi-outline";
    case "vcard":
      return "person-outline";
    case "email":
      return "mail-outline";
    case "tel":
      return "call-outline";
    case "sms":
      return "chatbubble-outline";
    case "geo":
      return "location-outline";
    case "calendar":
      return "calendar-outline";
    case "text":
      return "document-text-outline";
  }
}
