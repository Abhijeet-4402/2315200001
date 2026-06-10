import React from "react";
import { Card, CardContent, Typography, Box, Chip } from "@mui/material";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import CircleIcon from "@mui/icons-material/Circle";
import { colors } from "../theme";

export interface Notification {
  ID: string;
  Type: string;
  Message: string;
  Timestamp: string;
}

interface NotificationCardProps {
  notification: Notification;
  isRead: boolean;
  onMarkAsRead: (id: string) => void;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({
  notification,
  isRead,
  onMarkAsRead,
}) => {
  const { ID, Type, Message, Timestamp } = notification;

  // Decide category colors and label
  let categoryColor = colors.event;
  if (Type === "Placement") categoryColor = colors.placement;
  else if (Type === "Result") categoryColor = colors.result;

  return (
    <Card
      onClick={() => !isRead && onMarkAsRead(ID)}
      sx={{
        cursor: isRead ? "default" : "pointer",
        position: "relative",
        mb: 2.5,
        backgroundColor: isRead ? "rgba(30, 41, 59, 0.4)" : colors.card,
        borderLeft: `5px solid ${categoryColor}`,
        borderColor: isRead ? "rgba(255, 255, 255, 0.08)" : undefined,
        borderLeftColor: categoryColor, // Keep category border accent!
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        opacity: isRead ? 0.75 : 1,
        "&:hover": {
          transform: isRead ? "none" : "translateY(-3px)",
          borderColor: isRead ? "rgba(255, 255, 255, 0.15)" : undefined,
          borderLeftColor: categoryColor,
          boxShadow: isRead ? "none" : "0 10px 20px rgba(0, 0, 0, 0.3)"
        }
      }}
    >
      <CardContent sx={{ p: "20px !important" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Chip
              label={Type}
              size="small"
              sx={{
                backgroundColor: `rgba(${Type === "Placement" ? "244, 63, 94" : Type === "Result" ? "59, 130, 246" : "16, 185, 129"}, 0.15)`,
                color: categoryColor,
                fontWeight: 700,
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                borderRadius: 1.5,
                border: `1px solid rgba(${Type === "Placement" ? "244, 63, 94" : Type === "Result" ? "59, 130, 246" : "16, 185, 129"}, 0.3)`
              }}
            />
            {!isRead && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <CircleIcon sx={{ color: colors.primary, fontSize: 10 }} />
                <Typography variant="caption" sx={{ color: colors.primary, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  New
                </Typography>
              </Box>
            )}
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, color: "text.secondary" }}>
            <CalendarMonthIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption" sx={{ fontWeight: 500 }}>
              {Timestamp}
            </Typography>
          </Box>
        </Box>
        <Typography
          variant="body1"
          sx={{
            color: "text.primary",
            fontWeight: isRead ? 500 : 600,
            fontSize: "1.05rem"
          }}
        >
          {Message}
        </Typography>
      </CardContent>
    </Card>
  );
};
export default NotificationCard;
