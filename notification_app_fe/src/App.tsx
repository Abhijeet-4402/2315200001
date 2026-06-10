import React, { useState, useEffect } from "react";
import { ThemeProvider } from "@mui/material/styles";
import { CssBaseline, Box, Container } from "@mui/material";
import theme from "./theme";
import Navbar from "./components/Navbar";
import NotificationsList from "./components/NotificationsList";
import PriorityInbox from "./components/PriorityInbox";
import { configure as configureLogger, Log } from "logging-middleware";

configureLogger({ token: "frontend-dummy-token", apiBaseUrl: "http://localhost:5000" });

const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState(0);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("readNotificationIds");
      if (stored) {
        return new Set(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to parse read notification IDs from local storage", e);
    }
    return new Set();
  });

  useEffect(() => {
    try {
      localStorage.setItem("readNotificationIds", JSON.stringify(Array.from(readIds)));
    } catch (e) {
      console.error("Failed to save read notification IDs to local storage", e);
    }
  }, [readIds]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setCurrentTab(newValue);
    const viewName = newValue === 0 ? "All Notifications" : "Priority Inbox";
    Log("frontend", "info", "page", `Switched to view: ${viewName}`).catch(console.error);
  };

  const handleMarkAsRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: "100vh", backgroundColor: "background.default" }}>
        <Navbar currentTab={currentTab} onTabChange={handleTabChange} />
        <Container maxWidth="lg" sx={{ py: 4 }}>
          {currentTab === 0 ? (
            <NotificationsList
              readIds={readIds}
              onMarkAsRead={handleMarkAsRead}
            />
          ) : (
            <PriorityInbox
              readIds={readIds}
              onMarkAsRead={handleMarkAsRead}
            />
          )}
        </Container>
      </Box>
    </ThemeProvider>
  );
};

export default App;
