import { createTheme } from "@mui/material/styles";

// Premium HSL and hex colors
export const colors = {
  background: "#080c14",
  paper: "#0f172a",
  card: "#1e293b",
  primary: "#6366f1", // Indigo
  secondary: "#10b981", // Emerald
  placement: "#f43f5e", // Rose (Priority Red)
  result: "#3b82f6", // Sky Blue
  event: "#10b981", // Emerald Green
  textPrimary: "#f8fafc",
  textSecondary: "#94a3b8",
  border: "rgba(255, 255, 255, 0.08)"
};

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: colors.primary,
      contrastText: "#ffffff"
    },
    secondary: {
      main: colors.secondary
    },
    background: {
      default: colors.background,
      paper: colors.paper
    },
    text: {
      primary: colors.textPrimary,
      secondary: colors.textSecondary
    }
  },
  typography: {
    fontFamily: "'Inter', 'Outfit', sans-serif",
    h1: {
      fontFamily: "'Outfit', sans-serif",
      fontWeight: 800,
      letterSpacing: "-0.025em"
    },
    h4: {
      fontFamily: "'Outfit', sans-serif",
      fontWeight: 700,
      letterSpacing: "-0.02em"
    },
    h5: {
      fontFamily: "'Outfit', sans-serif",
      fontWeight: 600,
      letterSpacing: "-0.015em"
    },
    h6: {
      fontFamily: "'Outfit', sans-serif",
      fontWeight: 600
    },
    body1: {
      lineHeight: 1.6,
      letterSpacing: "0.01em"
    },
    button: {
      fontFamily: "'Outfit', sans-serif",
      fontWeight: 600,
      textTransform: "none"
    }
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          padding: "8px 16px",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
          "&:hover": {
            transform: "translateY(-1px)",
            boxShadow: "0 4px 12px rgba(99, 102, 241, 0.2)"
          }
        }
      }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: colors.card,
          backgroundImage: "none",
          borderRadius: 12,
          border: `1px solid ${colors.border}`,
          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          "&:hover": {
            transform: "translateY(-2px)",
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.3), 0 4px 6px -2px rgba(0, 0, 0, 0.05)"
          }
        }
      }
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          borderRadius: 8
        }
      }
    }
  }
});
export default darkTheme;
