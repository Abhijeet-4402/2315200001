import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Button,
  Alert,
  Divider,
  Paper,
  Stack
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import RefreshIcon from "@mui/icons-material/Refresh";
import NotificationCard, { type Notification } from "./NotificationCard";
import { colors } from "../theme";
import { Log } from "logging-middleware";

interface NotificationsListProps {
  readIds: Set<string>;
  onMarkAsRead: (id: string) => void;
  onRefreshClick?: () => void;
  // Trigger callback when views/filters change (for logging link)
  onFilterChange?: (filter: string, page: number, limit: number) => void;
}

export const NotificationsList: React.FC<NotificationsListProps> = ({
  readIds,
  onMarkAsRead,
  onFilterChange,
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [typeFilter, setTypeFilter] = useState("All");

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchNotifications = async () => {
      setLoading(true);
      setError("");
      try {
        const query = new URLSearchParams();
        query.append("page", String(page));
        query.append("limit", String(limit));
        if (typeFilter !== "All") {
          query.append("notification_type", typeFilter);
        }
        const response = await fetch(`http://localhost:5000/api/notifications?${query.toString()}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch notifications: Status ${response.status}`);
        }
        const data = await response.json();
        if (active) {
          setNotifications(data.notifications || []);
          if (onFilterChange) {
            onFilterChange(typeFilter, page, limit);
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

    fetchNotifications();

    return () => {
      active = false;
    };
  }, [page, limit, typeFilter, refreshTrigger, onFilterChange]);

  const handleFilterChange = (val: string) => {
    setTypeFilter(val);
    setPage(1); // Reset to page 1 on filter change
    Log("frontend", "info", "component", `Notifications filter changed to: ${val}`).catch(console.error);
  };

  const handleLimitChange = (val: number) => {
    setLimit(val);
    setPage(1); // Reset to page 1 on limit change
    Log("frontend", "info", "component", `Notifications limit changed to: ${val}`).catch(console.error);
  };

  // Enable/disable next page based on if we fetched a full page
  const hasNextPage = notifications.length === limit;

  return (
    <Box>
      {/* Filters Section */}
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
          <Typography variant="h6" sx={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700 }}>
            Filters & Settings
          </Typography>

          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", width: { xs: "100%", sm: "auto" } }}>
            {/* Category Filter */}
            <FormControl size="small" sx={{ minWidth: 160, flexGrow: { xs: 1, sm: 0 } }}>
              <InputLabel id="category-filter-label">Category</InputLabel>
              <Select
                labelId="category-filter-label"
                value={typeFilter}
                label="Category"
                onChange={(e) => handleFilterChange(e.target.value)}
                sx={{ borderRadius: 2 }}
              >
                <MenuItem value="All">All Categories</MenuItem>
                <MenuItem value="Placement">Placement</MenuItem>
                <MenuItem value="Result">Result</MenuItem>
                <MenuItem value="Event">Event</MenuItem>
              </Select>
            </FormControl>

            {/* Limit selector */}
            <FormControl size="small" sx={{ minWidth: 100, flexGrow: { xs: 1, sm: 0 } }}>
              <InputLabel id="limit-select-label">Show</InputLabel>
              <Select
                labelId="limit-select-label"
                value={limit}
                label="Show"
                onChange={(e) => handleLimitChange(Number(e.target.value))}
                sx={{ borderRadius: 2 }}
              >
                <MenuItem value={10}>10 items</MenuItem>
                <MenuItem value={20}>20 items</MenuItem>
                <MenuItem value={50}>50 items</MenuItem>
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

      {/* Notifications List */}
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
            No notifications found matching the criteria.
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

          {/* Pagination Controls */}
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 3, mb: 5 }}>
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              sx={{ borderRadius: 2 }}
            >
              Previous
            </Button>

            <Typography variant="body1" sx={{ fontWeight: 600, color: "text.secondary" }}>
              Page {page}
            </Typography>

            <Button
              variant="outlined"
              endIcon={<ArrowForwardIcon />}
              disabled={!hasNextPage}
              onClick={() => setPage((p) => p + 1)}
              sx={{ borderRadius: 2 }}
            >
              Next
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};
export default NotificationsList;
