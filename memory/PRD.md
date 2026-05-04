# QRSnap — Product Requirements Document (MVP)

## Visión
Escáner QR contextual no invasivo. "Escanea el QR que ya estás viendo, sin interrumpir lo que estás haciendo." Foco en privacidad: procesamiento local, sin tracking, sin publicidad.

## Estado actual: MVP funcional ✅

## Funcionalidades implementadas

### Frontend (Expo SDK 54)
- **Scanner (`/`)**: cámara en vivo con `expo-camera` (`CameraView`) detectando QR. Botón flash, escaneo desde galería con `expo-image-picker` + `Camera.scanFromURLAsync`. UI de permisos amigable en Español.
- **Historial (`/history`)**: lista de escaneos con búsqueda, filtros por tipo (Todos/Enlaces/WiFi/Contactos/Texto), eliminación individual (long-press) y borrado masivo. Almacenamiento local con `AsyncStorage`. Estado vacío amigable.
- **Generador (`/generator`)**: crea QRs con preview en vivo (`react-native-qrcode-svg`) para 4 tipos: texto, URL, WiFi (con SSID/contraseña/cifrado WPA-WEP-Abierta), vCard (nombre/org/tel/email).
- **Ajustes (`/settings`)**: toggles de privacidad (guardar historial, análisis de seguridad de URLs, vibración táctil), borrado de historial, sección "Acerca de" con compromiso de privacidad.
- **Bottom Sheet de Resultados**: interpretación inteligente del QR detectado por tipo (URL/WiFi/vCard/email/tel/sms/geo/texto/calendar) con acciones contextuales (Abrir, Conectar, Llamar, Enviar SMS/correo, Mapas, Copiar). Insignia de seguridad con verdict (Seguro/Precaución/Peligro).

### Backend (FastAPI + MongoDB)
- `GET /api/health` — health check
- `POST /api/security/check-url` — análisis heurístico de URLs (lista blanca/negra, TLDs sospechosos, acortadores, IP-as-host, símbolo @, palabras de phishing, HTTPS, punycode/IDN). Devuelve `verdict` (safe/warning/danger) + `reasons[]`.
- `POST /api/security/report` — usuarios reportan URLs maliciosas (almacena en `db.url_reports`).
- `GET /api/stats` — total de reportes anónimos.

## Diseño
- **Archetype**: Swiss/Minimalist + Calm Trust
- **Paleta**: zinc/blanco con verde esmeralda (#10B981) para "seguro", ámbar para precaución, rojo para peligro. Sin gradientes púrpura.
- **Tipografía**: System default. Touch targets ≥48px.
- **Idioma**: Español en toda la UI.

## Stack técnico
- **Frontend**: Expo SDK 54, expo-router (file-based), react-native, expo-camera, expo-image-picker, expo-clipboard, expo-haptics, AsyncStorage, react-native-qrcode-svg.
- **Backend**: FastAPI, motor (Mongo async), Pydantic v2, heurísticas locales.
- **Almacenamiento**: `AsyncStorage` (offline-first), MongoDB para reportes.

## Permisos
- iOS: NSCameraUsageDescription, NSPhotoLibraryUsageDescription
- Android: CAMERA, READ_MEDIA_IMAGES, READ_EXTERNAL_STORAGE

## No incluido (post-MVP)
- Botón flotante Android con `SYSTEM_ALERT_WINDOW` (requiere build nativo, fuera de Expo Go).
- Captura de pantalla via `MediaProjection` (requiere build nativo).
- Share Extension iOS (requiere config nativa adicional).
- Suscripción Pro / paywall.
- Sincronización en la nube.
- Servicio externo de reputación de URLs (Google Safe Browsing API).

## Modelo de negocio futuro
Freemium: básico gratis ilimitado, Pro $4.99 (pago único) con historial ilimitado, sync en la nube, exportación CSV/JSON/PDF, themes, modo escaneo continuo (Android nativo).

## Próximos pasos sugeridos
1. Aplicar build nativo (EAS Build) para habilitar overlay Android + Share Extension iOS.
2. Integrar Google Safe Browsing API para análisis de URL en tiempo real.
3. Backup opcional cifrado del historial.
4. Implementar generador con personalización de color/logo.
