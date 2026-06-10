export interface Notification {
  ID: string;
  Type: string;
  Message: string;
  Timestamp: string;
}

const TYPE_WEIGHTS: Record<string, number> = {
  Placement: 3,
  Result: 2,
  Event: 1
};

/**
 * Get numerical priority weight of a notification type.
 */
export function getPriorityWeight(type: string): number {
  // Normalize casing just in case
  const normalizedType = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
  return TYPE_WEIGHTS[normalizedType] || 0;
}

/**
 * Sort notifications: Primary by weight (Placement > Result > Event), Secondary by recency.
 */
export function sortNotificationsByPriority(notifications: Notification[]): Notification[] {
  return [...notifications].sort((a, b) => {
    const weightA = getPriorityWeight(a.Type);
    const weightB = getPriorityWeight(b.Type);

    if (weightA !== weightB) {
      return weightB - weightA; // Higher weight first (descending)
    }

    // Convert "YYYY-MM-DD HH:MM:SS" to parseable date format
    const timeA = new Date(a.Timestamp.replace(" ", "T")).getTime();
    const timeB = new Date(b.Timestamp.replace(" ", "T")).getTime();
    
    // Safely check for NaN timestamps (invalid dates)
    const validTimeA = isNaN(timeA) ? 0 : timeA;
    const validTimeB = isNaN(timeB) ? 0 : timeB;

    return validTimeB - validTimeA; // Newer timestamp first (descending)
  });
}

/**
 * Get top N priority notifications.
 */
export function getTopNPriority(notifications: Notification[], n: number = 10): Notification[] {
  const sorted = sortNotificationsByPriority(notifications);
  return sorted.slice(0, n);
}

import dotenv from "dotenv";
import * as path from "path";

// Load .env relative to this file
dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function fetchFreshToken(apiBaseUrl: string): Promise<string> {
  const url = `${apiBaseUrl}/evaluation-service/auth`;
  const payload = {
    email: process.env.EMAIL,
    name: process.env.NAME,
    rollNo: process.env.ROLL_NO,
    accessCode: process.env.ACCESS_CODE,
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Auth request failed: Status ${response.status} - ${errText}`);
  }

  const data: any = await response.json();
  if (data.access_token) {
    return data.access_token;
  }
  throw new Error("No access_token found in auth response");
}

async function runCLI() {
  const API_BASE_URL = process.env.API_BASE_URL || "http://4.224.186.213";
  let token = process.env.ACCESS_TOKEN || "";

  if (!token) {
    console.log("[CLI] No cached token found in process.env. Fetching fresh token...");
    try {
      token = await fetchFreshToken(API_BASE_URL);
    } catch (err: any) {
      console.error(`[CLI] Failed to fetch fresh token: ${err.message}`);
      process.exit(1);
    }
  }

  const url = `${API_BASE_URL}/evaluation-service/notifications`;
  console.log(`[CLI] Fetching notifications from: ${url}`);

  try {
    let response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    if (response.status === 401) {
      console.log("[CLI] Unauthorized (401). Cached token might be expired. Fetching a fresh token...");
      token = await fetchFreshToken(API_BASE_URL);
      response = await fetch(url, {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[CLI] Failed to fetch notifications: Status ${response.status} - ${errText}`);
      process.exit(1);
    }

    const data: any = await response.json();
    const list = data.notifications || [];
    console.log(`[CLI] Fetched ${list.length} notifications. Sorting by priority...`);

    const top10 = getTopNPriority(list, 10);

    console.log("\n=================== TOP 10 PRIORITY INBOX ===================");
    console.table(
      top10.map((item, idx) => ({
        "#": idx + 1,
        "ID": item.ID.slice(0, 8) + "...",
        "Type": item.Type,
        "Weight": getPriorityWeight(item.Type),
        "Message": item.Message,
        "Timestamp": item.Timestamp
      }))
    );
    console.log("=============================================================\n");
  } catch (error: any) {
    console.error(`[CLI] Connection Error: ${error.message}`);
    process.exit(1);
  }
}

// Execute CLI runner if executed directly
if (require.main === module || (process.argv[1] && (process.argv[1].endsWith("priority.js") || process.argv[1].endsWith("priority.ts")))) {
  runCLI();
}
