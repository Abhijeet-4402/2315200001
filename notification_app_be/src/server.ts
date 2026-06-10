import express from "express";
import cors from "cors";
import dotenv from "dotenv";
// Import the logging middleware from our local package
import { Log, configure as configureLogger } from "logging-middleware";
import { getTopNPriority } from "./priority";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const API_BASE_URL = process.env.API_BASE_URL || "http://4.224.186.213";

app.use(cors());
app.use(express.json());

// Token Manager to cache and auto-refresh the Bearer token
let cachedToken = process.env.ACCESS_TOKEN || "";

/**
 * Obtain a fresh authorization token from the test server.
 */
async function fetchFreshToken(): Promise<string> {
  const url = `${API_BASE_URL}/evaluation-service/auth`;
  const payload = {
    email: process.env.EMAIL,
    name: process.env.NAME,
    rollNo: process.env.ROLL_NO,
    accessCode: process.env.ACCESS_CODE,
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Auth request failed with status ${response.status}: ${errText}`);
    }

    const data: any = await response.json();
    if (data.access_token) {
      cachedToken = data.access_token;
      // Initialize/reconfigure logger with the new token
      configureLogger({ token: cachedToken, apiBaseUrl: API_BASE_URL });
      return cachedToken;
    } else {
      throw new Error("No access_token found in auth response");
    }
  } catch (error: any) {
    console.error(`[Token Manager Error]: ${error.message}`);
    throw error;
  }
}

/**
 * Helper to ensure a token is available.
 */
async function getAuthToken(): Promise<string> {
  if (!cachedToken) {
    console.log("[Token Manager] No cached token found. Requesting a new one...");
    return await fetchFreshToken();
  }
  return cachedToken;
}

// Initial Logger configuration
configureLogger({ token: cachedToken, apiBaseUrl: API_BASE_URL });

// Endpoint to proxy logs from the frontend to the test server securely
app.post("/api/logs", async (req, res) => {
  const { stack, level, package: pkg, message } = req.body;
  try {
    // Re-ensure logger is configured
    const token = await getAuthToken();
    configureLogger({ token, apiBaseUrl: API_BASE_URL });

    const result = await Log(stack, level, pkg, message);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(400).json({ success: false, error: result.error });
    }
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Alias for frontend using logging-middleware directly with apiBaseUrl="http://localhost:5000"
app.post("/evaluation-service/logs", async (req, res) => {
  const { stack, level, package: pkg, message } = req.body;
  try {
    const token = await getAuthToken();
    configureLogger({ token, apiBaseUrl: API_BASE_URL });
    const result = await Log(stack, level, pkg, message);
    if (result.success) return res.status(200).json(result);
    return res.status(400).json({ success: false, error: result.error });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Endpoint to proxy notifications
app.get("/api/notifications", async (req, res) => {
  try {
    const token = await getAuthToken();
    const query = new URLSearchParams();
    
    // Forward query parameters
    if (req.query.limit) query.append("limit", String(req.query.limit));
    if (req.query.page) query.append("page", String(req.query.page));
    if (req.query.notification_type) {
      query.append("notification_type", String(req.query.notification_type));
    }

    const url = `${API_BASE_URL}/evaluation-service/notifications?${query.toString()}`;

    // Log the request using logging middleware
    await Log("backend", "info", "controller", `Proxying notifications request: ${query.toString()}`);

    let response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    // Handle token expiration/refresh if we get a 401
    if (response.status === 401) {
      console.log("[Proxy] Unauthorized. Attempting to refresh token...");
      const freshToken = await fetchFreshToken();
      response = await fetch(url, {
        headers: {
          "Authorization": `Bearer ${freshToken}`
        }
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      await Log("backend", "error", "controller", `Failed to fetch from test server: ${response.status}`);
      return res.status(response.status).json({ success: false, error: errText });
    }

    const data = await response.json();
    return res.status(200).json(data);
  } catch (error: any) {
    await Log("backend", "fatal", "controller", `Server error in GET /api/notifications: ${error.message}`);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Endpoint to proxy and sort priority notifications
app.get("/api/priority-notifications", async (req, res) => {
  try {
    const token = await getAuthToken();
    const limit = req.query.limit ? Number(req.query.limit) : 10;
    
    // Log using logging middleware
    await Log("backend", "info", "controller", `Proxying priority notifications request for top ${limit}`);

    // Fetch 10 pages of 10 items each in parallel (total 100 items)
    // This bypasses the test server's strict limit <= 10 validation
    const pagePromises = Array.from({ length: 10 }, (_, i) => {
      const page = i + 1;
      const url = `${API_BASE_URL}/evaluation-service/notifications?limit=10&page=${page}`;
      return fetch(url, { headers: { "Authorization": `Bearer ${token}` } })
        .then(async (r) => {
          if (r.status === 401) {
             const freshToken = await fetchFreshToken();
             const retryResponse = await fetch(url, { headers: { "Authorization": `Bearer ${freshToken}` } });
             if (!retryResponse.ok) return [];
             const retryData: any = await retryResponse.json();
             return retryData.notifications || [];
          }
          if (!r.ok) return [];
          const data: any = await r.json();
          return data.notifications || [];
        })
        .catch(() => []);
    });

    const results = await Promise.all(pagePromises);
    const rawList = results.flat();
    
    // Sort and slice top N using our priority logic
    const sortedList = getTopNPriority(rawList, limit);

    return res.status(200).json({ success: true, notifications: sortedList });
  } catch (error: any) {
    await Log("backend", "fatal", "controller", `Server error in GET /api/priority-notifications: ${error.message}`);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, status: "ok" });
});

// Start Express server
app.listen(PORT, () => {
  console.log(`[Express Backend] Running on http://localhost:${PORT}`);
});
