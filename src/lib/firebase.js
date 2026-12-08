import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getAuth } from 'firebase-admin/auth';

function cleanEnvValue(value) {
  if (!value) return undefined;
  let cleaned = String(value).trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || undefined;
}

function normalizePrivateKey(rawKey) {
  const cleaned = cleanEnvValue(rawKey);
  if (!cleaned) return undefined;

  // Support accidental JSON service-account paste in FIREBASE_PRIVATE_KEY
  if (cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned);
      if (parsed?.private_key) {
        return String(parsed.private_key).replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
      }
    } catch {
      // Fall through to standard PEM normalization
    }
  }

  return cleaned.replace(/\\\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}

let dbInstance = null;
let messagingInstance = null;
let authInstance = null;
let initErrorMessage = null;

try {
  if (!getApps().length) {
    let projectId = cleanEnvValue(process.env.FIREBASE_PROJECT_ID);
    let clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
    let privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

    // Optional fallback: single FIREBASE_SERVICE_ACCOUNT_KEY JSON variable
    if ((!projectId || !clientEmail || !privateKey) && process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      try {
        const svc = JSON.parse(cleanEnvValue(process.env.FIREBASE_SERVICE_ACCOUNT_KEY));
        projectId = projectId || cleanEnvValue(svc?.project_id);
        clientEmail = clientEmail || cleanEnvValue(svc?.client_email);
        privateKey = privateKey || normalizePrivateKey(svc?.private_key);
      } catch (jsonErr) {
        initErrorMessage = `Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON: ${jsonErr?.message || jsonErr}`;
      }
    }

    const missing = [];
    if (!projectId) missing.push('FIREBASE_PROJECT_ID');
    if (!clientEmail) missing.push('FIREBASE_CLIENT_EMAIL');
    if (!privateKey) missing.push('FIREBASE_PRIVATE_KEY');

    if (missing.length > 0) {
      initErrorMessage = `Missing env vars: ${missing.join(', ')}`;
      console.warn(`Firebase environment variables are missing (${missing.join(', ')}). Firebase features will be disabled.`);
    } else if (!privateKey.includes('BEGIN PRIVATE KEY') && !privateKey.includes('BEGIN RSA PRIVATE KEY')) {
      initErrorMessage = 'FIREBASE_PRIVATE_KEY is not a valid PEM private key (must start with -----BEGIN PRIVATE KEY-----).';
      console.error(initErrorMessage);
    } else {
      initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
      console.log('Firebase Admin Initialized successfully.');
    }
  }

  if (getApps().length > 0) {
    dbInstance = getFirestore();
    messagingInstance = getMessaging();
    authInstance = getAuth();

    if (dbInstance) {
      try {
        dbInstance.settings({ ignoreUndefinedProperties: true });
      } catch {
        // Ignore if already configured by Firestore instance
      }
    }
  }
} catch (error) {
  initErrorMessage = error?.message || String(error);
  console.error('Firebase admin initialization error:', error?.stack || error);
}

export const db = dbInstance;
export const messaging = messagingInstance;
export const auth = authInstance;
export const firebaseInitError = initErrorMessage;

/**
 * Sends a push notification to all subscribed Android app devices & stored FCM tokens.
 * @param {Object} payload - { title: string, body: string, data?: Object }
 */
export async function sendPushNotification({ title, body, data = {} }) {
  if (!messaging) {
    console.warn("Firebase Messaging is not initialized.");
    return { success: false, reason: "Firebase messaging not initialized" };
  }

  const results = {
    topicSent: false,
    tokensSent: 0,
    tokensFailed: 0,
  };

  // 1. Send to topic 'factory_updates'
  try {
    const topicMessage = {
      topic: 'factory_updates',
      notification: {
        title,
        body,
      },
      data: {
        click_action: 'FLUTTER_NOTIFICATION_CLICK',
        ...data,
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          channelId: 'factory_updates_channel',
          priority: 'max',
          defaultVibrateTimings: true,
          defaultSound: true,
        },
      },
    };

    const response = await messaging.send(topicMessage);
    console.log('Successfully sent notification to topic factory_updates:', response);
    results.topicSent = true;
  } catch (topicError) {
    console.error('Error sending notification to topic factory_updates:', topicError);
    results.topicError = topicError.message;
  }

  // 2. Also send directly to registered device tokens in Firestore (if any)
  try {
    if (db) {
      const tokensSnapshot = await db.collection('fcm_tokens').get();
      if (!tokensSnapshot.empty) {
        const tokens = tokensSnapshot.docs.map(doc => doc.id).filter(Boolean);
        if (tokens.length > 0) {
          const multiMessage = {
            tokens: tokens,
            notification: {
              title,
              body,
            },
            data: {
              ...data,
            },
            android: {
              priority: 'high',
              notification: {
                sound: 'default',
                channelId: 'factory_updates_channel',
                priority: 'max',
                defaultVibrateTimings: true,
                defaultSound: true,
              },
            },
          };

          const batchResponse = await messaging.sendEachForMulticast(multiMessage);
          results.tokensSent = batchResponse.successCount;
          results.tokensFailed = batchResponse.failureCount;
          console.log(`Multicast sent: ${batchResponse.successCount} success, ${batchResponse.failureCount} failure.`);

          // Clean up invalid tokens if any
          if (batchResponse.failureCount > 0) {
            batchResponse.responses.forEach(async (resp, idx) => {
              if (!resp.success) {
                const errCode = resp.error?.code;
                if (errCode === 'messaging/invalid-registration-token' ||
                    errCode === 'messaging/registration-token-not-registered') {
                  const badToken = tokens[idx];
                  await db.collection('fcm_tokens').doc(badToken).delete().catch(() => {});
                }
              }
            });
          }
        }
      }
    }
  } catch (tokenError) {
    console.error('Error sending multicast to device tokens:', tokenError);
  }

  return { success: results.topicSent || results.tokensSent > 0, results };
}

