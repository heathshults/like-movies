import React from "react";
import { Box, Container } from "@mui/material";
import Navigation from "../Navigation/Navigation";
import { DatabaseSelectionProvider } from "../../DatabaseSelectionContext";
import "./Template.css";

export interface TemplateProps {
  children?: React.ReactNode;
}

export default function Template({ children }: TemplateProps) {
  return (
    <DatabaseSelectionProvider>
      <Container
        maxWidth={false}
        disableGutters
        sx={{ p: 0, m: 0, width: "100%" }}
      >
        <Box sx={{ width: "100%" }}>
          <Navigation />
        </Box>
        {children}
      </Container>
    </DatabaseSelectionProvider>
  );
}
