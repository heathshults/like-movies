import React from "react";
import { Box, Container } from "@mui/material";
import Navigation from "../Navigation/Navigation";
import { DatabaseSelectionProvider } from "../../DatabaseSelectionContext";
import { AuthProvider } from "../../AuthContext";
import { SessionProvider } from "../../SessionContext";
import "./Template.css";

export interface TemplateProps {
  children?: React.ReactNode;
  classes?: string;
}

const defaultClasses = "default-template";

export default function Template({
  children,
  classes = `${defaultClasses}`,
}: TemplateProps) {
  return (
    <DatabaseSelectionProvider>
      <AuthProvider>
        <SessionProvider>
          <Container
            maxWidth={false}
            disableGutters
            sx={{ p: 0, m: 0, width: "100%", minHeight: "100vh" }}
            className={classes}
          >
            <Box sx={{ width: "100%" }}>
              <Navigation />
            </Box>
            <main style={{ width: "100%" }}>{children}</main>
          </Container>
        </SessionProvider>
      </AuthProvider>
    </DatabaseSelectionProvider>
  );
}
