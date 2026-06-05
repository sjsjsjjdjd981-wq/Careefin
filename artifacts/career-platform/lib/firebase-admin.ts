import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

function initAdmin() {
  if (getApps().length > 0) return;

  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!serviceAccountKey) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.");
  }

  // Handle cases where the JSON was stored with literal newlines instead of \n
  const normalized = serviceAccountKey.replace(/\n/g, "\\n");
  const serviceAccount = JSON.parse(normalized);

  // Restore actual newlines in private_key field
  if (serviceAccount.private_key) {
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
  }

  initializeApp({ credential: cert(serviceAccount) });
}

initAdmin();

export const adminAuth = getAuth();
