import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Alert,
  Divider,
  Paper,
  Stack,
  Button
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import NotificationCard, { type Notification } from "./NotificationCard";
import { colors } from "../theme";
import { Log } from "logging-middleware";

interface PriorityInboxProps {
  readIds: Set<string>;
  onMarkAsRead: (id: string) => void;
}

export const PriorityInbox: React.FC<PriorityInboxProps> = ({
  readIds,
  onMarkAsRead,
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(10);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchPriorityNotifications = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`http://localhost:5000/api/priority-notifications?limit=${limit}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch priority notifications: Status ${response.status}`);
        }
        const data = await response.json();
        if (active) {
          if (data.success) {
             setNotifications(data.notifications || []);
          } else {
             setError(data.error || "Failed to parse notifications");
          }
        }
      } catch (e: unknown) {
        if (active) {
          setError(e instanceof Error ? e.message : "An unknown error occurred");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchPriorityNotifications();

    return () => {
      active = false;
    };
  }, [limit, refreshTrigger]);

  return (
    <Box>
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 4,
          backgroundColor: "rgba(30, 41, 59, 0.3)",
          border: `1px solid ${colors.border}`,
          borderRadius: 3
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{ alignItems: "center", justifyContent: "space-between" }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
              Priority Inbox
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Top urgent updates requiring your attention.
            </Typography>
          </Box>

          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", width: { xs: "100%", sm: "auto" } }}>
            <FormControl size="small" sx={{ minWidth: 100, flexGrow: { xs: 1, sm: 0 } }}>
              <InputLabel id="priority-limit-label">Show</InputLabel>
              <Select
                labelId="priority-limit-label"
                value={limit}
                label="Show"
                onChange={(e) => {
                  const newLimit = Number(e.target.value);
                  setLimit(newLimit);
                  Log("frontend", "info", "component", `Priority Inbox limit changed to: ${newLimit}`).catch(console.error);
                }}
                sx={{ borderRadius: 2 }}
              >
                <MenuItem value={5}>Top 5</MenuItem>
                <MenuItem value={10}>Top 10</MenuItem>
                <MenuItem value={20}>Top 20</MenuItem>
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              onClick={() => setRefreshTrigger((prev) => prev + 1)}
              sx={{ borderRadius: 2, minWidth: 40, p: 1 }}
              title="Refresh"
            >
              <RefreshIcon />
            </Button>
          </Box>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" variant="outlined" sx={{ mb: 4, borderRadius: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "300px" }}>
          <CircularProgress size={50} thickness={4} />
        </Box>
      ) : notifications.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            py: 8,
            px: 2,
            textAlign: "center",
            backgroundColor: "transparent",
            border: `1px dashed ${colors.border}`,
            borderRadius: 3
          }}
        >
          <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 500 }}>
            No priority notifications found.
          </Typography>
        </Paper>
      ) : (
        <Box>
          {notifications.map((notif) => (
            <NotificationCard
              key={notif.ID}
              notification={notif}
              isRead={readIds.has(notif.ID)}
              onMarkAsRead={onMarkAsRead}
            />
          ))}
          <Divider sx={{ my: 4, borderColor: colors.border }} />
        </Box>
      )}
    </Box>
  );
};

export default PriorityInbox;
