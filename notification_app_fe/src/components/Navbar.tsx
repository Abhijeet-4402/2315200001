import React from "react";
import { AppBar, Toolbar, Typography, Tabs, Tab, Box, Container } from "@mui/material";
import NotificationsIcon from "@mui/icons-material/Notifications";
import StarIcon from "@mui/icons-material/Star";
import StreamIcon from "@mui/icons-material/Stream";

interface NavbarProps {
  currentTab: number;
  onTabChange: (event: React.SyntheticEvent, newValue: number) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, onTabChange }) => {
  return (
    <AppBar position="sticky" sx={{ backgroundColor: "#0f172a", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", boxShadow: "none" }}>
      <Container maxWidth="lg">
        <Toolbar disableGutters sx={{ justifyContent: "space-between", height: 70 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <StreamIcon color="primary" sx={{ fontSize: 32 }} />
            <Typography
              variant="h5"
              sx={{
                fontFamily: "'Outfit', sans-serif",
                fontWeight: 800,
                background: "linear-gradient(to right, #818cf8, #38bdf8)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Campus Updates
            </Typography>
          </Box>
          <Tabs
            value={currentTab}
            onChange={onTabChange}
            textColor="primary"
            indicatorColor="primary"
            sx={{
              "& .MuiTab-root": {
                fontFamily: "'Outfit', sans-serif",
                fontWeight: 600,
                fontSize: "1rem",
                color: "#94a3b8",
                transition: "color 0.2s ease",
                minHeight: 70,
                "&:hover": {
                  color: "#ffffff"
                }
              }
            }}
          >
            <Tab icon={<NotificationsIcon sx={{ fontSize: 20 }} />} iconPosition="start" label="All Notifications" />
            <Tab icon={<StarIcon sx={{ fontSize: 20 }} />} iconPosition="start" label="Priority Inbox" />
          </Tabs>
        </Toolbar>
      </Container>
    </AppBar>
  );
};
export default Navbar;
