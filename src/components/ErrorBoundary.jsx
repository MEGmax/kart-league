// Catches a crash while drawing a page, so one bad record shows a message instead of a blank site.
// Layout wraps each page in one (keyed by route, so moving to another page clears it); main.jsx wraps the
// whole app in another for crashes outside a page. A failed lazy load after a deploy reloads onto the
// new build instead (src/lib/staleBuild.js).
import { Component } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { isChunkError, isReloading, reloadForNewBuild } from "../lib/staleBuild";
import { colors } from "../theme";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, updating: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (isReloading() || (isChunkError(error) && reloadForNewBuild())) {
      this.setState({ updating: true });
      return;
    }
    console.error("Page crashed:", error, info && info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const updating = this.state.updating || isReloading();
    const { home = true } = this.props;
    const chunk = isChunkError(error);
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Box role="alert">
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: "1.375rem" }}>
            {updating ? "Updating the site…" : chunk ? "The site was just updated" : "Something went wrong on this page"}
          </Typography>
          <Typography sx={{ color: colors.muted, mt: 1 }}>
            {updating
              ? "Loading the newest version."
              : chunk
                ? "This page couldn't load the newest version. Reload to carry on."
                : "The rest of the site still works. Reload to try again, and if it keeps happening, tell the league from the Contact page."}
          </Typography>
          {!updating && (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 2.5 }}>
              <Button variant="contained" onClick={() => location.reload()}>Reload</Button>
              {home && (
                <Button variant="outlined" color="inherit" href="#/standings" onClick={() => this.setState({ error: null })} sx={{ borderColor: colors.rule }}>
                  Go to Home
                </Button>
              )}
            </Stack>
          )}
        </Box>
      </Container>
    );
  }
}
