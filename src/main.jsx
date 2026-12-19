import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import theme from "./theme";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import { watchForNewBuild } from "./lib/staleBuild";

// After a deploy, an open page reloads onto the new build instead of failing to open a tab.
watchForNewBuild();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary home={false}>
        <App />
      </ErrorBoundary>
    </ThemeProvider>
  </StrictMode>
);
